"""Vues d'authentification (JWT cookies httpOnly + CSRF, Google OIDC PKCE), vérification d'email, RGPD et compte lecteur."""
from datetime import timedelta
import logging
import secrets

from django.conf import settings
from django.contrib.auth import authenticate, login as django_login, logout as django_logout
from django.db import IntegrityError, transaction
from django.middleware.csrf import get_token
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.exceptions import PermissionDenied
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from apps.business.utils import log_activity
from apps.common.throttles import LoginRateThrottle, SocialAuthRateThrottle
from apps.common.upload_validators import validate_and_rename_upload
from apps.community.models import Comment, NewsletterSubscriber
from apps.editorial.models import Article

from .models import (
    ComptesSociaux,
    EmailVerificationToken,
    Favorite,
    PasswordResetToken,
    ReaderPreference,
    ReadingHistory,
    SocialAuthState,
    SocialMergeToken,
    User,
    UserRole,
)
from .permissions import CanManageUsers
from .serializers import (
    ChangePasswordSerializer,
    FavoriteSerializer,
    GoogleCallbackSerializer,
    GoogleMergeEmailConfirmSerializer,
    GoogleMergeEmailSendSerializer,
    GoogleMergePasswordSerializer,
    GoogleStartSerializer,
    LoginSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    ProfileUpdateSerializer,
    ReadingHistorySerializer,
    ReauthenticateSerializer,
    RegisterSerializer,
    SetPasswordSerializer,
    UserAdminCreateSerializer,
    UserPublicSerializer,
    UserRoleAdminSerializer,
)
from .social_google import (
    SocialAuthError,
    build_google_authorization_url,
    build_pkce_pair,
    cache_google_revocation_token,
    exchange_google_code,
    is_google_configured,
    is_redirect_uri_allowed,
    revoke_google_token_if_possible,
    verify_google_id_token,
)
from .tasks import (
    send_password_reset_email_task,
    send_social_merge_email_task,
    send_verification_email_task,
)

logger = logging.getLogger(__name__)


def _error_response(code: str, message: str, status_code: int) -> Response:
    return Response(
        {
            "error": {
                "code": code,
                "message": message,
                "details": None,
                "status_code": status_code,
            }
        },
        status=status_code,
    )


def set_auth_cookies(response: Response, refresh: RefreshToken) -> None:
    access_max_age = int(settings.SIMPLE_JWT["ACCESS_TOKEN_LIFETIME"].total_seconds())
    refresh_max_age = int(settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"].total_seconds())
    cookie_kwargs = {
        "httponly": True,
        "secure": settings.JWT_COOKIE_SECURE,
        "samesite": settings.JWT_COOKIE_SAMESITE,
        "path": "/",
    }
    response.set_cookie(
        settings.JWT_ACCESS_COOKIE_NAME,
        str(refresh.access_token),
        max_age=access_max_age,
        **cookie_kwargs,
    )
    response.set_cookie(
        settings.JWT_REFRESH_COOKIE_NAME,
        str(refresh),
        max_age=refresh_max_age,
        **cookie_kwargs,
    )


def clear_auth_cookies(response: Response) -> None:
    response.delete_cookie(settings.JWT_ACCESS_COOKIE_NAME, path="/")
    response.delete_cookie(settings.JWT_REFRESH_COOKIE_NAME, path="/")


def _check_user_google_eligibility(user: User, request, context_label: str) -> Response | None:
    if not user.is_active:
        log_activity(
            user,
            f"Refus Google ({context_label}) : compte inactif ou suspendu",
            user.email,
            request=request,
        )
        return _error_response(
            "compte_indisponible",
            "Ce compte n’est pas accessible actuellement. Veuillez contacter la rédaction.",
            status.HTTP_403_FORBIDDEN,
        )
    if user.is_locked:
        log_activity(
            user,
            f"Refus Google ({context_label}) : compte verrouillé",
            user.email,
            request=request,
        )
        return _error_response(
            "compte_verrouille",
            "Trop de tentatives échouées. Compte temporairement verrouillé pendant 15 minutes.",
            423,
        )
    if user.role != UserRole.LECTEUR and not user.allow_google_login:
        log_activity(
            user,
            f"Refus Google ({context_label}) : compte rédaction sans autorisation Google",
            user.email,
            request=request,
        )
        return _error_response(
            "redaction_google_interdit",
            "La connexion avec Google n’est pas activée pour ce compte de la rédaction.",
            status.HTTP_403_FORBIDDEN,
        )
    return None


def _issue_google_authenticated_response(
    *,
    user: User,
    request,
    action_label: str,
    message: str = "Connexion avec Google réussie.",
    next_path: str = "",
) -> Response:
    user.reset_failed_logins()
    user.mark_reauthenticated(save=True)
    refresh = RefreshToken.for_user(user)
    log_activity(user, action_label, user.email, request=request)
    if user.is_active and user.is_staff and user.is_superuser:
        django_login(request, user, backend="django.contrib.auth.backends.ModelBackend")
    response = Response(
        {
            "status": "authenticated",
            "message": message,
            "next_path": next_path,
            "user": UserPublicSerializer(user).data,
        }
    )
    set_auth_cookies(response, refresh)
    get_token(request)
    return response


class CsrfTokenView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        token = get_token(request)
        return Response({"csrfToken": token})


class RegisterView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [LoginRateThrottle]

    @transaction.atomic
    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        verif = EmailVerificationToken.issue_for(user)
        send_verification_email_task.delay(user.email, user.full_name, verif.token)
        log_activity(user, "Inscription d'un nouveau lecteur", user.email, request=request)

        refresh = RefreshToken.for_user(user)
        response = Response(
            {
                "user": UserPublicSerializer(user).data,
                "message": "Compte créé. Un courriel de vérification a été envoyé.",
            },
            status=status.HTTP_201_CREATED,
        )
        set_auth_cookies(response, refresh)
        get_token(request)
        return response


class LoginView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [LoginRateThrottle]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"].strip().lower()
        password = serializer.validated_data["password"]

        existing_user = User.objects.filter(email__iexact=email).first()
        if existing_user and existing_user.is_locked:
            return _error_response(
                "compte_verrouille",
                "Trop de tentatives échouées. Compte temporairement verrouillé pendant 15 minutes.",
                423,
            )

        user = authenticate(request, username=email, password=password)
        if not user:
            if existing_user:
                existing_user.record_failed_login()
                log_activity(existing_user, "Échec de connexion", email, request=request)
            return _error_response(
                "identifiants_invalides",
                "Courriel ou mot de passe incorrect.",
                status.HTTP_401_UNAUTHORIZED,
            )

        if not user.is_active:
            return _error_response(
                "compte_desactive",
                "Ce compte est désactivé.",
                status.HTTP_403_FORBIDDEN,
            )

        user.reset_failed_logins()
        user.mark_reauthenticated(save=True)
        refresh = RefreshToken.for_user(user)
        log_activity(user, "Connexion réussie", user.email, request=request)

        if user.is_active and user.is_staff and user.is_superuser:
            django_login(request, user, backend="django.contrib.auth.backends.ModelBackend")

        response = Response({"user": UserPublicSerializer(user).data})
        set_auth_cookies(response, refresh)
        get_token(request)
        return response


class RefreshCookieView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        raw_refresh = request.COOKIES.get(settings.JWT_REFRESH_COOKIE_NAME)
        if not raw_refresh:
            return _error_response(
                "refresh_manquant",
                "Session expirée, veuillez vous reconnecter.",
                status.HTTP_401_UNAUTHORIZED,
            )
        try:
            old_refresh = RefreshToken(raw_refresh)
            user_id = old_refresh["user_id"]
            user = User.objects.get(pk=user_id, is_active=True)
            if settings.SIMPLE_JWT.get("BLACKLIST_AFTER_ROTATION"):
                old_refresh.blacklist()
            new_refresh = RefreshToken.for_user(user)
        except (TokenError, User.DoesNotExist):
            response = _error_response(
                "refresh_invalide",
                "Jeton de rafraîchissement invalide ou révoqué.",
                status.HTTP_401_UNAUTHORIZED,
            )
            clear_auth_cookies(response)
            return response

        response = Response({"ok": True, "user": UserPublicSerializer(user).data})
        set_auth_cookies(response, new_refresh)
        return response


class LogoutView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        raw_refresh = request.COOKIES.get(settings.JWT_REFRESH_COOKIE_NAME)
        if raw_refresh:
            try:
                token = RefreshToken(raw_refresh)
                token.blacklist()
            except TokenError:
                pass
        if request.user and request.user.is_authenticated:
            log_activity(request.user, "Déconnexion", request.user.email, request=request)
        django_logout(request)
        response = Response({"message": "Déconnexion effectuée."})
        clear_auth_cookies(response)
        return response


class VerifyEmailView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        token_str = str(request.data.get("token", "")).strip()
        token_obj = EmailVerificationToken.objects.select_related("user").filter(token=token_str).first()
        if not token_obj or not token_obj.is_valid:
            return _error_response(
                "jeton_invalide",
                "Le lien de vérification est invalide ou expiré.",
                status.HTTP_400_BAD_REQUEST,
            )
        token_obj.used = True
        token_obj.save(update_fields=["used"])
        token_obj.user.email_verified = True
        token_obj.user.save(update_fields=["email_verified"])
        return Response({"message": "Adresse courriel vérifiée avec succès."})


class PasswordResetRequestView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [LoginRateThrottle]

    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"].strip().lower()
        user = User.objects.filter(email__iexact=email, is_active=True).first()
        if user:
            reset_tok = PasswordResetToken.issue_for(user)
            send_password_reset_email_task.delay(user.email, user.full_name, reset_tok.token)
        # Réponse uniforme pour éviter l'énumération d'emails (y compris pour les comptes Google sans mot de passe)
        return Response(
            {"message": "Si un compte correspond à ce courriel, un lien de réinitialisation a été envoyé."}
        )


class PasswordResetConfirmView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        raw_token = str(request.data.get("token", "")).strip()
        tok = (
            PasswordResetToken.objects.select_related("user")
            .filter(token=raw_token)
            .first()
        )
        if not tok or not tok.is_valid:
            return _error_response(
                "jeton_invalide",
                "Ce lien de réinitialisation est invalide ou expiré.",
                status.HTTP_400_BAD_REQUEST,
            )
        serializer = PasswordResetConfirmSerializer(
            data=request.data,
            context={"user": tok.user},
        )
        serializer.is_valid(raise_exception=True)
        tok.used = True
        tok.save(update_fields=["used"])
        user = tok.user
        user.set_password(serializer.validated_data["new_password"])
        user.reset_failed_logins()
        user.save(update_fields=["password"])
        log_activity(user, "Mot de passe réinitialisé", user.email, request=request)
        return Response({"message": "Mot de passe mis à jour avec succès."})


class ChangePasswordView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(
            data=request.data,
            context={"user": request.user},
        )
        serializer.is_valid(raise_exception=True)
        user = request.user
        user.set_password(serializer.validated_data["new_password"])
        user.mark_reauthenticated(save=False)
        user.save(update_fields=["password", "last_reauthenticated_at"])

        raw_refresh = request.COOKIES.get(settings.JWT_REFRESH_COOKIE_NAME)
        if raw_refresh:
            try:
                RefreshToken(raw_refresh).blacklist()
            except TokenError:
                pass

        refresh = RefreshToken.for_user(user)
        log_activity(user, "Changement de mot de passe", user.email, request=request)
        response = Response(
            {
                "message": "Mot de passe modifié avec succès.",
                "user": UserPublicSerializer(user).data,
            }
        )
        set_auth_cookies(response, refresh)
        return response


class SetPasswordView(APIView):
    """Permet à un utilisateur connecté via Google (sans mot de passe) de définir son premier mot de passe."""

    permission_classes = [IsAuthenticated]
    throttle_classes = [SocialAuthRateThrottle]

    def post(self, request):
        serializer = SetPasswordSerializer(
            data=request.data,
            context={"user": request.user},
        )
        serializer.is_valid(raise_exception=True)
        user = request.user
        user.set_password(serializer.validated_data["new_password"])
        user.mark_reauthenticated(save=False)
        user.save(update_fields=["password", "last_reauthenticated_at"])

        raw_refresh = request.COOKIES.get(settings.JWT_REFRESH_COOKIE_NAME)
        if raw_refresh:
            try:
                RefreshToken(raw_refresh).blacklist()
            except TokenError:
                pass

        refresh = RefreshToken.for_user(user)
        log_activity(user, "Création du mot de passe (compte social)", user.email, request=request)
        response = Response(
            {
                "message": "Mot de passe créé avec succès.",
                "user": UserPublicSerializer(user).data,
            }
        )
        set_auth_cookies(response, refresh)
        return response


class ReauthenticateView(APIView):
    """Vérifie le mot de passe actuel avant une opération sensible (ex. liaison Google)."""

    permission_classes = [IsAuthenticated]
    throttle_classes = [LoginRateThrottle]

    def post(self, request):
        user = request.user
        if user.is_locked:
            return _error_response(
                "compte_verrouille",
                "Trop de tentatives échouées. Compte temporairement verrouillé pendant 15 minutes.",
                423,
            )
        serializer = ReauthenticateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        password = serializer.validated_data["password"]
        if not user.has_usable_password() or not user.check_password(password):
            user.record_failed_login()
            log_activity(user, "Échec de ré-authentification", user.email, request=request)
            if user.is_locked:
                return _error_response(
                    "compte_verrouille",
                    "Trop de tentatives échouées. Compte temporairement verrouillé pendant 15 minutes.",
                    423,
                )
            return _error_response(
                "identifiants_invalides",
                "Mot de passe actuel incorrect.",
                status.HTTP_401_UNAUTHORIZED,
            )
        user.reset_failed_logins()
        user.mark_reauthenticated(save=True)
        log_activity(user, "Ré-authentification confirmée", user.email, request=request)
        return Response({"ok": True, "user": UserPublicSerializer(user).data})


class GoogleStartView(APIView):
    """Initie le flux Google OIDC Authorization Code + PKCE (S256) avec state et nonce."""

    permission_classes = [AllowAny]
    throttle_classes = [SocialAuthRateThrottle]

    def post(self, request):
        serializer = GoogleStartSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        intent = serializer.validated_data["intent"]
        redirect_uri = serializer.validated_data["redirect_uri"].strip()
        next_path = serializer.validated_data.get("next_path", "")

        if not is_redirect_uri_allowed(redirect_uri):
            log_activity(
                request.user if request.user.is_authenticated else None,
                "Refus redirection OAuth Google non autorisée",
                redirect_uri[:280],
                request=request,
            )
            return _error_response(
                "redirect_uri_non_autorisee",
                "L’adresse de redirection demandée n’est pas autorisée.",
                status.HTTP_400_BAD_REQUEST,
            )

        target_user = None
        if intent == SocialAuthState.Intent.LINK:
            if not request.user or not request.user.is_authenticated:
                return _error_response(
                    "authentification_requise",
                    "Vous devez être connecté pour lier un compte Google.",
                    status.HTTP_401_UNAUTHORIZED,
                )
            target_user = request.user
            eligibility_err = _check_user_google_eligibility(target_user, request, "initiation_liaison")
            if eligibility_err is not None:
                return eligibility_err
            if not target_user.has_recent_reauth():
                log_activity(
                    target_user,
                    "Liaison Google refusée : ré-authentification requise",
                    target_user.email,
                    request=request,
                )
                return _error_response(
                    "reauth_requise",
                    "Veuillez confirmer votre mot de passe avant de lier votre compte Google.",
                    status.HTTP_403_FORBIDDEN,
                )
            if ComptesSociaux.objects.filter(
                user=target_user, provider=ComptesSociaux.Provider.GOOGLE
            ).exists():
                return _error_response(
                    "google_deja_lie",
                    "Un compte Google est déjà associé à votre profil.",
                    status.HTTP_409_CONFLICT,
                )

        if not is_google_configured():
            return _error_response(
                "google_non_configure",
                "La connexion avec Google n’est pas configurée sur ce serveur.",
                status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        state = secrets.token_urlsafe(32)
        nonce = secrets.token_urlsafe(32)
        code_verifier, code_challenge = build_pkce_pair()

        try:
            auth_url = build_google_authorization_url(
                state=state,
                nonce=nonce,
                code_challenge=code_challenge,
                redirect_uri=redirect_uri,
            )
        except SocialAuthError as exc:
            return _error_response(exc.code, exc.message, exc.status_code)

        ttl_seconds = getattr(settings, "SOCIAL_AUTH_STATE_TTL_SECONDS", 600)
        SocialAuthState.objects.create(
            provider=ComptesSociaux.Provider.GOOGLE,
            state=state,
            nonce=nonce,
            code_verifier=code_verifier,
            redirect_uri=redirect_uri,
            intent=intent,
            user=target_user,
            next_path=next_path,
            expires_at=timezone.now() + timedelta(seconds=ttl_seconds),
        )
        return Response({"authorization_url": auth_url, "state": state})


class GoogleCallbackView(APIView):
    """Finalise le flux Google OIDC : vérifie state, code PKCE, signature/iss/aud/exp/nonce/email_verified."""

    permission_classes = [AllowAny]
    throttle_classes = [SocialAuthRateThrottle]

    def post(self, request):
        serializer = GoogleCallbackSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        code = serializer.validated_data.get("code", "").strip()
        state_str = serializer.validated_data.get("state", "").strip()
        redirect_uri = serializer.validated_data.get("redirect_uri", "").strip()
        provider_error = serializer.validated_data.get("error", "").strip()

        auth_state = (
            SocialAuthState.objects.select_related("user")
            .filter(state=state_str, provider=ComptesSociaux.Provider.GOOGLE)
            .first()
            if state_str
            else None
        )

        if provider_error:
            if auth_state and not auth_state.used:
                auth_state.used = True
                auth_state.save(update_fields=["used"])
            logger.warning("Erreur renvoyée par Google OAuth: error=%s", provider_error)
            log_activity(
                auth_state.user if auth_state else None,
                "Connexion Google annulée ou refusée par le fournisseur",
                provider_error[:120],
                request=request,
            )
            if provider_error == "access_denied":
                return _error_response(
                    "google_annule",
                    "La connexion avec Google a été annulée.",
                    status.HTTP_400_BAD_REQUEST,
                )
            return _error_response(
                "google_erreur_fournisseur",
                "L’authentification Google a été interrompue. Veuillez réessayer.",
                status.HTTP_400_BAD_REQUEST,
            )

        if not auth_state or not auth_state.is_valid:
            log_activity(
                None,
                "Échec connexion Google : state invalide ou expiré",
                state_str[:64] or "absent",
                request=request,
            )
            return _error_response(
                "google_state_invalide",
                "La requête d’authentification Google est invalide ou expirée. Veuillez recommencer.",
                status.HTTP_400_BAD_REQUEST,
            )

        effective_redirect = redirect_uri or auth_state.redirect_uri
        if effective_redirect != auth_state.redirect_uri or not is_redirect_uri_allowed(effective_redirect):
            auth_state.used = True
            auth_state.save(update_fields=["used"])
            log_activity(
                auth_state.user,
                "Échec connexion Google : redirect_uri non concordante",
                effective_redirect[:200],
                request=request,
            )
            return _error_response(
                "redirect_uri_invalide",
                "L’adresse de redirection ne correspond pas à la session initiée.",
                status.HTTP_400_BAD_REQUEST,
            )

        if not code:
            auth_state.used = True
            auth_state.save(update_fields=["used"])
            log_activity(
                auth_state.user,
                "Échec connexion Google : code absent",
                "",
                request=request,
            )
            return _error_response(
                "google_code_manquant",
                "Le code de confirmation Google est manquant.",
                status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            locked_state = (
                SocialAuthState.objects.select_for_update()
                .filter(pk=auth_state.pk, used=False)
                .first()
            )
            if not locked_state or not locked_state.is_valid:
                return _error_response(
                    "google_state_invalide",
                    "Ce jeton de session Google a déjà été utilisé ou a expiré.",
                    status.HTTP_400_BAD_REQUEST,
                )
            locked_state.used = True
            locked_state.save(update_fields=["used"])

        try:
            token_payload = exchange_google_code(
                code=code,
                code_verifier=auth_state.code_verifier,
                redirect_uri=auth_state.redirect_uri,
            )
            identity = verify_google_id_token(
                token_payload["id_token"],
                expected_nonce=auth_state.nonce,
            )
        except SocialAuthError as exc:
            log_activity(
                auth_state.user,
                f"Échec connexion Google ({exc.code})",
                auth_state.intent,
                request=request,
            )
            return _error_response(exc.code, exc.message, exc.status_code)

        # Cas A : Liaison explicite depuis un compte lecteur connecté
        if auth_state.intent == SocialAuthState.Intent.LINK:
            target_user = auth_state.user
            if not target_user:
                return _error_response(
                    "authentification_requise",
                    "Session utilisateur introuvable pour la liaison.",
                    status.HTTP_401_UNAUTHORIZED,
                )
            if request.user.is_authenticated and request.user.pk != target_user.pk:
                return _error_response(
                    "session_incoherente",
                    "Votre session a changé pendant la vérification Google.",
                    status.HTTP_403_FORBIDDEN,
                )
            eligibility_err = _check_user_google_eligibility(target_user, request, "liaison")
            if eligibility_err is not None:
                return eligibility_err

            if ComptesSociaux.objects.filter(
                provider=ComptesSociaux.Provider.GOOGLE,
                provider_sub=identity.sub,
            ).exclude(user=target_user).exists():
                log_activity(
                    target_user,
                    "Échec liaison Google : identifiant Google déjà associé à un autre compte",
                    target_user.email,
                    request=request,
                )
                return _error_response(
                    "google_deja_lie_autre",
                    "Ce compte Google est déjà associé à un autre utilisateur.",
                    status.HTTP_409_CONFLICT,
                )

            existing_link = ComptesSociaux.objects.filter(
                user=target_user,
                provider=ComptesSociaux.Provider.GOOGLE,
            ).first()
            if existing_link and existing_link.provider_sub != identity.sub:
                return _error_response(
                    "google_autre_compte_lie",
                    "Un autre compte Google est déjà associé à ce profil.",
                    status.HTTP_409_CONFLICT,
                )

            now = timezone.now()
            if existing_link:
                existing_link.email_at_provider = identity.email
                existing_link.last_login_at = now
                existing_link.save(update_fields=["email_at_provider", "last_login_at"])
            else:
                ComptesSociaux.objects.create(
                    user=target_user,
                    provider=ComptesSociaux.Provider.GOOGLE,
                    provider_sub=identity.sub,
                    email_at_provider=identity.email,
                    last_login_at=now,
                )
            cache_google_revocation_token(target_user.pk, token_payload.get("access_token"))
            return _issue_google_authenticated_response(
                user=target_user,
                request=request,
                action_label="Liaison du compte Google réussie",
                message="Votre compte Google a été lié avec succès.",
                next_path=auth_state.next_path or "/compte",
            )

        # Cas B : Connexion / Inscription via Google
        social = (
            ComptesSociaux.objects.select_related("user")
            .filter(provider=ComptesSociaux.Provider.GOOGLE, provider_sub=identity.sub)
            .first()
        )
        if social:
            user = social.user
            eligibility_err = _check_user_google_eligibility(user, request, "connexion")
            if eligibility_err is not None:
                return eligibility_err
            # Identification par `sub` uniquement : aucun écrasement du courriel local, du nom, de l'avatar ou du rôle
            social.email_at_provider = identity.email
            social.last_login_at = timezone.now()
            social.save(update_fields=["email_at_provider", "last_login_at"])
            cache_google_revocation_token(user.pk, token_payload.get("access_token"))
            return _issue_google_authenticated_response(
                user=user,
                request=request,
                action_label="Connexion Google réussie",
                next_path=auth_state.next_path,
            )

        # Pas encore lié via `sub` : vérifier si un compte local porte déjà cet email
        existing_user = User.objects.filter(email__iexact=identity.email).first()
        if existing_user:
            eligibility_err = _check_user_google_eligibility(existing_user, request, "fusion")
            if eligibility_err is not None:
                return eligibility_err

            # Cas particulier : compte rédaction pré-créé par un administrateur sans mot de passe avec allow_google_login=True
            if (
                existing_user.role != UserRole.LECTEUR
                and existing_user.allow_google_login
                and not existing_user.has_usable_password()
            ):
                ComptesSociaux.objects.create(
                    user=existing_user,
                    provider=ComptesSociaux.Provider.GOOGLE,
                    provider_sub=identity.sub,
                    email_at_provider=identity.email,
                    last_login_at=timezone.now(),
                )
                if not existing_user.email_verified:
                    existing_user.email_verified = True
                    existing_user.save(update_fields=["email_verified"])
                cache_google_revocation_token(existing_user.pk, token_payload.get("access_token"))
                return _issue_google_authenticated_response(
                    user=existing_user,
                    request=request,
                    action_label="Connexion Google compte rédaction autorisé",
                    next_path=auth_state.next_path,
                )

            # Règle 3 : ne JAMAIS fusionner automatiquement (même si email local non vérifié)
            merge_tok = SocialMergeToken.issue_for(
                user=existing_user,
                provider=ComptesSociaux.Provider.GOOGLE,
                provider_sub=identity.sub,
                provider_email=identity.email,
            )
            cache_google_revocation_token(existing_user.pk, token_payload.get("access_token"))
            log_activity(
                existing_user,
                "Tentative de fusion Google en attente de confirmation",
                existing_user.email,
                request=request,
            )
            return Response(
                {
                    "status": "merge_required",
                    "merge_token": merge_tok.token,
                    "provider": ComptesSociaux.Provider.GOOGLE,
                    "email": existing_user.email,
                    "has_password": existing_user.has_usable_password(),
                    "next_path": auth_state.next_path,
                    "message": (
                        "Un compte existe déjà avec cette adresse courriel. "
                        "Confirmez la liaison avec votre mot de passe actuel ou par lien courriel."
                    ),
                },
                status=status.HTTP_200_OK,
            )

        # Règle 1 : nouvel utilisateur lecteur uniquement, email vérifié, mot de passe inutilisable
        with transaction.atomic():
            user = User.objects.create_user(
                email=identity.email,
                password=None,
                full_name=identity.full_name,
                avatar_url=identity.avatar_url,
                role=UserRole.LECTEUR,
                email_verified=True,
                is_active=True,
            )
            ReaderPreference.objects.create(user=user, interests=["politique", "economie"])
            ComptesSociaux.objects.create(
                user=user,
                provider=ComptesSociaux.Provider.GOOGLE,
                provider_sub=identity.sub,
                email_at_provider=identity.email,
                last_login_at=timezone.now(),
            )
        cache_google_revocation_token(user.pk, token_payload.get("access_token"))
        return _issue_google_authenticated_response(
            user=user,
            request=request,
            action_label="Inscription et connexion Google réussies",
            message="Votre compte lecteur a été créé avec Google.",
            next_path=auth_state.next_path,
        )


class GoogleMergeSendEmailView(APIView):
    """Envoie un lien à usage unique (15 min) pour confirmer la fusion d'un compte local avec Google."""

    permission_classes = [AllowAny]
    throttle_classes = [SocialAuthRateThrottle]

    def post(self, request):
        serializer = GoogleMergeEmailSendSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        raw_token = serializer.validated_data["merge_token"].strip()

        merge_tok = (
            SocialMergeToken.objects.select_related("user")
            .filter(token=raw_token)
            .first()
        )
        if not merge_tok or not merge_tok.is_valid:
            return _error_response(
                "jeton_fusion_invalide",
                "Cette demande de liaison a expiré ou n’est plus valide. Recommencez la connexion Google.",
                status.HTTP_400_BAD_REQUEST,
            )

        eligibility_err = _check_user_google_eligibility(merge_tok.user, request, "envoi_email_fusion")
        if eligibility_err is not None:
            return eligibility_err

        email_token = secrets.token_urlsafe(48)
        merge_tok.email_token = email_token
        merge_tok.save(update_fields=["email_token"])
        send_social_merge_email_task.delay(
            merge_tok.user.email,
            merge_tok.user.full_name,
            email_token,
        )
        log_activity(
            merge_tok.user,
            "Envoi lien de confirmation fusion Google",
            merge_tok.user.email,
            request=request,
        )
        return Response(
            {
                "message": "Un lien de confirmation à usage unique (valable 15 minutes) vient d’être envoyé à votre adresse courriel."
            }
        )


def _complete_social_merge(*, merge_tok: SocialMergeToken, request, action_label: str) -> Response:
    user = merge_tok.user
    eligibility_err = _check_user_google_eligibility(user, request, "confirmation_fusion")
    if eligibility_err is not None:
        return eligibility_err

    if ComptesSociaux.objects.filter(
        provider=merge_tok.provider,
        provider_sub=merge_tok.provider_sub,
    ).exclude(user=user).exists():
        return _error_response(
            "google_deja_lie_autre",
            "Ce compte Google est déjà associé à un autre utilisateur.",
            status.HTTP_409_CONFLICT,
        )

    try:
        with transaction.atomic():
            locked = (
                SocialMergeToken.objects.select_for_update()
                .filter(pk=merge_tok.pk, used=False)
                .first()
            )
            if not locked or not locked.is_valid:
                return _error_response(
                    "jeton_fusion_invalide",
                    "Ce lien ou jeton de liaison a déjà été utilisé ou a expiré.",
                    status.HTTP_400_BAD_REQUEST,
                )
            locked.used = True
            locked.save(update_fields=["used"])

            ComptesSociaux.objects.update_or_create(
                user=user,
                provider=locked.provider,
                defaults={
                    "provider_sub": locked.provider_sub,
                    "email_at_provider": locked.provider_email,
                    "last_login_at": timezone.now(),
                },
            )
            if not user.email_verified:
                user.email_verified = True
                user.save(update_fields=["email_verified"])
    except IntegrityError:
        return _error_response(
            "google_deja_lie_autre",
            "Ce compte Google est déjà associé à un autre utilisateur.",
            status.HTTP_409_CONFLICT,
        )

    return _issue_google_authenticated_response(
        user=user,
        request=request,
        action_label=action_label,
        message="Votre compte Google a été associé à votre compte Le Méridien.",
    )


class GoogleMergeConfirmPasswordView(APIView):
    """Confirme la liaison d'un compte existant avec Google par saisie du mot de passe actuel."""

    permission_classes = [AllowAny]
    throttle_classes = [SocialAuthRateThrottle]

    def post(self, request):
        serializer = GoogleMergePasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        raw_token = serializer.validated_data["merge_token"].strip()
        password = serializer.validated_data["password"]

        merge_tok = (
            SocialMergeToken.objects.select_related("user")
            .filter(token=raw_token)
            .first()
        )
        if not merge_tok or not merge_tok.is_valid:
            return _error_response(
                "jeton_fusion_invalide",
                "Cette demande de liaison a expiré ou n’est plus valide.",
                status.HTTP_400_BAD_REQUEST,
            )

        user = merge_tok.user
        eligibility_err = _check_user_google_eligibility(user, request, "fusion_mot_de_passe")
        if eligibility_err is not None:
            return eligibility_err

        if not user.has_usable_password() or not user.check_password(password):
            user.record_failed_login()
            log_activity(
                user,
                "Échec confirmation fusion Google (mot de passe incorrect)",
                user.email,
                request=request,
            )
            if user.is_locked:
                return _error_response(
                    "compte_verrouille",
                    "Trop de tentatives échouées. Compte temporairement verrouillé pendant 15 minutes.",
                    423,
                )
            return _error_response(
                "identifiants_invalides",
                "Le mot de passe actuel saisi est incorrect.",
                status.HTTP_401_UNAUTHORIZED,
            )

        return _complete_social_merge(
            merge_tok=merge_tok,
            request=request,
            action_label="Fusion compte Google confirmée par mot de passe",
        )


class GoogleMergeConfirmEmailView(APIView):
    """Confirme la liaison d'un compte existant avec Google via le jeton courriel (usage unique, 15 min)."""

    permission_classes = [AllowAny]
    throttle_classes = [SocialAuthRateThrottle]

    def post(self, request):
        serializer = GoogleMergeEmailConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email_token = serializer.validated_data["token"].strip()

        merge_tok = (
            SocialMergeToken.objects.select_related("user")
            .filter(email_token=email_token)
            .first()
        )
        if not merge_tok or not merge_tok.is_valid:
            log_activity(
                None,
                "Échec confirmation fusion Google (jeton courriel invalide ou expiré)",
                "",
                request=request,
            )
            return _error_response(
                "jeton_fusion_invalide",
                "Ce lien de confirmation est invalide, déjà utilisé ou expiré.",
                status.HTTP_400_BAD_REQUEST,
            )

        return _complete_social_merge(
            merge_tok=merge_tok,
            request=request,
            action_label="Fusion compte Google confirmée par courriel",
        )


class GoogleUnlinkView(APIView):
    """Dissocie Google du compte lecteur (interdit si c'est l'unique méthode de connexion)."""

    permission_classes = [IsAuthenticated]
    throttle_classes = [SocialAuthRateThrottle]

    def post(self, request):
        user = request.user
        social = ComptesSociaux.objects.filter(
            user=user, provider=ComptesSociaux.Provider.GOOGLE
        ).first()
        if not social:
            return _error_response(
                "google_non_lie",
                "Aucun compte Google n’est associé à votre profil.",
                status.HTTP_400_BAD_REQUEST,
            )

        has_other_provider = (
            ComptesSociaux.objects.filter(user=user).exclude(pk=social.pk).exists()
        )
        if not user.has_usable_password() and not has_other_provider:
            log_activity(
                user,
                "Refus dissociation Google : seule méthode de connexion",
                user.email,
                request=request,
            )
            return _error_response(
                "methode_connexion_unique",
                "Impossible de dissocier Google : c’est actuellement votre seule méthode de connexion. Créez d’abord un mot de passe.",
                status.HTTP_400_BAD_REQUEST,
            )

        revoke_google_token_if_possible(user)
        social.delete()
        log_activity(user, "Dissociation du compte Google", user.email, request=request)
        return Response(
            {
                "message": "Votre compte Google a été dissocié.",
                "user": UserPublicSerializer(user).data,
            }
        )


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserPublicSerializer(request.user).data)

    def patch(self, request):
        serializer = ProfileUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        if "full_name" in data:
            request.user.full_name = data["full_name"]
            request.user.save(update_fields=["full_name"])
        pref, _ = ReaderPreference.objects.get_or_create(user=request.user)
        if "interests" in data:
            pref.interests = data["interests"]
        if "notifications_enabled" in data:
            pref.notifications_enabled = data["notifications_enabled"]
        pref.save()
        return Response(UserPublicSerializer(request.user).data)


class MeAvatarView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]
    MAX_AVATAR_BYTES = 5 * 1024 * 1024

    def post(self, request):
        uploaded_file = request.FILES.get("file")
        if uploaded_file is None:
            return _error_response(
                "fichier_manquant",
                "Veuillez sélectionner ou glisser une image de profil valide.",
                status.HTTP_400_BAD_REQUEST,
            )
        file_size = int(getattr(uploaded_file, "size", 0) or 0)
        if file_size > self.MAX_AVATAR_BYTES:
            return _error_response(
                "fichier_trop_volumineux",
                "La photo de profil ne doit pas dépasser 5 Mo.",
                status.HTTP_400_BAD_REQUEST,
            )
        validate_and_rename_upload(uploaded_file, "image")
        user = request.user
        if user.avatar_file:
            user.avatar_file.delete(save=False)
        user.avatar_file = uploaded_file
        user.save(update_fields=["avatar_file", "updated_at"])
        log_activity(user, "Mise à jour de la photo de profil", user.email, request=request)
        return Response(UserPublicSerializer(user).data)

    def delete(self, request):
        user = request.user
        if user.avatar_file:
            user.avatar_file.delete(save=False)
            user.avatar_file = None
        user.avatar_url = ""
        user.save(update_fields=["avatar_file", "avatar_url", "updated_at"])
        log_activity(user, "Suppression de la photo de profil", user.email, request=request)
        return Response(UserPublicSerializer(user).data)


class FavoritesView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = Favorite.objects.filter(user=request.user).select_related(
            "article", "article__author", "article__category"
        ).prefetch_related("article__tags")
        return Response(FavoriteSerializer(qs, many=True, context={"request": request}).data)

    def post(self, request):
        article_id = request.data.get("article_id")
        article = get_object_or_404(Article, pk=article_id, status=Article.Status.PUBLIE)
        fav, created = Favorite.objects.get_or_create(user=request.user, article=article)
        if not created:
            fav.delete()
            return Response({"saved": False, "article_id": str(article.id)})
        return Response({"saved": True, "article_id": str(article.id)}, status=status.HTTP_201_CREATED)


class ReadingHistoryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = ReadingHistory.objects.filter(user=request.user).select_related("article")[:30]
        return Response(ReadingHistorySerializer(qs, many=True).data)


class GdprExportView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        favorites = list(
            Favorite.objects.filter(user=user).values("article__slug", "article__title", "created_at")
        )
        history = list(
            ReadingHistory.objects.filter(user=user).values("article__slug", "article__title", "read_at")
        )
        comments = list(
            Comment.objects.filter(author=user).values("article__slug", "content", "status", "created_at")
        )
        newsletters = list(
            NewsletterSubscriber.objects.filter(email=user.email).values("email", "is_confirmed", "created_at")
        )
        social_accounts = [
            {
                "provider": s.provider,
                "provider_label": s.get_provider_display(),
                "email_at_provider": s.email_at_provider,
                "linked_at": s.linked_at.isoformat(),
                "last_login_at": s.last_login_at.isoformat() if s.last_login_at else None,
            }
            for s in user.social_accounts.all()
        ]
        log_activity(user, "Export RGPD des données personnelles", user.email, request=request)
        return Response(
            {
                "exported_at": timezone.now().isoformat(),
                "profile": UserPublicSerializer(user).data,
                "social_accounts": social_accounts,
                "favorites": favorites,
                "reading_history": history,
                "comments": comments,
                "newsletters": newsletters,
            }
        )


class GdprDeleteAccountView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def delete(self, request):
        user = request.user
        email = user.email
        raw_refresh = request.COOKIES.get(settings.JWT_REFRESH_COOKIE_NAME)
        if raw_refresh:
            try:
                RefreshToken(raw_refresh).blacklist()
            except TokenError:
                pass
        revoke_google_token_if_possible(user)
        user.social_accounts.all().delete()
        Comment.objects.filter(author=user).update(author=None, author_name="Ancien lecteur")
        NewsletterSubscriber.objects.filter(email=email).delete()
        if user.avatar_file:
            user.avatar_file.delete(save=False)
        log_activity(None, "Suppression RGPD de compte", email, request=request)
        user.delete()
        response = Response({"message": "Votre compte et vos données personnelles ont été supprimés."})
        clear_auth_cookies(response)
        return response


class UserAdminViewSet(viewsets.ModelViewSet):
    queryset = User.objects.all().order_by("-created_at")
    serializer_class = UserRoleAdminSerializer
    permission_classes = [IsAuthenticated, CanManageUsers]
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_serializer_class(self):
        if self.action == "create":
            return UserAdminCreateSerializer
        return UserRoleAdminSerializer

    def _is_full_admin(self, user: User) -> bool:
        return bool(user.is_superuser or user.role == UserRole.ADMINISTRATEUR)

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        target_role = serializer.validated_data.get("role", UserRole.LECTEUR)
        allow_google = bool(serializer.validated_data.get("allow_google_login", False))
        if target_role == UserRole.ADMINISTRATEUR and not self._is_full_admin(request.user):
            raise PermissionDenied(
                "Seul un administrateur peut créer un compte avec le rôle Administrateur."
            )
        if allow_google and not self._is_full_admin(request.user):
            raise PermissionDenied(
                "Seul un administrateur peut activer la connexion Google sur un compte."
            )
        created = serializer.save()
        log_activity(
            request.user,
            f"Création d'un utilisateur ({created.role})",
            created.email,
            request=request,
        )
        return Response(UserRoleAdminSerializer(created).data, status=status.HTTP_201_CREATED)

    def perform_update(self, serializer):
        instance: User = self.get_object()
        next_role = serializer.validated_data.get("role", instance.role)
        if not self._is_full_admin(self.request.user) and (
            instance.role == UserRole.ADMINISTRATEUR or next_role == UserRole.ADMINISTRATEUR
        ):
            raise PermissionDenied(
                "Seul un administrateur peut modifier ou attribuer le rôle Administrateur."
            )
        if "allow_google_login" in serializer.validated_data and not self._is_full_admin(self.request.user):
            raise PermissionDenied(
                "Seul un administrateur peut modifier l’autorisation Google d’un compte."
            )
        if instance.pk == self.request.user.pk and serializer.validated_data.get("is_active") is False:
            raise PermissionDenied("Vous ne pouvez pas suspendre votre propre compte.")
        updated = serializer.save()
        log_activity(
            self.request.user,
            f"Modification rôle/statut utilisateur ({updated.role})",
            updated.email,
            request=self.request,
        )

"""Authentification JWT via cookies httpOnly + vérification CSRF + pont bidirectionnel avec la session Django Admin."""
from django.conf import settings
from django.middleware.csrf import CsrfViewMiddleware
from rest_framework import exceptions
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import AccessToken, RefreshToken


class _DummyView:
    pass


def set_auth_cookies(response, refresh: RefreshToken) -> None:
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


def clear_auth_cookies(response) -> None:
    response.delete_cookie(settings.JWT_ACCESS_COOKIE_NAME, path="/")
    response.delete_cookie(settings.JWT_REFRESH_COOKIE_NAME, path="/")


def _enforce_csrf(request) -> None:
    if request.method not in ("GET", "HEAD", "OPTIONS", "TRACE"):
        csrf_check = CsrfViewMiddleware(lambda req: None)
        reason = csrf_check.process_view(request, _DummyView(), (), {})
        if reason is not None:
            raise exceptions.PermissionDenied("Échec de la vérification CSRF.")


class CookieJWTAuthentication(JWTAuthentication):
    """Lit le jeton d'accès depuis le cookie httpOnly (ou la session Django active) et impose le CSRF sur les écritures."""

    def authenticate(self, request):
        raw_token = request.COOKIES.get(settings.JWT_ACCESS_COOKIE_NAME)
        if not raw_token:
            header = self.get_header(request)
            if header is not None:
                raw_token = self.get_raw_token(header)
                if raw_token is None:
                    return None
                validated_token = self.get_validated_token(raw_token)
                return self.get_user(validated_token), validated_token

            # Repli sur la session Django active (ex. connexion via /admin/login/ puis clic sur « Voir le site »)
            raw_request = getattr(request, "_request", request)
            session_user = getattr(raw_request, "user", None)
            if session_user is not None and session_user.is_authenticated:
                _enforce_csrf(request)
                if not session_user.is_active:
                    raise exceptions.AuthenticationFailed("Ce compte est désactivé.")
                return session_user, None
            return None

        # Vérification CSRF obligatoire pour les requêtes authentifiées par cookie
        _enforce_csrf(request)

        validated_token = self.get_validated_token(raw_token)
        user = self.get_user(validated_token)
        if not user.is_active:
            raise exceptions.AuthenticationFailed("Ce compte est désactivé.")
        return user, validated_token


def resolve_superuser_from_jwt_cookies(request):
    """Résout un superutilisateur actif à partir des cookies JWT httpOnly (accès ou refresh)."""
    from .models import User

    user_id = None
    raw_access = request.COOKIES.get(settings.JWT_ACCESS_COOKIE_NAME)
    if raw_access:
        try:
            token = AccessToken(raw_access)
            user_id = token.get("user_id")
        except TokenError:
            user_id = None

    if user_id is None:
        raw_refresh = request.COOKIES.get(settings.JWT_REFRESH_COOKIE_NAME)
        if raw_refresh:
            try:
                refresh = RefreshToken(raw_refresh)
                user_id = refresh.get("user_id")
            except TokenError:
                user_id = None

    if not user_id:
        return None

    return (
        User.objects.filter(
            pk=user_id,
            is_active=True,
            is_staff=True,
            is_superuser=True,
        )
        .first()
    )


class AdminSessionBridgeMiddleware:
    """Synchronise de façon bidirectionnelle la session Django Admin et les cookies JWT du site."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        trimmed_path = request.path.rstrip("/")

        if (
            request.method in ("GET", "HEAD")
            and request.path.startswith("/admin")
            and trimmed_path not in ("/admin/login", "/admin/logout")
        ):
            jwt_superuser = resolve_superuser_from_jwt_cookies(request)
            if jwt_superuser is not None:
                current_user = getattr(request, "user", None)
                if not (
                    current_user
                    and current_user.is_authenticated
                    and current_user.pk == jwt_superuser.pk
                ):
                    from django.contrib.auth import login as django_login

                    django_login(
                        request,
                        jwt_superuser,
                        backend="django.contrib.auth.backends.ModelBackend",
                    )

        response = self.get_response(request)

        # Connexion via /admin/login/ -> émet aussi les cookies JWT pour le site public et le CMS
        if trimmed_path == "/admin/login" and request.method == "POST":
            user = getattr(request, "user", None)
            if user is not None and user.is_authenticated and user.is_active and user.is_staff:
                set_auth_cookies(response, RefreshToken.for_user(user))

        # Déconnexion depuis /admin/logout/ -> révoque et supprime aussi les cookies JWT
        elif trimmed_path == "/admin/logout" and request.method == "POST":
            raw_refresh = request.COOKIES.get(settings.JWT_REFRESH_COOKIE_NAME)
            if raw_refresh:
                try:
                    RefreshToken(raw_refresh).blacklist()
                except TokenError:
                    pass
            clear_auth_cookies(response)

        return response



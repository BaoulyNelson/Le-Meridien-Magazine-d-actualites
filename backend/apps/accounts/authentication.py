"""Authentification JWT via cookies httpOnly + vérification CSRF sur les mutations."""
from django.conf import settings
from django.middleware.csrf import CsrfViewMiddleware
from rest_framework import exceptions
from rest_framework_simplejwt.authentication import JWTAuthentication


class _DummyView:
    pass


class CookieJWTAuthentication(JWTAuthentication):
    """Lit le jeton d'accès depuis le cookie httpOnly et impose le CSRF sur les écritures."""

    def authenticate(self, request):
        raw_token = request.COOKIES.get(settings.JWT_ACCESS_COOKIE_NAME)
        if not raw_token:
            header = self.get_header(request)
            if header is None:
                return None
            raw_token = self.get_raw_token(header)
            if raw_token is None:
                return None
            validated_token = self.get_validated_token(raw_token)
            return self.get_user(validated_token), validated_token

        # Vérification CSRF obligatoire pour les requêtes authentifiées par cookie
        if request.method not in ("GET", "HEAD", "OPTIONS", "TRACE"):
            csrf_check = CsrfViewMiddleware(lambda req: None)
            reason = csrf_check.process_view(request, _DummyView(), (), {})
            if reason is not None:
                raise exceptions.PermissionDenied("Échec de la vérification CSRF.")

        validated_token = self.get_validated_token(raw_token)
        user = self.get_user(validated_token)
        if not user.is_active:
            raise exceptions.AuthenticationFailed("Ce compte est désactivé.")
        return user, validated_token


def resolve_superuser_from_jwt_cookies(request):
    """Résout un superutilisateur actif à partir des cookies JWT httpOnly (accès ou refresh)."""
    from rest_framework_simplejwt.exceptions import TokenError
    from rest_framework_simplejwt.tokens import AccessToken, RefreshToken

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
    """Établit automatiquement la session Django sur /admin/ pour un superuser déjà connecté via JWT."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if (
            request.method in ("GET", "HEAD")
            and request.path.startswith("/admin")
            and request.path.rstrip("/") not in ("/admin/login", "/admin/logout")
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

        return self.get_response(request)


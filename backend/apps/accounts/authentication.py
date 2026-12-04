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

"""Routes d'authentification (classique + Google OIDC) et de gestion du compte lecteur."""
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    ChangePasswordView,
    CsrfTokenView,
    FavoritesView,
    GdprDeleteAccountView,
    GdprExportView,
    GoogleCallbackView,
    GoogleMergeConfirmEmailView,
    GoogleMergeConfirmPasswordView,
    GoogleMergeSendEmailView,
    GoogleStartView,
    GoogleUnlinkView,
    LoginView,
    LogoutView,
    MeAvatarView,
    MeView,
    PasswordResetConfirmView,
    PasswordResetRequestView,
    ReadingHistoryView,
    ReauthenticateView,
    RefreshCookieView,
    RegisterView,
    SetPasswordView,
    UserAdminViewSet,
    VerifyEmailView,
)

router = DefaultRouter()
router.register("users", UserAdminViewSet, basename="admin-users")

urlpatterns = [
    path("auth/csrf/", CsrfTokenView.as_view(), name="auth-csrf"),
    path("auth/register/", RegisterView.as_view(), name="auth-register"),
    path("auth/login/", LoginView.as_view(), name="auth-login"),
    path("auth/refresh/", RefreshCookieView.as_view(), name="auth-refresh"),
    path("auth/logout/", LogoutView.as_view(), name="auth-logout"),
    path("auth/verify-email/", VerifyEmailView.as_view(), name="auth-verify-email"),
    path("auth/password-reset/", PasswordResetRequestView.as_view(), name="auth-password-reset"),
    path(
        "auth/password-reset/confirm/",
        PasswordResetConfirmView.as_view(),
        name="auth-password-reset-confirm",
    ),
    path("auth/change-password/", ChangePasswordView.as_view(), name="auth-change-password"),
    path("auth/set-password/", SetPasswordView.as_view(), name="auth-set-password"),
    path("auth/reauthenticate/", ReauthenticateView.as_view(), name="auth-reauthenticate"),
    path("auth/google/start/", GoogleStartView.as_view(), name="auth-google-start"),
    path("auth/google/callback/", GoogleCallbackView.as_view(), name="auth-google-callback"),
    path(
        "auth/google/merge/send-email/",
        GoogleMergeSendEmailView.as_view(),
        name="auth-google-merge-send-email",
    ),
    path(
        "auth/google/merge/confirm-password/",
        GoogleMergeConfirmPasswordView.as_view(),
        name="auth-google-merge-confirm-password",
    ),
    path(
        "auth/google/merge/confirm-email/",
        GoogleMergeConfirmEmailView.as_view(),
        name="auth-google-merge-confirm-email",
    ),
    path("auth/google/unlink/", GoogleUnlinkView.as_view(), name="auth-google-unlink"),
    path("auth/me/", MeView.as_view(), name="auth-me"),
    path("auth/me/avatar/", MeAvatarView.as_view(), name="auth-me-avatar"),
    path("reader/favorites/", FavoritesView.as_view(), name="reader-favorites"),
    path("reader/history/", ReadingHistoryView.as_view(), name="reader-history"),
    path("reader/gdpr/export/", GdprExportView.as_view(), name="reader-gdpr-export"),
    path("reader/gdpr/delete/", GdprDeleteAccountView.as_view(), name="reader-gdpr-delete"),
    path("cms/", include(router.urls)),
]

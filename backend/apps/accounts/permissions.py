"""Matrice complète des permissions par rôle appliquée côté serveur."""
from rest_framework.permissions import BasePermission

from .models import UserRole

ROLE_MATRIX: dict[str, dict[str, bool]] = {
    UserRole.ADMINISTRATEUR: {
        "can_access_cms": True,
        "can_write": True,
        "can_review": True,
        "can_publish": True,
        "can_delete_articles": True,
        "can_manage_frontpage": True,
        "can_moderate_comments": True,
        "can_manage_media": True,
        "can_manage_newsletters": True,
        "can_manage_ads": True,
        "can_manage_subscriptions": True,
        "can_view_analytics": True,
        "can_manage_users": True,
        "can_edit_settings": True,
    },
    UserRole.REDACTEUR_EN_CHEF: {
        "can_access_cms": True,
        "can_write": True,
        "can_review": True,
        "can_publish": True,
        "can_delete_articles": True,
        "can_manage_frontpage": True,
        "can_moderate_comments": True,
        "can_manage_media": True,
        "can_manage_newsletters": True,
        "can_manage_ads": False,
        "can_manage_subscriptions": True,
        "can_view_analytics": True,
        "can_manage_users": True,
        "can_edit_settings": False,
    },
    UserRole.EDITEUR: {
        "can_access_cms": True,
        "can_write": True,
        "can_review": True,
        "can_publish": True,
        "can_delete_articles": False,
        "can_manage_frontpage": True,
        "can_moderate_comments": True,
        "can_manage_media": True,
        "can_manage_newsletters": True,
        "can_manage_ads": False,
        "can_manage_subscriptions": False,
        "can_view_analytics": True,
        "can_manage_users": False,
        "can_edit_settings": False,
    },
    UserRole.JOURNALISTE: {
        "can_access_cms": True,
        "can_write": True,
        "can_review": False,
        "can_publish": False,
        "can_delete_articles": False,
        "can_manage_frontpage": False,
        "can_moderate_comments": False,
        "can_manage_media": True,
        "can_manage_newsletters": False,
        "can_manage_ads": False,
        "can_manage_subscriptions": False,
        "can_view_analytics": True,
        "can_manage_users": False,
        "can_edit_settings": False,
    },
    UserRole.CORRESPONDANT: {
        "can_access_cms": True,
        "can_write": True,
        "can_review": False,
        "can_publish": False,
        "can_delete_articles": False,
        "can_manage_frontpage": False,
        "can_moderate_comments": False,
        "can_manage_media": True,
        "can_manage_newsletters": False,
        "can_manage_ads": False,
        "can_manage_subscriptions": False,
        "can_view_analytics": False,
        "can_manage_users": False,
        "can_edit_settings": False,
    },
    UserRole.PHOTOGRAPHE: {
        "can_access_cms": True,
        "can_write": False,
        "can_review": False,
        "can_publish": False,
        "can_delete_articles": False,
        "can_manage_frontpage": False,
        "can_moderate_comments": False,
        "can_manage_media": True,
        "can_manage_newsletters": False,
        "can_manage_ads": False,
        "can_manage_subscriptions": False,
        "can_view_analytics": False,
        "can_manage_users": False,
        "can_edit_settings": False,
    },
    UserRole.MODERATEUR: {
        "can_access_cms": True,
        "can_write": False,
        "can_review": False,
        "can_publish": False,
        "can_delete_articles": False,
        "can_manage_frontpage": False,
        "can_moderate_comments": True,
        "can_manage_media": False,
        "can_manage_newsletters": False,
        "can_manage_ads": False,
        "can_manage_subscriptions": False,
        "can_view_analytics": False,
        "can_manage_users": False,
        "can_edit_settings": False,
    },
    UserRole.RESPONSABLE_PUB: {
        "can_access_cms": True,
        "can_write": False,
        "can_review": False,
        "can_publish": False,
        "can_delete_articles": False,
        "can_manage_frontpage": False,
        "can_moderate_comments": False,
        "can_manage_media": False,
        "can_manage_newsletters": False,
        "can_manage_ads": True,
        "can_manage_subscriptions": True,
        "can_view_analytics": True,
        "can_manage_users": False,
        "can_edit_settings": False,
    },
    UserRole.LECTEUR: {
        "can_access_cms": False,
        "can_write": False,
        "can_review": False,
        "can_publish": False,
        "can_delete_articles": False,
        "can_manage_frontpage": False,
        "can_moderate_comments": False,
        "can_manage_media": False,
        "can_manage_newsletters": False,
        "can_manage_ads": False,
        "can_manage_subscriptions": False,
        "can_view_analytics": False,
        "can_manage_users": False,
        "can_edit_settings": False,
    },
}


def user_has_perm(user, perm_key: str) -> bool:
    if not user or not user.is_authenticated:
        return False
    if getattr(user, "is_superuser", False):
        return True
    return ROLE_MATRIX.get(user.role, {}).get(perm_key, False)


def permission_for(perm_key: str):
    class DynamicRolePermission(BasePermission):
        message = "Vous ne disposez pas des droits nécessaires pour effectuer cette action."

        def has_permission(self, request, view):
            return user_has_perm(request.user, perm_key)

    return DynamicRolePermission


CanAccessCms = permission_for("can_access_cms")
CanWriteEditorial = permission_for("can_write")
CanReviewEditorial = permission_for("can_review")
CanPublishEditorial = permission_for("can_publish")
CanManageFrontPage = permission_for("can_manage_frontpage")
CanModerateComments = permission_for("can_moderate_comments")
CanManageMedia = permission_for("can_manage_media")
CanManageNewsletters = permission_for("can_manage_newsletters")
CanManageAds = permission_for("can_manage_ads")
CanManageSubscriptions = permission_for("can_manage_subscriptions")
CanViewAnalytics = permission_for("can_view_analytics")
CanManageUsers = permission_for("can_manage_users")
CanEditSettings = permission_for("can_edit_settings")

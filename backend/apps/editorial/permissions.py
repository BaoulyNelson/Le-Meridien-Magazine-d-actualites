"""Permissions DRF au niveau objet et contrôle des transitions du workflow éditorial."""
from rest_framework.permissions import BasePermission

from apps.accounts.models import UserRole
from apps.accounts.permissions import user_has_perm

from .models import Article

EDITORIAL_LEAD_ROLES: set[str] = {
    UserRole.EDITEUR,
    UserRole.REDACTEUR_EN_CHEF,
    UserRole.ADMINISTRATEUR,
}

# Transitions autorisées par statut source et rôle (Workflow Option B)
WORKFLOW_TRANSITIONS: dict[tuple[str, str], set[str]] = {
    (Article.Status.BROUILLON, Article.Status.RELECTURE): {
        UserRole.JOURNALISTE,
        UserRole.CORRESPONDANT,
        *EDITORIAL_LEAD_ROLES,
    },
    (Article.Status.BROUILLON, Article.Status.VALIDE): EDITORIAL_LEAD_ROLES,
    (Article.Status.BROUILLON, Article.Status.PROGRAMME): EDITORIAL_LEAD_ROLES,
    (Article.Status.BROUILLON, Article.Status.PUBLIE): EDITORIAL_LEAD_ROLES,
    (Article.Status.BROUILLON, Article.Status.ARCHIVE): EDITORIAL_LEAD_ROLES,
    (Article.Status.RELECTURE, Article.Status.BROUILLON): EDITORIAL_LEAD_ROLES,
    (Article.Status.RELECTURE, Article.Status.VALIDE): EDITORIAL_LEAD_ROLES,
    (Article.Status.RELECTURE, Article.Status.PROGRAMME): EDITORIAL_LEAD_ROLES,
    (Article.Status.RELECTURE, Article.Status.PUBLIE): EDITORIAL_LEAD_ROLES,
    (Article.Status.RELECTURE, Article.Status.ARCHIVE): EDITORIAL_LEAD_ROLES,
    (Article.Status.VALIDE, Article.Status.BROUILLON): EDITORIAL_LEAD_ROLES,
    (Article.Status.VALIDE, Article.Status.PROGRAMME): EDITORIAL_LEAD_ROLES,
    (Article.Status.VALIDE, Article.Status.PUBLIE): EDITORIAL_LEAD_ROLES,
    (Article.Status.VALIDE, Article.Status.ARCHIVE): EDITORIAL_LEAD_ROLES,
    (Article.Status.PROGRAMME, Article.Status.BROUILLON): EDITORIAL_LEAD_ROLES,
    (Article.Status.PROGRAMME, Article.Status.PUBLIE): EDITORIAL_LEAD_ROLES,
    (Article.Status.PROGRAMME, Article.Status.ARCHIVE): EDITORIAL_LEAD_ROLES,
    (Article.Status.PUBLIE, Article.Status.BROUILLON): EDITORIAL_LEAD_ROLES,
    (Article.Status.PUBLIE, Article.Status.ARCHIVE): EDITORIAL_LEAD_ROLES,
    (Article.Status.ARCHIVE, Article.Status.BROUILLON): {
        UserRole.REDACTEUR_EN_CHEF,
        UserRole.ADMINISTRATEUR,
    },
}

WORKFLOW_TARGET_ORDER: tuple[str, ...] = (
    Article.Status.RELECTURE,
    Article.Status.VALIDE,
    Article.Status.PROGRAMME,
    Article.Status.PUBLIE,
    Article.Status.BROUILLON,
    Article.Status.ARCHIVE,
)


def get_allowed_transitions_for_user(article: Article, user) -> list[str]:
    """Retourne les statuts cibles autorisés pour cet utilisateur et cet article."""
    if not user or not getattr(user, "is_authenticated", False):
        return []
    if not (
        user.is_superuser
        or user_has_perm(user, "can_write")
        or user_has_perm(user, "can_review")
        or user_has_perm(user, "can_publish")
    ):
        return []

    if not user.is_superuser and user.role in (
        UserRole.JOURNALISTE,
        UserRole.CORRESPONDANT,
    ):
        is_owner = article.created_by_id == user.id or (
            article.author and article.author.user_id == user.id
        )
        if not is_owner or article.status not in (
            Article.Status.BROUILLON,
            Article.Status.RELECTURE,
        ):
            return []

    allowed: list[str] = []
    for target in WORKFLOW_TARGET_ORDER:
        if target == article.status:
            continue
        roles = WORKFLOW_TRANSITIONS.get((article.status, target), set())
        if roles and (user.is_superuser or user.role in roles):
            allowed.append(target)
    return allowed


class CanManageArticleObject(BasePermission):
    """Un journaliste/correspondant ne modifie que ses propres articles (hors publication)."""
    message = "Vous ne pouvez modifier que vos propres articles."

    def has_permission(self, request, view):
        if request.method in ("GET", "HEAD", "OPTIONS"):
            return user_has_perm(request.user, "can_write") or user_has_perm(
                request.user, "can_review"
            )
        if request.method == "DELETE":
            return user_has_perm(request.user, "can_delete_articles")
        return user_has_perm(request.user, "can_write") or user_has_perm(
            request.user, "can_review"
        )

    def has_object_permission(self, request, view, obj: Article):
        user = request.user
        if user.is_superuser or user.role in (
            UserRole.ADMINISTRATEUR,
            UserRole.REDACTEUR_EN_CHEF,
            UserRole.EDITEUR,
        ):
            if request.method == "DELETE":
                return user_has_perm(user, "can_delete_articles")
            return True

        # Journaliste ou correspondant : lecture dans le CMS ou écriture sur ses propres articles non publiés
        is_owner = (
            obj.created_by_id == user.id
            or (obj.author and obj.author.user_id == user.id)
        )
        if request.method in ("GET", "HEAD", "OPTIONS"):
            return True
        if not is_owner:
            return False
        return obj.status in (Article.Status.BROUILLON, Article.Status.RELECTURE)

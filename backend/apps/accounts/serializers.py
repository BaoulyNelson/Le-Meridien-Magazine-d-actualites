"""Serializers d'authentification, comptes sociaux, profil, préférences, favoris et gestion des utilisateurs."""
from django.contrib.auth import password_validation
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from apps.business.models import Subscription
from apps.common.sanitization import sanitize_plain_text
from apps.editorial.models import Category

from .models import (
    ComptesSociaux,
    Favorite,
    ReaderPreference,
    ReadingHistory,
    SocialAuthState,
    User,
    UserRole,
)
from .permissions import ROLE_MATRIX


def validate_password_for_user(password: str, user: User | None, field_name: str = "password") -> None:
    try:
        password_validation.validate_password(password, user=user)
    except DjangoValidationError as exc:
        raise serializers.ValidationError({field_name: list(exc.messages)})


class SocialAccountPublicSerializer(serializers.ModelSerializer):
    provider_label = serializers.CharField(source="get_provider_display", read_only=True)

    class Meta:
        model = ComptesSociaux
        fields = [
            "provider",
            "provider_label",
            "email_at_provider",
            "linked_at",
            "last_login_at",
        ]


class UserPublicSerializer(serializers.ModelSerializer):
    avatar_url = serializers.SerializerMethodField()
    permissions = serializers.SerializerMethodField()
    subscription_plan_id = serializers.SerializerMethodField()
    interests = serializers.SerializerMethodField()
    notifications_enabled = serializers.SerializerMethodField()
    has_password = serializers.SerializerMethodField()
    has_recent_reauth = serializers.SerializerMethodField()
    social_accounts = SocialAccountPublicSerializer(many=True, read_only=True)

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "full_name",
            "avatar_url",
            "role",
            "is_superuser",
            "allow_google_login",
            "email_verified",
            "has_password",
            "has_recent_reauth",
            "social_accounts",
            "permissions",
            "subscription_plan_id",
            "interests",
            "notifications_enabled",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "role",
            "is_superuser",
            "allow_google_login",
            "email_verified",
            "created_at",
        ]

    def get_avatar_url(self, obj: User) -> str:
        if getattr(obj, "avatar_file", None):
            try:
                return obj.avatar_file.url
            except ValueError:
                pass
        return obj.avatar_url or ""

    def get_permissions(self, obj: User) -> dict[str, bool]:
        if obj.is_superuser:
            return {k: True for k in ROLE_MATRIX[UserRole.ADMINISTRATEUR]}
        return ROLE_MATRIX.get(obj.role, ROLE_MATRIX[UserRole.LECTEUR])

    def get_subscription_plan_id(self, obj: User) -> str | None:
        active = (
            Subscription.objects.filter(user=obj, is_active=True)
            .select_related("plan")
            .first()
        )
        return active.plan_id if active else None

    def get_interests(self, obj: User) -> list[str]:
        pref = getattr(obj, "preferences", None)
        return pref.interests if pref else []

    def get_notifications_enabled(self, obj: User) -> bool:
        pref = getattr(obj, "preferences", None)
        return pref.notifications_enabled if pref else True

    def get_has_password(self, obj: User) -> bool:
        return obj.has_usable_password()

    def get_has_recent_reauth(self, obj: User) -> bool:
        return obj.has_recent_reauth()


class RegisterSerializer(serializers.Serializer):
    email = serializers.EmailField()
    full_name = serializers.CharField(min_length=2, max_length=150)
    password = serializers.CharField(write_only=True, min_length=8)

    def validate_email(self, value: str) -> str:
        clean = value.strip().lower()
        if User.objects.filter(email__iexact=clean).exists():
            raise serializers.ValidationError("Un compte existe déjà avec cette adresse courriel.")
        return clean

    def validate_full_name(self, value: str) -> str:
        return sanitize_plain_text(value)

    def validate(self, attrs):
        candidate = User(email=attrs.get("email", ""), full_name=attrs.get("full_name", ""))
        validate_password_for_user(attrs.get("password", ""), candidate, "password")
        return attrs

    def create(self, validated_data):
        user = User.objects.create_user(
            email=validated_data["email"],
            full_name=validated_data["full_name"],
            password=validated_data["password"],
            role=UserRole.LECTEUR,
        )
        user.mark_reauthenticated(save=True)
        ReaderPreference.objects.create(user=user, interests=["politique", "economie"])
        return user


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)


class ProfileUpdateSerializer(serializers.Serializer):
    full_name = serializers.CharField(min_length=2, max_length=150, required=False)
    interests = serializers.ListField(child=serializers.SlugField(), required=False)
    notifications_enabled = serializers.BooleanField(required=False)

    def validate_full_name(self, value: str) -> str:
        return sanitize_plain_text(value)

    def validate_interests(self, value: list[str]) -> list[str]:
        valid_slugs = set(Category.objects.values_list("slug", flat=True))
        return [s for s in value if s in valid_slugs]


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordResetConfirmSerializer(serializers.Serializer):
    token = serializers.CharField()
    new_password = serializers.CharField(write_only=True, min_length=8)

    def validate_new_password(self, value: str) -> str:
        user = self.context.get("user")
        validate_password_for_user(value, user, "new_password")
        return value


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True, min_length=8)

    def validate(self, attrs):
        user: User = self.context["user"]
        if not user.has_usable_password() or not user.check_password(attrs.get("current_password", "")):
            raise serializers.ValidationError({"current_password": ["Le mot de passe actuel est incorrect."]})
        if attrs.get("current_password") == attrs.get("new_password"):
            raise serializers.ValidationError(
                {"new_password": ["Le nouveau mot de passe doit être différent de l’ancien."]}
            )
        validate_password_for_user(attrs.get("new_password", ""), user, "new_password")
        return attrs


class SetPasswordSerializer(serializers.Serializer):
    new_password = serializers.CharField(write_only=True, min_length=8)

    def validate_new_password(self, value: str) -> str:
        user: User = self.context["user"]
        if user.has_usable_password():
            raise serializers.ValidationError("Un mot de passe est déjà défini sur ce compte.")
        validate_password_for_user(value, user, "new_password")
        return value


class ReauthenticateSerializer(serializers.Serializer):
    password = serializers.CharField(write_only=True)


class GoogleStartSerializer(serializers.Serializer):
    intent = serializers.ChoiceField(
        choices=SocialAuthState.Intent.choices,
        default=SocialAuthState.Intent.LOGIN,
    )
    redirect_uri = serializers.CharField(max_length=500)
    next_path = serializers.CharField(max_length=300, required=False, allow_blank=True, default="")

    def validate_next_path(self, value: str) -> str:
        clean = (value or "").strip()
        if clean and (not clean.startswith("/") or clean.startswith("//")):
            return "/compte"
        return clean


class GoogleCallbackSerializer(serializers.Serializer):
    code = serializers.CharField(required=False, allow_blank=True, default="")
    state = serializers.CharField(required=False, allow_blank=True, default="")
    redirect_uri = serializers.CharField(required=False, allow_blank=True, default="")
    error = serializers.CharField(required=False, allow_blank=True, default="")


class GoogleMergePasswordSerializer(serializers.Serializer):
    merge_token = serializers.CharField()
    password = serializers.CharField(write_only=True)


class GoogleMergeEmailSendSerializer(serializers.Serializer):
    merge_token = serializers.CharField()


class GoogleMergeEmailConfirmSerializer(serializers.Serializer):
    token = serializers.CharField()


class FavoriteSerializer(serializers.ModelSerializer):
    article_id = serializers.UUIDField(source="article.id", read_only=True)
    article_slug = serializers.SlugField(source="article.slug", read_only=True)
    article_title = serializers.CharField(source="article.title", read_only=True)
    article_category = serializers.CharField(source="article.category_id", read_only=True)
    article = serializers.SerializerMethodField()

    class Meta:
        model = Favorite
        fields = [
            "id",
            "article_id",
            "article_slug",
            "article_title",
            "article_category",
            "article",
            "created_at",
        ]

    def get_article(self, obj: Favorite):
        from apps.editorial.serializers import ArticleDetailSerializer

        return ArticleDetailSerializer(obj.article, context=self.context).data


class ReadingHistorySerializer(serializers.ModelSerializer):
    article_id = serializers.UUIDField(source="article.id", read_only=True)
    article_slug = serializers.SlugField(source="article.slug", read_only=True)
    article_title = serializers.CharField(source="article.title", read_only=True)

    class Meta:
        model = ReadingHistory
        fields = ["id", "article_id", "article_slug", "article_title", "read_at"]


class UserRoleAdminSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "full_name",
            "role",
            "is_active",
            "email_verified",
            "allow_google_login",
            "created_at",
        ]
        read_only_fields = ["id", "email", "created_at"]


class UserAdminCreateSerializer(serializers.Serializer):
    email = serializers.EmailField()
    full_name = serializers.CharField(min_length=2, max_length=150)
    role = serializers.ChoiceField(choices=UserRole.choices, default=UserRole.LECTEUR)
    password = serializers.CharField(write_only=True, min_length=8, required=False, allow_blank=True)
    email_verified = serializers.BooleanField(default=True, required=False)
    allow_google_login = serializers.BooleanField(default=False, required=False)

    def validate_email(self, value: str) -> str:
        clean = value.strip().lower()
        if User.objects.filter(email__iexact=clean).exists():
            raise serializers.ValidationError("Un utilisateur existe déjà avec cette adresse courriel.")
        return clean

    def validate_full_name(self, value: str) -> str:
        return sanitize_plain_text(value)

    def validate(self, attrs):
        password = attrs.get("password") or ""
        allow_google = bool(attrs.get("allow_google_login", False))
        if not password and not allow_google:
            raise serializers.ValidationError(
                {"password": ["Un mot de passe est requis sauf si la connexion Google est activée sans mot de passe."]}
            )
        if password:
            candidate = User(email=attrs.get("email", ""), full_name=attrs.get("full_name", ""))
            validate_password_for_user(password, candidate, "password")
        return attrs

    def create(self, validated_data):
        password = validated_data.get("password") or None
        user = User.objects.create_user(
            email=validated_data["email"],
            full_name=validated_data["full_name"],
            password=password,
            role=validated_data["role"],
            email_verified=validated_data.get("email_verified", True),
            allow_google_login=validated_data.get("allow_google_login", False),
        )
        ReaderPreference.objects.create(user=user, interests=["politique", "economie"])
        return user

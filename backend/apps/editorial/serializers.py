"""Serializers éditoriaux avec mur d'abonnement côté serveur et validation stricte des blocs JSON."""
from django.utils.text import slugify
from rest_framework import serializers
from rest_framework.exceptions import APIException

from apps.accounts.models import UserRole
from apps.business.models import Subscription
from apps.common.sanitization import (
    sanitize_and_validate_blocks,
    sanitize_plain_text,
    validate_safe_url,
)

from .models import (
    Article,
    ArticleRevision,
    AuthorProfile,
    Category,
    Dossier,
    InternalNote,
    LiveBlog,
    LiveBlogUpdate,
    MediaAsset,
    Tag,
)
from .permissions import get_allowed_transitions_for_user


class VersionConflictError(APIException):
    status_code = 409
    default_code = "conflit_version"
    default_detail = "Conflit de version : l'article a été modifié entre-temps."


def user_has_active_subscription_or_staff(request) -> bool:
    if not request or not request.user or not request.user.is_authenticated:
        return False
    user = request.user
    if user.is_superuser or user.role in (
        UserRole.ADMINISTRATEUR,
        UserRole.REDACTEUR_EN_CHEF,
        UserRole.EDITEUR,
        UserRole.JOURNALISTE,
    ):
        return True
    return Subscription.objects.filter(user=user, is_active=True).exists()


class CategorySerializer(serializers.ModelSerializer):
    slug = serializers.SlugField(required=False, allow_blank=True, max_length=64)
    subtopics = serializers.SerializerMethodField(read_only=True)
    subtopics_list = serializers.ListField(
        child=serializers.CharField(max_length=100),
        required=False,
        write_only=True,
    )

    class Meta:
        model = Category
        fields = [
            "slug",
            "name",
            "description",
            "accent_color",
            "display_order",
            "subtopics",
            "subtopics_list",
        ]

    def get_subtopics(self, obj: Category) -> list[str]:
        return [s.name for s in obj.subtopics.all()]

    def validate_name(self, value: str) -> str:
        clean = sanitize_plain_text(value)
        if len(clean) < 2:
            raise serializers.ValidationError("Le nom de la rubrique doit contenir au moins 2 caractères.")
        return clean

    def validate_description(self, value: str) -> str:
        return sanitize_plain_text(value)

    def validate_accent_color(self, value: str) -> str:
        import re

        clean = sanitize_plain_text(value or "#102A43")
        if not re.match(r"^#[0-9A-Fa-f]{3,8}$", clean):
            raise serializers.ValidationError("La couleur d'accent doit être un code hexadécimal valide.")
        return clean

    def _sync_subtopics(self, category: Category, names: list[str] | None):
        if names is None:
            return
        from .models import Subtopic

        cleaned_names = []
        for raw in names:
            clean = sanitize_plain_text(str(raw))[:100]
            if clean and clean not in cleaned_names:
                cleaned_names.append(clean)
        category.subtopics.all().delete()
        for sub_name in cleaned_names:
            Subtopic.objects.get_or_create(
                category=category,
                slug=slugify(sub_name) or "sous-rubrique",
                defaults={"name": sub_name},
            )

    def create(self, validated_data):
        subtopics_list = validated_data.pop("subtopics_list", None)
        if not validated_data.get("slug"):
            base = slugify(validated_data["name"])[:56] or "rubrique"
            slug = base
            counter = 1
            while Category.objects.filter(slug=slug).exists():
                slug = f"{base}-{counter}"
                counter += 1
            validated_data["slug"] = slug
        else:
            validated_data["slug"] = slugify(validated_data["slug"])[:64]
            if Category.objects.filter(slug=validated_data["slug"]).exists():
                raise serializers.ValidationError({"slug": "Une rubrique avec ce slug existe déjà."})
        category = Category.objects.create(**validated_data)
        self._sync_subtopics(category, subtopics_list)
        return category

    def update(self, instance: Category, validated_data):
        subtopics_list = validated_data.pop("subtopics_list", None)
        validated_data.pop("slug", None)
        for attr, val in validated_data.items():
            setattr(instance, attr, val)
        instance.save()
        self._sync_subtopics(instance, subtopics_list)
        return instance


class AuthorProfileSerializer(serializers.ModelSerializer):
    beat = serializers.SlugField(
        source="beat_id", allow_null=True, allow_blank=True, required=False
    )
    bio = serializers.CharField(required=False, allow_blank=True, default="")
    location = serializers.CharField(
        max_length=100, required=False, allow_blank=True, default=""
    )
    article_count = serializers.SerializerMethodField()

    class Meta:
        model = AuthorProfile
        fields = [
            "id",
            "name",
            "role_title",
            "bio",
            "initials",
            "avatar_bg",
            "beat",
            "email",
            "location",
            "article_count",
        ]

    def validate_beat(self, value: str | None) -> str | None:
        if not value:
            return None
        if not Category.objects.filter(slug=value).exists():
            raise serializers.ValidationError("Rubrique inconnue pour ce journaliste.")
        return value

    def get_article_count(self, obj: AuthorProfile) -> int:
        annotated = getattr(obj, "published_articles_count", None)
        if annotated is not None:
            return int(annotated)
        return obj.articles.filter(status=Article.Status.PUBLIE).count()


class ArticleRevisionSerializer(serializers.ModelSerializer):
    class Meta:
        model = ArticleRevision
        fields = ["id", "version_number", "saved_at", "author_name", "note", "title"]


class InternalNoteSerializer(serializers.ModelSerializer):
    class Meta:
        model = InternalNote
        fields = ["id", "author_name", "role_label", "text", "created_at"]


class ArticleListSerializer(serializers.ModelSerializer):
    category = serializers.CharField(source="category_id")
    author_id = serializers.CharField(read_only=True)
    author_name = serializers.CharField(source="author.name", read_only=True)
    tags = serializers.SerializerMethodField()
    allowed_transitions = serializers.SerializerMethodField()

    class Meta:
        model = Article
        fields = [
            "id",
            "slug",
            "kicker",
            "title",
            "deck",
            "category",
            "subtopic",
            "badge",
            "status",
            "allowed_transitions",
            "author_id",
            "author_name",
            "co_author_id",
            "published_at",
            "updated_at",
            "scheduled_for",
            "read_time_minutes",
            "image",
            "image_caption",
            "image_credit",
            "tags",
            "is_premium",
            "is_featured",
            "is_sub_featured",
            "is_urgent",
            "is_dont_miss",
            "views",
            "avg_read_completion",
            "dossier_id",
            "fact_check_verdict",
            "fact_check_claim",
            "version",
        ]

    def get_tags(self, obj: Article) -> list[str]:
        return [t.name for t in obj.tags.all()]

    def get_allowed_transitions(self, obj: Article) -> list[str]:
        request = self.context.get("request")
        if not request:
            return []
        return get_allowed_transitions_for_user(obj, request.user)


class ArticleDetailSerializer(ArticleListSerializer):
    blocks = serializers.SerializerMethodField()
    is_paywalled = serializers.SerializerMethodField()
    revisions = ArticleRevisionSerializer(many=True, read_only=True)
    internal_notes = InternalNoteSerializer(many=True, read_only=True)

    class Meta(ArticleListSerializer.Meta):
        fields = ArticleListSerializer.Meta.fields + [
            "seo_title",
            "seo_description",
            "seo_keyword",
            "blocks",
            "is_paywalled",
            "revisions",
            "internal_notes",
            "assigned_reviewer_id",
        ]

    def get_is_paywalled(self, obj: Article) -> bool:
        if not obj.is_premium:
            return False
        request = self.context.get("request")
        return not user_has_active_subscription_or_staff(request)

    def get_blocks(self, obj: Article) -> list:
        """Application stricte du mur d'abonnement côté serveur : seuls les 2 premiers blocs sont envoyés."""
        if obj.is_premium and self.get_is_paywalled(obj):
            return (obj.blocks or [])[:2]
        return obj.blocks or []


class ArticleWriteSerializer(serializers.ModelSerializer):
    slug = serializers.SlugField(required=False, allow_blank=True)
    category = serializers.SlugRelatedField(slug_field="slug", queryset=Category.objects.all())
    author_id = serializers.SlugRelatedField(
        source="author", slug_field="id", queryset=AuthorProfile.objects.all()
    )
    tags = serializers.ListField(child=serializers.CharField(max_length=60), required=False, write_only=True)
    version = serializers.IntegerField(required=False)
    revision_note = serializers.CharField(max_length=200, required=False, write_only=True)

    class Meta:
        model = Article
        fields = [
            "id",
            "slug",
            "kicker",
            "title",
            "deck",
            "category",
            "subtopic",
            "badge",
            "author_id",
            "co_author",
            "scheduled_for",
            "image",
            "image_caption",
            "image_credit",
            "tags",
            "is_premium",
            "is_featured",
            "is_sub_featured",
            "is_urgent",
            "is_dont_miss",
            "dossier",
            "fact_check_verdict",
            "fact_check_claim",
            "seo_title",
            "seo_description",
            "seo_keyword",
            "blocks",
            "version",
            "revision_note",
        ]
        read_only_fields = ["id"]

    def validate_title(self, value: str) -> str:
        return sanitize_plain_text(value)

    def validate_deck(self, value: str) -> str:
        return sanitize_plain_text(value)

    def validate_kicker(self, value: str) -> str:
        return sanitize_plain_text(value)

    def validate_image(self, value: str) -> str:
        return validate_safe_url(value)

    def validate_blocks(self, value: list) -> list:
        return sanitize_and_validate_blocks(value)

    def validate(self, attrs):
        if self.instance is not None:
            client_version = attrs.pop("version", None)
            request = self.context.get("request")
            if_match = request.headers.get("If-Match") if request else None
            if if_match:
                try:
                    client_version = int(if_match.strip('"'))
                except ValueError:
                    pass
            if client_version is not None and client_version != self.instance.version:
                raise VersionConflictError(
                    detail=(
                        f"Conflit de version (actuelle : v{self.instance.version}, "
                        f"reçue : v{client_version}). Rechargez l'article."
                    )
                )
        return attrs


    def _sync_tags_and_wordcount(self, article: Article, tags_list: list[str] | None):
        if tags_list is not None:
            tag_objs = []
            for raw in tags_list:
                clean = sanitize_plain_text(raw)[:60]
                if not clean:
                    continue
                t, _ = Tag.objects.get_or_create(slug=slugify(clean), defaults={"name": clean})
                tag_objs.append(t)
            article.tags.set(tag_objs)

        words = sum(
            len(str(b.get("text", "")).split())
            for b in (article.blocks or [])
            if isinstance(b, dict)
        )
        article.read_time_minutes = max(2, round(words / 180))
        article.save(update_fields=["read_time_minutes"])

    def create(self, validated_data):
        tags_list = validated_data.pop("tags", [])
        revision_note = validated_data.pop("revision_note", "Création initiale")
        validated_data.pop("version", None)
        if not validated_data.get("slug"):
            base_slug = slugify(validated_data["title"])[:190] or "article"
            slug = base_slug
            counter = 1
            while Article.objects.filter(slug=slug).exists():
                slug = f"{base_slug}-{counter}"
                counter += 1
            validated_data["slug"] = slug

        request = self.context.get("request")
        if request and request.user.is_authenticated:
            validated_data["created_by"] = request.user

        article = Article.objects.create(**validated_data)
        self._sync_tags_and_wordcount(article, tags_list)
        ArticleRevision.objects.create(
            article=article,
            version_number=article.version,
            author_name=getattr(request.user, "full_name", "Rédaction") if request else "Rédaction",
            note=sanitize_plain_text(revision_note),
            title=article.title,
            deck=article.deck,
            blocks=article.blocks,
        )
        return article

    def update(self, instance: Article, validated_data):
        tags_list = validated_data.pop("tags", None)
        revision_note = validated_data.pop("revision_note", "Sauvegarde de l'éditeur")
        for attr, val in validated_data.items():
            setattr(instance, attr, val)
        instance.version += 1
        instance.save()
        self._sync_tags_and_wordcount(instance, tags_list)

        request = self.context.get("request")
        ArticleRevision.objects.create(
            article=instance,
            version_number=instance.version,
            author_name=getattr(request.user, "full_name", "Rédaction") if request else "Rédaction",
            note=sanitize_plain_text(revision_note),
            title=instance.title,
            deck=instance.deck,
            blocks=instance.blocks,
        )
        return instance

    def to_representation(self, instance: Article):
        return ArticleDetailSerializer(instance, context=self.context).data


class MediaAssetSerializer(serializers.ModelSerializer):
    url = serializers.CharField(source="resolved_url", read_only=True)

    class Meta:
        model = MediaAsset
        fields = [
            "id",
            "title",
            "asset_type",
            "url",
            "mime_type",
            "original_filename",
            "file_size",
            "caption",
            "credit",
            "dimensions",
            "crop_focus",
            "uploaded_at",
        ]


class DossierSerializer(serializers.ModelSerializer):
    category = serializers.CharField(source="category_id")
    article_ids = serializers.SerializerMethodField()

    class Meta:
        model = Dossier
        fields = [
            "id",
            "slug",
            "title",
            "subtitle",
            "description",
            "cover_image",
            "category",
            "article_ids",
            "updated_at",
        ]

    def get_article_ids(self, obj: Dossier) -> list[str]:
        return [str(a.id) for a in obj.articles.all() if a.status == Article.Status.PUBLIE]


class LiveBlogUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = LiveBlogUpdate
        fields = ["id", "timestamp", "title", "content", "author_name", "is_key_event"]


class LiveBlogSerializer(serializers.ModelSerializer):
    category = serializers.SlugRelatedField(
        slug_field="slug", queryset=Category.objects.all()
    )
    updates = LiveBlogUpdateSerializer(many=True, read_only=True)

    class Meta:
        model = LiveBlog
        fields = ["id", "slug", "title", "summary", "category", "is_active", "started_at", "updates"]

"""Serializers communauté, multimédia, sondages, commentaires, newsletters, contact et tuyaux anonymes."""
import uuid

from django.utils import timezone
from rest_framework import serializers

from apps.common.sanitization import sanitize_plain_text, validate_safe_url
from apps.editorial.models import Article, Category

from .models import (
    AnonymousTip,
    Comment,
    ContactMessage,
    EventItem,
    GalleryPhoto,
    NewsletterCampaign,
    NewsletterTopic,
    PhotoGallery,
    PodcastItem,
    Poll,
    PollOption,
    VideoItem,
)


class VideoItemSerializer(serializers.ModelSerializer):
    id = serializers.CharField(required=False, max_length=40)
    category = serializers.SlugRelatedField(slug_field="slug", queryset=Category.objects.all())
    published_at = serializers.DateTimeField(required=False)
    video_url = serializers.CharField(required=False, allow_blank=True, default="", max_length=500)

    class Meta:
        model = VideoItem
        fields = [
            "id",
            "title",
            "category",
            "duration",
            "published_at",
            "thumbnail",
            "video_url",
            "summary",
            "author_name",
            "views",
        ]
        read_only_fields = ["views"]

    def validate_title(self, value: str) -> str:
        clean = sanitize_plain_text(value)
        if len(clean) < 3:
            raise serializers.ValidationError("Le titre de la vidéo doit contenir au moins 3 caractères.")
        return clean

    def validate_duration(self, value: str) -> str:
        return sanitize_plain_text(value) or "00:00"

    def validate_thumbnail(self, value: str) -> str:
        clean = validate_safe_url(value)
        if not clean:
            raise serializers.ValidationError("L'image d'aperçu est requise.")
        return clean

    def validate_video_url(self, value: str) -> str:
        return validate_safe_url(value)

    def validate_summary(self, value: str) -> str:
        return sanitize_plain_text(value)

    def validate_author_name(self, value: str) -> str:
        return sanitize_plain_text(value) or "Rédaction"

    def create(self, validated_data):
        if not validated_data.get("id"):
            validated_data["id"] = f"vid-{uuid.uuid4().hex[:8]}"
        if not validated_data.get("published_at"):
            validated_data["published_at"] = timezone.now()
        return super().create(validated_data)


class PodcastItemSerializer(serializers.ModelSerializer):
    id = serializers.CharField(required=False, max_length=40)
    published_at = serializers.DateTimeField(required=False)
    audio_url = serializers.CharField(required=False, allow_blank=True, default="", max_length=500)

    class Meta:
        model = PodcastItem
        fields = [
            "id",
            "title",
            "series",
            "episode_number",
            "duration_seconds",
            "duration_label",
            "published_at",
            "cover_image",
            "audio_url",
            "host_name",
            "summary",
        ]

    def validate_title(self, value: str) -> str:
        clean = sanitize_plain_text(value)
        if len(clean) < 3:
            raise serializers.ValidationError("Le titre de l'épisode doit contenir au moins 3 caractères.")
        return clean

    def validate_series(self, value: str) -> str:
        return sanitize_plain_text(value) or "La Matinale du Méridien"

    def validate_duration_label(self, value: str) -> str:
        return sanitize_plain_text(value) or "10 min"

    def validate_cover_image(self, value: str) -> str:
        clean = validate_safe_url(value)
        if not clean:
            raise serializers.ValidationError("L'image de couverture est requise.")
        return clean

    def validate_audio_url(self, value: str) -> str:
        return validate_safe_url(value)

    def validate_host_name(self, value: str) -> str:
        return sanitize_plain_text(value) or "Rédaction"

    def validate_summary(self, value: str) -> str:
        return sanitize_plain_text(value)

    def create(self, validated_data):
        if not validated_data.get("id"):
            validated_data["id"] = f"pod-{uuid.uuid4().hex[:8]}"
        if not validated_data.get("published_at"):
            validated_data["published_at"] = timezone.now()
        return super().create(validated_data)


class GalleryPhotoSerializer(serializers.ModelSerializer):
    class Meta:
        model = GalleryPhoto
        fields = ["id", "src", "caption", "credit", "location", "order"]


class PhotoGallerySerializer(serializers.ModelSerializer):
    category = serializers.CharField(source="category_id")
    photos = GalleryPhotoSerializer(many=True, read_only=True)

    class Meta:
        model = PhotoGallery
        fields = [
            "id",
            "title",
            "category",
            "photographer",
            "published_at",
            "description",
            "photos",
        ]


class PollOptionSerializer(serializers.ModelSerializer):
    votes = serializers.IntegerField(source="votes_count", read_only=True)

    class Meta:
        model = PollOption
        fields = ["id", "label", "votes"]


class PollSerializer(serializers.ModelSerializer):
    category = serializers.CharField(source="category_id")
    options = PollOptionSerializer(many=True, read_only=True)

    class Meta:
        model = Poll
        fields = ["id", "question", "category", "is_active", "closes_at", "options"]


class PollCreateSerializer(serializers.Serializer):
    question = serializers.CharField(min_length=5, max_length=280)
    category = serializers.SlugRelatedField(slug_field="slug", queryset=Category.objects.all())
    closes_at = serializers.DateField(required=False)
    options = serializers.ListField(
        child=serializers.CharField(min_length=1, max_length=220),
        min_length=2,
        max_length=6,
    )

    def validate_question(self, value: str) -> str:
        return sanitize_plain_text(value)

    def validate_options(self, values: list[str]) -> list[str]:
        cleaned = [sanitize_plain_text(v) for v in values if sanitize_plain_text(v)]
        if len(cleaned) < 2:
            raise serializers.ValidationError("Un sondage nécessite au moins deux options valides.")
        return cleaned


class CommentSerializer(serializers.ModelSerializer):
    article_id = serializers.UUIDField(read_only=True)
    parent_id = serializers.UUIDField(read_only=True, allow_null=True)

    class Meta:
        model = Comment
        fields = [
            "id",
            "article_id",
            "author_name",
            "author_badge",
            "parent_id",
            "content",
            "status",
            "helpful_count",
            "not_helpful_count",
            "is_blocked_user",
            "created_at",
        ]


class CommentCreateSerializer(serializers.Serializer):
    article_id = serializers.UUIDField()
    parent_id = serializers.UUIDField(required=False, allow_null=True)
    content = serializers.CharField(min_length=4, max_length=2000)

    def validate_content(self, value: str) -> str:
        clean = sanitize_plain_text(value)
        if len(clean) < 4:
            raise serializers.ValidationError("Le commentaire est trop court.")
        return clean

    def validate_article_id(self, value):
        if not Article.objects.filter(pk=value, status=Article.Status.PUBLIE).exists():
            raise serializers.ValidationError("Article introuvable ou non publié.")
        return value


class EventItemSerializer(serializers.ModelSerializer):
    category = serializers.CharField(source="category_id")

    class Meta:
        model = EventItem
        fields = [
            "id",
            "title",
            "event_date",
            "time_label",
            "city",
            "venue",
            "category",
            "description",
            "is_free",
        ]


class NewsletterTopicSerializer(serializers.ModelSerializer):
    class Meta:
        model = NewsletterTopic
        fields = ["id", "name", "frequency", "description", "subscriber_count"]


class NewsletterSubscribeSerializer(serializers.Serializer):
    email = serializers.EmailField()
    topic_ids = serializers.ListField(
        child=serializers.CharField(max_length=40),
        required=False,
        default=list,
    )

    def validate_email(self, value: str) -> str:
        return value.strip().lower()


class NewsletterCampaignSerializer(serializers.ModelSerializer):
    class Meta:
        model = NewsletterCampaign
        fields = [
            "id",
            "subject",
            "segment",
            "template",
            "status",
            "sent_at",
            "recipients",
            "open_rate",
            "click_rate",
            "created_at",
        ]
        read_only_fields = ["id", "sent_at", "recipients", "open_rate", "click_rate", "created_at"]

    def validate_subject(self, value: str) -> str:
        return sanitize_plain_text(value)

    def validate_segment(self, value: str) -> str:
        return sanitize_plain_text(value)


class AnonymousTipCreateSerializer(serializers.ModelSerializer):
    website = serializers.CharField(required=False, allow_blank=True, default="", write_only=True)

    class Meta:
        model = AnonymousTip
        fields = ["id", "subject", "message", "submitted_date", "website"]
        read_only_fields = ["id", "submitted_date"]

    def validate_subject(self, value: str) -> str:
        clean = sanitize_plain_text(value)
        if len(clean) < 3:
            raise serializers.ValidationError("L'objet doit contenir au moins 3 caractères.")
        return clean

    def validate_message(self, value: str) -> str:
        clean = sanitize_plain_text(value)
        if len(clean) < 10:
            raise serializers.ValidationError("Le message doit contenir au moins 10 caractères.")
        return clean

    def create(self, validated_data):
        validated_data.pop("website", None)
        return super().create(validated_data)


class AnonymousTipAdminSerializer(serializers.ModelSerializer):
    class Meta:
        model = AnonymousTip
        fields = ["id", "subject", "message", "submitted_date", "reviewed"]


class ContactMessageCreateSerializer(serializers.Serializer):
    sender_name = serializers.CharField(min_length=2, max_length=150)
    sender_email = serializers.EmailField()
    subject = serializers.CharField(min_length=3, max_length=200)
    message = serializers.CharField(min_length=10, max_length=4000)
    website = serializers.CharField(required=False, allow_blank=True, default="", write_only=True)

    def validate_sender_name(self, value: str) -> str:
        clean = sanitize_plain_text(value)
        if len(clean) < 2:
            raise serializers.ValidationError("Votre nom doit contenir au moins 2 caractères.")
        return clean

    def validate_sender_email(self, value: str) -> str:
        return value.strip().lower()

    def validate_subject(self, value: str) -> str:
        clean = sanitize_plain_text(value)
        if len(clean) < 3:
            raise serializers.ValidationError("L'objet doit contenir au moins 3 caractères.")
        return clean

    def validate_message(self, value: str) -> str:
        clean = sanitize_plain_text(value)
        if len(clean) < 10:
            raise serializers.ValidationError("Le message doit contenir au moins 10 caractères.")
        return clean


class ContactMessageAdminSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContactMessage
        fields = ["id", "sender_name", "sender_email", "subject", "message", "reviewed", "created_at"]
        read_only_fields = ["id", "sender_name", "sender_email", "subject", "message", "created_at"]

"""Modèles éditoriaux : rubriques, mots-clés, auteurs, articles (blocs JSON, versionning), médias, dossiers, live blog et Une."""
import uuid

from django.conf import settings
from django.db import models
from django.utils.text import slugify


class Category(models.Model):
    slug = models.SlugField(primary_key=True, max_length=64)
    name = models.CharField(max_length=120)
    description = models.TextField()
    accent_color = models.CharField(max_length=16, default="#102A43")
    display_order = models.PositiveIntegerField(default=0)

    class Meta:
        verbose_name = "Rubrique"
        verbose_name_plural = "Rubriques"
        ordering = ["display_order", "name"]

    def __str__(self):
        return self.name


class Subtopic(models.Model):
    category = models.ForeignKey(Category, on_delete=models.CASCADE, related_name="subtopics")
    name = models.CharField(max_length=100)
    slug = models.SlugField(max_length=100)

    class Meta:
        unique_together = ("category", "slug")
        ordering = ["name"]

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.name)
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.category.name} · {self.name}"


class Tag(models.Model):
    name = models.CharField(max_length=80, unique=True)
    slug = models.SlugField(max_length=90, unique=True)

    class Meta:
        ordering = ["name"]

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.name)
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name


class AuthorProfile(models.Model):
    id = models.CharField(primary_key=True, max_length=40)
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="author_profile",
    )
    name = models.CharField(max_length=150)
    role_title = models.CharField(max_length=180)
    bio = models.TextField()
    initials = models.CharField(max_length=4)
    avatar_bg = models.CharField(max_length=16, default="#102A43")
    beat = models.ForeignKey(Category, on_delete=models.SET_NULL, null=True, related_name="journalists")
    email = models.EmailField()
    location = models.CharField(max_length=100, default="Paris")

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class MediaAsset(models.Model):
    class AssetType(models.TextChoices):
        IMAGE = "image", "Image"
        VIDEO = "video", "Vidéo"
        AUDIO = "audio", "Audio"
        DOCUMENT = "document", "Document"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    title = models.CharField(max_length=200)
    asset_type = models.CharField(max_length=16, choices=AssetType.choices, default=AssetType.IMAGE)
    file = models.FileField(upload_to="uploads/%Y/%m/", null=True, blank=True)
    external_url = models.CharField(max_length=500, blank=True, default="")
    mime_type = models.CharField(max_length=120, blank=True, default="")
    original_filename = models.CharField(max_length=255, blank=True, default="")
    file_size = models.PositiveIntegerField(default=0)
    caption = models.TextField(blank=True, default="")
    credit = models.CharField(max_length=160, blank=True, default="")
    dimensions = models.CharField(max_length=40, blank=True, default="")
    crop_focus = models.CharField(max_length=16, default="center")
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="media_assets"
    )
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-uploaded_at"]

    @property
    def resolved_url(self) -> str:
        if self.file:
            return self.file.url
        return self.external_url


class Dossier(models.Model):
    id = models.CharField(primary_key=True, max_length=40)
    slug = models.SlugField(unique=True, max_length=180)
    title = models.CharField(max_length=220)
    subtitle = models.CharField(max_length=260)
    description = models.TextField()
    cover_image = models.CharField(max_length=500)
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="dossiers")
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]

    def __str__(self):
        return self.title


class Article(models.Model):
    class Badge(models.TextChoices):
        EXCLUSIF = "Exclusif", "Exclusif"
        ENQUETE = "Enquête", "Enquête"
        ANALYSE = "Analyse", "Analyse"
        OPINION = "Opinion", "Opinion"
        FACT_CHECK = "Fact-check", "Fact-check"

    class Status(models.TextChoices):
        BROUILLON = "brouillon", "Brouillon"
        RELECTURE = "relecture", "En relecture"
        VALIDE = "valide", "Validé"
        PROGRAMME = "programme", "Programmé"
        PUBLIE = "publie", "Publié"
        ARCHIVE = "archive", "Archivé"

    class Verdict(models.TextChoices):
        VRAI = "Vrai", "Vrai"
        PLUTOT_VRAI = "Plutôt vrai", "Plutôt vrai"
        TROMPEUR = "Trompeur", "Trompeur"
        FAUX = "Faux", "Faux"
        INCOMPLET = "Incomplet", "Incomplet"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    slug = models.SlugField(unique=True, max_length=220, db_index=True)
    kicker = models.CharField(max_length=160)
    title = models.CharField(max_length=280)
    deck = models.TextField()
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="articles")
    subtopic = models.CharField(max_length=100, blank=True, default="")
    badge = models.CharField(max_length=24, choices=Badge.choices, null=True, blank=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.BROUILLON, db_index=True
    )
    author = models.ForeignKey(AuthorProfile, on_delete=models.PROTECT, related_name="articles")
    co_author = models.ForeignKey(
        AuthorProfile, on_delete=models.SET_NULL, null=True, blank=True, related_name="co_authored_articles"
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="created_articles"
    )
    assigned_reviewer = models.ForeignKey(
        AuthorProfile, on_delete=models.SET_NULL, null=True, blank=True, related_name="assigned_reviews"
    )
    published_at = models.DateTimeField(null=True, blank=True, db_index=True)
    scheduled_for = models.DateTimeField(null=True, blank=True, db_index=True)
    read_time_minutes = models.PositiveIntegerField(default=4)
    image = models.CharField(max_length=500, blank=True, default="")
    image_caption = models.TextField(blank=True, default="")
    image_credit = models.CharField(max_length=160, blank=True, default="")
    tags = models.ManyToManyField(Tag, blank=True, related_name="articles")
    is_premium = models.BooleanField(default=False, db_index=True)
    is_featured = models.BooleanField(default=False, db_index=True)
    is_sub_featured = models.BooleanField(default=False, db_index=True)
    is_urgent = models.BooleanField(default=False, db_index=True)
    is_dont_miss = models.BooleanField(default=False)
    views = models.PositiveIntegerField(default=0, db_index=True)
    avg_read_completion = models.PositiveIntegerField(default=75)
    dossier = models.ForeignKey(
        Dossier, on_delete=models.SET_NULL, null=True, blank=True, related_name="articles"
    )
    fact_check_verdict = models.CharField(
        max_length=24, choices=Verdict.choices, null=True, blank=True
    )
    fact_check_claim = models.TextField(blank=True, default="")
    seo_title = models.CharField(max_length=255, blank=True, default="")
    seo_description = models.TextField(blank=True, default="")
    seo_keyword = models.CharField(max_length=120, blank=True, default="")
    blocks = models.JSONField(default=list)
    version = models.PositiveIntegerField(default=1)  # Contrôle de concurrence optimiste / ETag
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-published_at", "-created_at"]
        indexes = [
            models.Index(fields=["status", "published_at"]),
            models.Index(fields=["category", "status", "published_at"]),
        ]

    def __str__(self):
        return self.title


class ArticleRevision(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    article = models.ForeignKey(Article, on_delete=models.CASCADE, related_name="revisions")
    version_number = models.PositiveIntegerField(default=1)
    saved_at = models.DateTimeField(auto_now_add=True)
    author_name = models.CharField(max_length=150)
    note = models.CharField(max_length=240)
    title = models.CharField(max_length=280)
    deck = models.TextField(blank=True, default="")
    blocks = models.JSONField(default=list)

    class Meta:
        ordering = ["-saved_at"]


class InternalNote(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    article = models.ForeignKey(Article, on_delete=models.CASCADE, related_name="internal_notes")
    author_name = models.CharField(max_length=150)
    role_label = models.CharField(max_length=100)
    text = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class FrontPageConfig(models.Model):
    id = models.PositiveSmallIntegerField(primary_key=True, default=1)
    featured_article = models.ForeignKey(
        Article, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    sub_featured_articles = models.ManyToManyField(Article, blank=True, related_name="+")
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    updated_at = models.DateTimeField(auto_now=True)


class LiveBlog(models.Model):
    id = models.CharField(primary_key=True, max_length=40)
    slug = models.SlugField(unique=True, max_length=200)
    title = models.CharField(max_length=260)
    summary = models.TextField()
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="live_blogs")
    is_active = models.BooleanField(default=True)
    started_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-started_at"]


class LiveBlogUpdate(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    live_blog = models.ForeignKey(LiveBlog, on_delete=models.CASCADE, related_name="updates")
    timestamp = models.DateTimeField(auto_now_add=True)
    title = models.CharField(max_length=220)
    content = models.TextField()
    author_name = models.CharField(max_length=150)
    is_key_event = models.BooleanField(default=False)

    class Meta:
        ordering = ["-timestamp"]

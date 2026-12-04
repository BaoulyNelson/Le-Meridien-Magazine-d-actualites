"""Modèles communauté et multimédia : vidéos, podcasts, galeries, sondages, commentaires, agenda, newsletters et tuyaux anonymes."""
import secrets
import uuid

from django.conf import settings
from django.db import models

from apps.editorial.models import Article, Category


class VideoItem(models.Model):
    id = models.CharField(primary_key=True, max_length=40)
    title = models.CharField(max_length=240)
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="videos")
    duration = models.CharField(max_length=16)
    published_at = models.DateTimeField()
    thumbnail = models.CharField(max_length=500)
    video_url = models.CharField(max_length=500, blank=True, default="")
    summary = models.TextField()
    author_name = models.CharField(max_length=150)
    views = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["-published_at"]


class PodcastItem(models.Model):
    id = models.CharField(primary_key=True, max_length=40)
    title = models.CharField(max_length=240)
    series = models.CharField(max_length=160)
    episode_number = models.PositiveIntegerField()
    duration_seconds = models.PositiveIntegerField()
    duration_label = models.CharField(max_length=32)
    published_at = models.DateTimeField()
    cover_image = models.CharField(max_length=500)
    audio_url = models.CharField(max_length=500, blank=True, default="")
    host_name = models.CharField(max_length=160)
    summary = models.TextField()

    class Meta:
        ordering = ["-published_at"]


class PhotoGallery(models.Model):
    id = models.CharField(primary_key=True, max_length=40)
    title = models.CharField(max_length=240)
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="galleries")
    photographer = models.CharField(max_length=150)
    published_at = models.DateTimeField()
    description = models.TextField()

    class Meta:
        ordering = ["-published_at"]


class GalleryPhoto(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    gallery = models.ForeignKey(PhotoGallery, on_delete=models.CASCADE, related_name="photos")
    src = models.CharField(max_length=500)
    caption = models.TextField()
    credit = models.CharField(max_length=160)
    location = models.CharField(max_length=120)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order"]


class Poll(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    question = models.CharField(max_length=280)
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="polls")
    is_active = models.BooleanField(default=True, db_index=True)
    closes_at = models.DateField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["article", "status", "created_at"], name="comm_art_stat_created_idx"),
        ]


class PollOption(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    poll = models.ForeignKey(Poll, on_delete=models.CASCADE, related_name="options")
    label = models.CharField(max_length=220)
    votes_count = models.PositiveIntegerField(default=0)


class PollVote(models.Model):
    poll = models.ForeignKey(Poll, on_delete=models.CASCADE, related_name="votes")
    option = models.ForeignKey(PollOption, on_delete=models.CASCADE, related_name="ballots")
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, null=True, blank=True
    )
    fingerprint_hash = models.CharField(max_length=64, blank=True, default="", db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["poll", "user"],
                condition=models.Q(user__isnull=False),
                name="unique_poll_vote_per_user",
            ),
            models.UniqueConstraint(
                fields=["poll", "fingerprint_hash"],
                condition=~models.Q(fingerprint_hash=""),
                name="unique_poll_vote_per_fingerprint",
            ),
        ]


class Comment(models.Model):
    class Status(models.TextChoices):
        APPROUVE = "approuve", "Approuvé"
        EN_ATTENTE = "en_attente", "En attente"
        REJETE = "rejete", "Rejeté"
        SIGNALE = "signale", "Signalé"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    article = models.ForeignKey(Article, on_delete=models.CASCADE, related_name="comments")
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="comments"
    )
    author_name = models.CharField(max_length=150)
    author_badge = models.CharField(max_length=40, blank=True, default="")
    parent = models.ForeignKey(
        "self", on_delete=models.CASCADE, null=True, blank=True, related_name="replies"
    )
    content = models.TextField()
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.EN_ATTENTE, db_index=True
    )
    helpful_count = models.PositiveIntegerField(default=0)
    not_helpful_count = models.PositiveIntegerField(default=0)
    is_blocked_user = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class CommentVote(models.Model):
    comment = models.ForeignKey(Comment, on_delete=models.CASCADE, related_name="votes")
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, null=True, blank=True
    )
    fingerprint_hash = models.CharField(max_length=64, blank=True, default="")
    direction = models.CharField(max_length=8, choices=[("up", "Utile"), ("down", "Pas utile")])

    class Meta:
        unique_together = ("comment", "user", "fingerprint_hash")


class EventItem(models.Model):
    id = models.CharField(primary_key=True, max_length=40)
    title = models.CharField(max_length=240)
    event_date = models.DateField(db_index=True)
    time_label = models.CharField(max_length=32)
    city = models.CharField(max_length=100)
    venue = models.CharField(max_length=180)
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="events")
    description = models.TextField()
    is_free = models.BooleanField(default=True)

    class Meta:
        ordering = ["event_date"]


class NewsletterTopic(models.Model):
    id = models.CharField(primary_key=True, max_length=40)
    name = models.CharField(max_length=160)
    frequency = models.CharField(max_length=120)
    description = models.TextField()
    subscriber_count = models.PositiveIntegerField(default=0)

    def __str__(self):
        return self.name


class NewsletterSubscriber(models.Model):
    email = models.EmailField(unique=True)
    topics = models.ManyToManyField(NewsletterTopic, blank=True, related_name="subscribers")
    is_confirmed = models.BooleanField(default=False)
    confirm_token = models.CharField(max_length=96, unique=True, default=secrets.token_urlsafe)
    unsubscribe_token = models.CharField(max_length=96, unique=True, default=secrets.token_urlsafe)
    created_at = models.DateTimeField(auto_now_add=True)
    confirmed_at = models.DateTimeField(null=True, blank=True)


class NewsletterCampaign(models.Model):
    class Status(models.TextChoices):
        BROUILLON = "brouillon", "Brouillon"
        PROGRAMMEE = "programmee", "Programmée"
        ENVOYEE = "envoyee", "Envoyée"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    subject = models.CharField(max_length=240)
    segment = models.CharField(max_length=160)
    template = models.CharField(max_length=40, default="matinale")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.BROUILLON)
    sent_at = models.DateTimeField(null=True, blank=True)
    recipients = models.PositiveIntegerField(default=0)
    open_rate = models.FloatField(default=0.0)
    click_rate = models.FloatField(default=0.0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class AnonymousTip(models.Model):
    """Tuyau anonyme : aucune adresse IP, User-Agent ou identifiant utilisateur n'est conservé."""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    subject = models.CharField(max_length=200)
    message = models.TextField()
    submitted_date = models.DateField(auto_now_add=True)  # Granularité jour uniquement pour anonymat
    reviewed = models.BooleanField(default=False)

    class Meta:
        ordering = ["-submitted_date"]


class ContactMessage(models.Model):
    """Message lecteur non anonyme envoyé via la page Contact (distinct des tuyaux anonymes)."""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    sender_name = models.CharField(max_length=150)
    sender_email = models.EmailField()
    subject = models.CharField(max_length=200)
    message = models.TextField()
    reviewed = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

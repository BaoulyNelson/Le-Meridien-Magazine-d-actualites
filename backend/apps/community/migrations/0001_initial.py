"""Migration initiale : vidéos, podcasts, galeries, sondages, commentaires, agenda, newsletters et tuyaux."""
import secrets
import uuid

from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    initial = True

    dependencies = [
        ("editorial", "0001_initial"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="AnonymousTip",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("subject", models.CharField(max_length=200)),
                ("message", models.TextField()),
                ("submitted_date", models.DateField(auto_now_add=True)),
                ("reviewed", models.BooleanField(default=False)),
            ],
            options={"ordering": ["-submitted_date"]},
        ),
        migrations.CreateModel(
            name="NewsletterCampaign",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("subject", models.CharField(max_length=240)),
                ("segment", models.CharField(max_length=160)),
                ("template", models.CharField(default="matinale", max_length=40)),
                (
                    "status",
                    models.CharField(
                        choices=[("brouillon", "Brouillon"), ("programmee", "Programmée"), ("envoyee", "Envoyée")],
                        default="brouillon",
                        max_length=20,
                    ),
                ),
                ("sent_at", models.DateTimeField(blank=True, null=True)),
                ("recipients", models.PositiveIntegerField(default=0)),
                ("open_rate", models.FloatField(default=0.0)),
                ("click_rate", models.FloatField(default=0.0)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
            ],
            options={"ordering": ["-created_at"]},
        ),
        migrations.CreateModel(
            name="NewsletterTopic",
            fields=[
                ("id", models.CharField(max_length=40, primary_key=True, serialize=False)),
                ("name", models.CharField(max_length=160)),
                ("frequency", models.CharField(max_length=120)),
                ("description", models.TextField()),
                ("subscriber_count", models.PositiveIntegerField(default=0)),
            ],
        ),
        migrations.CreateModel(
            name="PodcastItem",
            fields=[
                ("id", models.CharField(max_length=40, primary_key=True, serialize=False)),
                ("title", models.CharField(max_length=240)),
                ("series", models.CharField(max_length=160)),
                ("episode_number", models.PositiveIntegerField()),
                ("duration_seconds", models.PositiveIntegerField()),
                ("duration_label", models.CharField(max_length=32)),
                ("published_at", models.DateTimeField()),
                ("cover_image", models.CharField(max_length=500)),
                ("host_name", models.CharField(max_length=160)),
                ("summary", models.TextField()),
            ],
            options={"ordering": ["-published_at"]},
        ),
        migrations.CreateModel(
            name="Comment",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("author_name", models.CharField(max_length=150)),
                ("author_badge", models.CharField(blank=True, default="", max_length=40)),
                ("content", models.TextField()),
                (
                    "status",
                    models.CharField(
                        choices=[
                            ("approuve", "Approuvé"),
                            ("en_attente", "En attente"),
                            ("rejete", "Rejeté"),
                            ("signale", "Signalé"),
                        ],
                        db_index=True,
                        default="en_attente",
                        max_length=20,
                    ),
                ),
                ("helpful_count", models.PositiveIntegerField(default=0)),
                ("not_helpful_count", models.PositiveIntegerField(default=0)),
                ("is_blocked_user", models.BooleanField(default=False)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                (
                    "article",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="comments",
                        to="editorial.article",
                    ),
                ),
                (
                    "author",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="comments",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
                (
                    "parent",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="replies",
                        to="community.comment",
                    ),
                ),
            ],
            options={"ordering": ["-created_at"]},
        ),
        migrations.CreateModel(
            name="CommentVote",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("fingerprint_hash", models.CharField(blank=True, default="", max_length=64)),
                ("direction", models.CharField(choices=[("up", "Utile"), ("down", "Pas utile")], max_length=8)),
                (
                    "comment",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="votes",
                        to="community.comment",
                    ),
                ),
                (
                    "user",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.CASCADE,
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={"unique_together": {("comment", "user", "fingerprint_hash")}},
        ),
        migrations.CreateModel(
            name="EventItem",
            fields=[
                ("id", models.CharField(max_length=40, primary_key=True, serialize=False)),
                ("title", models.CharField(max_length=240)),
                ("event_date", models.DateField(db_index=True)),
                ("time_label", models.CharField(max_length=32)),
                ("city", models.CharField(max_length=100)),
                ("venue", models.CharField(max_length=180)),
                ("description", models.TextField()),
                ("is_free", models.BooleanField(default=True)),
                (
                    "category",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="events",
                        to="editorial.category",
                    ),
                ),
            ],
            options={"ordering": ["event_date"]},
        ),
        migrations.CreateModel(
            name="NewsletterSubscriber",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("email", models.EmailField(max_length=254, unique=True)),
                ("is_confirmed", models.BooleanField(default=False)),
                ("confirm_token", models.CharField(default=secrets.token_urlsafe, max_length=96, unique=True)),
                ("unsubscribe_token", models.CharField(default=secrets.token_urlsafe, max_length=96, unique=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("confirmed_at", models.DateTimeField(blank=True, null=True)),
                ("topics", models.ManyToManyField(blank=True, related_name="subscribers", to="community.newslettertopic")),
            ],
        ),
        migrations.CreateModel(
            name="PhotoGallery",
            fields=[
                ("id", models.CharField(max_length=40, primary_key=True, serialize=False)),
                ("title", models.CharField(max_length=240)),
                ("photographer", models.CharField(max_length=150)),
                ("published_at", models.DateTimeField()),
                ("description", models.TextField()),
                (
                    "category",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="galleries",
                        to="editorial.category",
                    ),
                ),
            ],
            options={"ordering": ["-published_at"]},
        ),
        migrations.CreateModel(
            name="GalleryPhoto",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("src", models.CharField(max_length=500)),
                ("caption", models.TextField()),
                ("credit", models.CharField(max_length=160)),
                ("location", models.CharField(max_length=120)),
                ("order", models.PositiveIntegerField(default=0)),
                (
                    "gallery",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="photos",
                        to="community.photogallery",
                    ),
                ),
            ],
            options={"ordering": ["order"]},
        ),
        migrations.CreateModel(
            name="Poll",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("question", models.CharField(max_length=280)),
                ("is_active", models.BooleanField(db_index=True, default=True)),
                ("closes_at", models.DateField()),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                (
                    "category",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="polls",
                        to="editorial.category",
                    ),
                ),
            ],
            options={"ordering": ["-created_at"]},
        ),
        migrations.CreateModel(
            name="PollOption",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("label", models.CharField(max_length=220)),
                ("votes_count", models.PositiveIntegerField(default=0)),
                (
                    "poll",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="options",
                        to="community.poll",
                    ),
                ),
            ],
        ),
        migrations.CreateModel(
            name="PollVote",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("fingerprint_hash", models.CharField(blank=True, db_index=True, default="", max_length=64)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                (
                    "option",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="ballots",
                        to="community.polloption",
                    ),
                ),
                (
                    "poll",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="votes",
                        to="community.poll",
                    ),
                ),
                (
                    "user",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.CASCADE,
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
        ),
        migrations.AddConstraint(
            model_name="pollvote",
            constraint=models.UniqueConstraint(
                condition=models.Q(("user__isnull", False)),
                fields=("poll", "user"),
                name="unique_poll_vote_per_user",
            ),
        ),
        migrations.AddConstraint(
            model_name="pollvote",
            constraint=models.UniqueConstraint(
                condition=models.Q(("fingerprint_hash", ""), _negated=True),
                fields=("poll", "fingerprint_hash"),
                name="unique_poll_vote_per_fingerprint",
            ),
        ),
        migrations.CreateModel(
            name="VideoItem",
            fields=[
                ("id", models.CharField(max_length=40, primary_key=True, serialize=False)),
                ("title", models.CharField(max_length=240)),
                ("duration", models.CharField(max_length=16)),
                ("published_at", models.DateTimeField()),
                ("thumbnail", models.CharField(max_length=500)),
                ("summary", models.TextField()),
                ("author_name", models.CharField(max_length=150)),
                ("views", models.PositiveIntegerField(default=0)),
                (
                    "category",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="videos",
                        to="editorial.category",
                    ),
                ),
            ],
            options={"ordering": ["-published_at"]},
        ),
    ]

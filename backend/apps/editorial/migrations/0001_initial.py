"""Migration initiale : rubriques, mots-clés, auteurs, médias, dossiers, articles et direct."""
import uuid

from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    initial = True

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="Category",
            fields=[
                ("slug", models.SlugField(max_length=64, primary_key=True, serialize=False)),
                ("name", models.CharField(max_length=120)),
                ("description", models.TextField()),
                ("accent_color", models.CharField(default="#102A43", max_length=16)),
                ("display_order", models.PositiveIntegerField(default=0)),
            ],
            options={
                "verbose_name": "Rubrique",
                "verbose_name_plural": "Rubriques",
                "ordering": ["display_order", "name"],
            },
        ),
        migrations.CreateModel(
            name="Tag",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("name", models.CharField(max_length=80, unique=True)),
                ("slug", models.SlugField(max_length=90, unique=True)),
            ],
            options={"ordering": ["name"]},
        ),
        migrations.CreateModel(
            name="AuthorProfile",
            fields=[
                ("id", models.CharField(max_length=40, primary_key=True, serialize=False)),
                ("name", models.CharField(max_length=150)),
                ("role_title", models.CharField(max_length=180)),
                ("bio", models.TextField()),
                ("initials", models.CharField(max_length=4)),
                ("avatar_bg", models.CharField(default="#102A43", max_length=16)),
                ("email", models.EmailField(max_length=254)),
                ("location", models.CharField(default="Paris", max_length=100)),
                (
                    "beat",
                    models.ForeignKey(
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="journalists",
                        to="editorial.category",
                    ),
                ),
                (
                    "user",
                    models.OneToOneField(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="author_profile",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={"ordering": ["name"]},
        ),
        migrations.CreateModel(
            name="Dossier",
            fields=[
                ("id", models.CharField(max_length=40, primary_key=True, serialize=False)),
                ("slug", models.SlugField(max_length=180, unique=True)),
                ("title", models.CharField(max_length=220)),
                ("subtitle", models.CharField(max_length=260)),
                ("description", models.TextField()),
                ("cover_image", models.CharField(max_length=500)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                (
                    "category",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="dossiers",
                        to="editorial.category",
                    ),
                ),
            ],
            options={"ordering": ["-updated_at"]},
        ),
        migrations.CreateModel(
            name="MediaAsset",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("title", models.CharField(max_length=200)),
                (
                    "asset_type",
                    models.CharField(
                        choices=[("image", "Image"), ("video", "Vidéo"), ("audio", "Audio"), ("document", "Document")],
                        default="image",
                        max_length=16,
                    ),
                ),
                ("file", models.FileField(blank=True, null=True, upload_to="uploads/%Y/%m/")),
                ("external_url", models.CharField(blank=True, default="", max_length=500)),
                ("mime_type", models.CharField(blank=True, default="", max_length=100)),
                ("caption", models.TextField(blank=True, default="")),
                ("credit", models.CharField(blank=True, default="", max_length=160)),
                ("dimensions", models.CharField(blank=True, default="", max_length=40)),
                ("crop_focus", models.CharField(default="center", max_length=16)),
                ("uploaded_at", models.DateTimeField(auto_now_add=True)),
                (
                    "uploaded_by",
                    models.ForeignKey(
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="media_assets",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={"ordering": ["-uploaded_at"]},
        ),
        migrations.CreateModel(
            name="Article",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("slug", models.SlugField(db_index=True, max_length=220, unique=True)),
                ("kicker", models.CharField(max_length=160)),
                ("title", models.CharField(max_length=280)),
                ("deck", models.TextField()),
                ("subtopic", models.CharField(blank=True, default="", max_length=100)),
                (
                    "badge",
                    models.CharField(
                        blank=True,
                        choices=[
                            ("Exclusif", "Exclusif"),
                            ("Enquête", "Enquête"),
                            ("Analyse", "Analyse"),
                            ("Opinion", "Opinion"),
                            ("Fact-check", "Fact-check"),
                        ],
                        max_length=24,
                        null=True,
                    ),
                ),
                (
                    "status",
                    models.CharField(
                        choices=[
                            ("brouillon", "Brouillon"),
                            ("relecture", "En relecture"),
                            ("valide", "Validé"),
                            ("programme", "Programmé"),
                            ("publie", "Publié"),
                            ("archive", "Archivé"),
                        ],
                        db_index=True,
                        default="brouillon",
                        max_length=20,
                    ),
                ),
                ("published_at", models.DateTimeField(blank=True, db_index=True, null=True)),
                ("scheduled_for", models.DateTimeField(blank=True, db_index=True, null=True)),
                ("read_time_minutes", models.PositiveIntegerField(default=4)),
                ("image", models.CharField(blank=True, default="", max_length=500)),
                ("image_caption", models.TextField(blank=True, default="")),
                ("image_credit", models.CharField(blank=True, default="", max_length=160)),
                ("is_premium", models.BooleanField(db_index=True, default=False)),
                ("is_featured", models.BooleanField(db_index=True, default=False)),
                ("is_sub_featured", models.BooleanField(db_index=True, default=False)),
                ("is_urgent", models.BooleanField(db_index=True, default=False)),
                ("is_dont_miss", models.BooleanField(default=False)),
                ("views", models.PositiveIntegerField(db_index=True, default=0)),
                ("avg_read_completion", models.PositiveIntegerField(default=75)),
                (
                    "fact_check_verdict",
                    models.CharField(
                        blank=True,
                        choices=[
                            ("Vrai", "Vrai"),
                            ("Plutôt vrai", "Plutôt vrai"),
                            ("Trompeur", "Trompeur"),
                            ("Faux", "Faux"),
                            ("Incomplet", "Incomplet"),
                        ],
                        max_length=24,
                        null=True,
                    ),
                ),
                ("fact_check_claim", models.TextField(blank=True, default="")),
                ("seo_title", models.CharField(blank=True, default="", max_length=255)),
                ("seo_description", models.TextField(blank=True, default="")),
                ("seo_keyword", models.CharField(blank=True, default="", max_length=120)),
                ("blocks", models.JSONField(default=list)),
                ("version", models.PositiveIntegerField(default=1)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                (
                    "assigned_reviewer",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="assigned_reviews",
                        to="editorial.authorprofile",
                    ),
                ),
                (
                    "author",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="articles",
                        to="editorial.authorprofile",
                    ),
                ),
                (
                    "category",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="articles",
                        to="editorial.category",
                    ),
                ),
                (
                    "co_author",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="co_authored_articles",
                        to="editorial.authorprofile",
                    ),
                ),
                (
                    "created_by",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="created_articles",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
                (
                    "dossier",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="articles",
                        to="editorial.dossier",
                    ),
                ),
                ("tags", models.ManyToManyField(blank=True, related_name="articles", to="editorial.tag")),
            ],
            options={
                "ordering": ["-published_at", "-created_at"],
                "indexes": [
                    models.Index(fields=["status", "published_at"], name="editorial_a_status_pub_idx"),
                    models.Index(fields=["category", "status", "published_at"], name="editorial_a_cat_stat_idx"),
                ],
            },
        ),
        migrations.CreateModel(
            name="ArticleRevision",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("version_number", models.PositiveIntegerField(default=1)),
                ("saved_at", models.DateTimeField(auto_now_add=True)),
                ("author_name", models.CharField(max_length=150)),
                ("note", models.CharField(max_length=240)),
                ("title", models.CharField(max_length=280)),
                ("deck", models.TextField(blank=True, default="")),
                ("blocks", models.JSONField(default=list)),
                (
                    "article",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="revisions",
                        to="editorial.article",
                    ),
                ),
            ],
            options={"ordering": ["-saved_at"]},
        ),
        migrations.CreateModel(
            name="InternalNote",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("author_name", models.CharField(max_length=150)),
                ("role_label", models.CharField(max_length=100)),
                ("text", models.TextField()),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                (
                    "article",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="internal_notes",
                        to="editorial.article",
                    ),
                ),
            ],
            options={"ordering": ["-created_at"]},
        ),
        migrations.CreateModel(
            name="FrontPageConfig",
            fields=[
                ("id", models.PositiveSmallIntegerField(default=1, primary_key=True, serialize=False)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                (
                    "featured_article",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="+",
                        to="editorial.article",
                    ),
                ),
                ("sub_featured_articles", models.ManyToManyField(blank=True, related_name="+", to="editorial.article")),
                (
                    "updated_by",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
        ),
        migrations.CreateModel(
            name="LiveBlog",
            fields=[
                ("id", models.CharField(max_length=40, primary_key=True, serialize=False)),
                ("slug", models.SlugField(max_length=200, unique=True)),
                ("title", models.CharField(max_length=260)),
                ("summary", models.TextField()),
                ("is_active", models.BooleanField(default=True)),
                ("started_at", models.DateTimeField(auto_now_add=True)),
                (
                    "category",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="live_blogs",
                        to="editorial.category",
                    ),
                ),
            ],
            options={"ordering": ["-started_at"]},
        ),
        migrations.CreateModel(
            name="LiveBlogUpdate",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("timestamp", models.DateTimeField(auto_now_add=True)),
                ("title", models.CharField(max_length=220)),
                ("content", models.TextField()),
                ("author_name", models.CharField(max_length=150)),
                ("is_key_event", models.BooleanField(default=False)),
                (
                    "live_blog",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="updates",
                        to="editorial.liveblog",
                    ),
                ),
            ],
            options={"ordering": ["-timestamp"]},
        ),
        migrations.CreateModel(
            name="Subtopic",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("name", models.CharField(max_length=100)),
                ("slug", models.SlugField(max_length=100)),
                (
                    "category",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="subtopics",
                        to="editorial.category",
                    ),
                ),
            ],
            options={
                "ordering": ["name"],
                "unique_together": {("category", "slug")},
            },
        ),
    ]

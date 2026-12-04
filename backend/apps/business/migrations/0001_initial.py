"""Migration initiale : abonnements, publicités, tâches, journal d'activité, analytics et paramètres."""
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
            name="Advertiser",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("name", models.CharField(max_length=160, unique=True)),
                ("contact_email", models.EmailField(blank=True, default="", max_length=254)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
            ],
        ),
        migrations.CreateModel(
            name="DailyAnalyticsSnapshot",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("date", models.DateField(unique=True)),
                ("visitors", models.PositiveIntegerField(default=0)),
                ("page_views", models.PositiveIntegerField(default=0)),
                ("avg_read_seconds", models.PositiveIntegerField(default=278)),
            ],
            options={"ordering": ["-date"]},
        ),
        migrations.CreateModel(
            name="SiteSettings",
            fields=[
                ("id", models.PositiveSmallIntegerField(default=1, primary_key=True, serialize=False)),
                ("magazine_name", models.CharField(default="Le Méridien", max_length=120)),
                ("slogan", models.CharField(default="L’information vérifiée, le recul en plus.", max_length=240)),
                ("region_coverage", models.CharField(default="France, Europe, Afrique francophone, Caraïbes & Monde", max_length=240)),
                ("primary_color", models.CharField(default="#102A43", max_length=16)),
                ("accent_color", models.CharField(default="#B91C1C", max_length=16)),
                ("default_language", models.CharField(default="fr-FR", max_length=16)),
                ("seo_global_title", models.CharField(default="Le Méridien — Magazine d’actualités indépendant", max_length=200)),
                ("seo_global_description", models.TextField(default="Enquêtes, analyses politiques, économie, culture, sciences et planète en français.")),
                ("cookies_policy_version", models.CharField(default="2026.11", max_length=24)),
                ("social_links", models.JSONField(default=dict)),
                ("weather_display", models.CharField(default="Paris 14 °C · Couvert", max_length=80)),
                ("exchange_display", models.CharField(default="1 EUR = 1,08 USD", max_length=80)),
            ],
        ),
        migrations.CreateModel(
            name="SubscriptionPlan",
            fields=[
                ("id", models.CharField(max_length=40, primary_key=True, serialize=False)),
                ("name", models.CharField(max_length=120)),
                ("tagline", models.CharField(max_length=240)),
                ("monthly_price", models.DecimalField(decimal_places=2, max_digits=6)),
                ("annual_price", models.DecimalField(decimal_places=2, max_digits=6)),
                ("features", models.JSONField(default=list)),
                ("highlighted", models.BooleanField(default=False)),
            ],
            options={"ordering": ["monthly_price"]},
        ),
        migrations.CreateModel(
            name="ActivityLog",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("actor_name", models.CharField(max_length=150)),
                ("actor_role", models.CharField(max_length=32)),
                ("action", models.CharField(max_length=180)),
                ("target", models.CharField(max_length=280)),
                ("timestamp", models.DateTimeField(auto_now_add=True, db_index=True)),
                (
                    "actor",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={"ordering": ["-timestamp"]},
        ),
        migrations.CreateModel(
            name="AdCampaign",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("title", models.CharField(max_length=220)),
                (
                    "placement",
                    models.CharField(
                        choices=[
                            ("banniere_haut", "Bannière haut de page"),
                            ("rectangle_sidebar", "Rectangle colonne latérale"),
                            ("native_accueil", "Format natif accueil"),
                        ],
                        max_length=32,
                    ),
                ),
                ("cta_label", models.CharField(max_length=80)),
                ("tagline", models.CharField(max_length=240)),
                ("start_date", models.DateField()),
                ("end_date", models.DateField()),
                ("impressions", models.PositiveIntegerField(default=0)),
                ("clicks", models.PositiveIntegerField(default=0)),
                ("budget_eur", models.PositiveIntegerField(default=0)),
                ("active", models.BooleanField(db_index=True, default=True)),
                (
                    "advertiser",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="campaigns",
                        to="business.advertiser",
                    ),
                ),
            ],
            options={"ordering": ["-start_date"]},
        ),
        migrations.CreateModel(
            name="EditorialTask",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("title", models.CharField(max_length=240)),
                ("due_date_label", models.CharField(max_length=80)),
                (
                    "priority",
                    models.CharField(
                        choices=[("haute", "Haute"), ("normale", "Normale"), ("basse", "Basse")],
                        default="normale",
                        max_length=16,
                    ),
                ),
                ("done", models.BooleanField(default=False)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                (
                    "assignee",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="tasks",
                        to="editorial.authorprofile",
                    ),
                ),
            ],
            options={"ordering": ["done", "-created_at"]},
        ),
        migrations.CreateModel(
            name="Subscription",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                (
                    "billing_cycle",
                    models.CharField(
                        choices=[("monthly", "Mensuelle"), ("annual", "Annuelle")],
                        default="monthly",
                        max_length=16,
                    ),
                ),
                ("is_active", models.BooleanField(db_index=True, default=True)),
                ("started_at", models.DateTimeField(auto_now_add=True)),
                ("expires_at", models.DateTimeField(blank=True, null=True)),
                (
                    "plan",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="subscriptions",
                        to="business.subscriptionplan",
                    ),
                ),
                (
                    "user",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="subscriptions",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={"ordering": ["-started_at"]},
        ),
    ]

"""Modèles économiques, abonnements, publicités, tâches rédactionnelles, journal d'audit et paramètres."""
import uuid

from django.conf import settings
from django.db import models

from apps.editorial.models import AuthorProfile


class SubscriptionPlan(models.Model):
    id = models.CharField(primary_key=True, max_length=40)
    name = models.CharField(max_length=120)
    tagline = models.CharField(max_length=240)
    monthly_price = models.DecimalField(max_digits=10, decimal_places=2)
    annual_price = models.DecimalField(max_digits=10, decimal_places=2)
    features = models.JSONField(default=list)
    highlighted = models.BooleanField(default=False)

    class Meta:
        ordering = ["monthly_price"]


class Subscription(models.Model):
    class BillingCycle(models.TextChoices):
        MONTHLY = "monthly", "Mensuelle"
        ANNUAL = "annual", "Annuelle"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="subscriptions"
    )
    plan = models.ForeignKey(SubscriptionPlan, on_delete=models.PROTECT, related_name="subscriptions")
    billing_cycle = models.CharField(
        max_length=16, choices=BillingCycle.choices, default=BillingCycle.MONTHLY
    )
    is_active = models.BooleanField(default=True, db_index=True)
    started_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-started_at"]


class Advertiser(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=160, unique=True)
    contact_email = models.EmailField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)


class AdCampaign(models.Model):
    class Placement(models.TextChoices):
        BANNIERE_HAUT = "banniere_haut", "Bannière haut de page"
        RECTANGLE_SIDEBAR = "rectangle_sidebar", "Rectangle colonne latérale"
        NATIVE_ACCUEIL = "native_accueil", "Format natif accueil"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    advertiser = models.ForeignKey(Advertiser, on_delete=models.CASCADE, related_name="campaigns")
    title = models.CharField(max_length=220)
    placement = models.CharField(max_length=32, choices=Placement.choices)
    cta_label = models.CharField(max_length=80)
    tagline = models.CharField(max_length=240)
    start_date = models.DateField()
    end_date = models.DateField()
    impressions = models.PositiveIntegerField(default=0)
    clicks = models.PositiveIntegerField(default=0)
    budget_eur = models.PositiveIntegerField(default=0)
    active = models.BooleanField(default=True, db_index=True)

    class Meta:
        ordering = ["-start_date"]


class EditorialTask(models.Model):
    class Priority(models.TextChoices):
        HAUTE = "haute", "Haute"
        NORMALE = "normale", "Normale"
        BASSE = "basse", "Basse"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    title = models.CharField(max_length=240)
    assignee = models.ForeignKey(
        AuthorProfile, on_delete=models.SET_NULL, null=True, blank=True, related_name="tasks"
    )
    due_date_label = models.CharField(max_length=80)
    priority = models.CharField(max_length=16, choices=Priority.choices, default=Priority.NORMALE)
    done = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["done", "-created_at"]


class ActivityLog(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    actor_name = models.CharField(max_length=150)
    actor_role = models.CharField(max_length=32)
    action = models.CharField(max_length=180)
    target = models.CharField(max_length=280)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.CharField(max_length=300, blank=True, default="")
    timestamp = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-timestamp"]


class SiteSettings(models.Model):
    id = models.PositiveSmallIntegerField(primary_key=True, default=1)
    magazine_name = models.CharField(max_length=120, default="Le Méridien")
    slogan = models.CharField(max_length=240, default="L’information vérifiée, le recul en plus.")
    edition_label = models.CharField(max_length=120, default="Édition numérique internationale")
    region_coverage = models.CharField(
        max_length=240, blank=True, default="Couverture internationale et régionale"
    )
    logo_url = models.CharField(max_length=500, blank=True, default="")
    favicon_url = models.CharField(max_length=500, blank=True, default="")
    primary_color = models.CharField(max_length=16, default="#102A43")
    accent_color = models.CharField(max_length=16, default="#B91C1C")
    default_language = models.CharField(max_length=16, default="fr")
    supported_languages = models.JSONField(default=list)
    contact_email = models.EmailField(blank=True, default="")
    legal_publisher = models.CharField(max_length=200, blank=True, default="")
    legal_address = models.CharField(max_length=280, blank=True, default="")
    demo_disclaimer = models.CharField(max_length=280, blank=True, default="")
    seo_global_title = models.CharField(
        max_length=200, default="Magazine d’actualités indépendant"
    )
    seo_global_description = models.TextField(
        default="Enquêtes, analyses politiques, économie, culture, sciences et planète."
    )
    cookies_policy_version = models.CharField(max_length=24, default="2026.11")
    social_links = models.JSONField(default=dict)
    show_utility_ticker = models.BooleanField(default=False)
    weather_display = models.CharField(max_length=80, blank=True, default="")
    exchange_display = models.CharField(max_length=80, blank=True, default="")


class DailyAnalyticsSnapshot(models.Model):
    date = models.DateField(unique=True)
    visitors = models.PositiveIntegerField(default=0)
    page_views = models.PositiveIntegerField(default=0)
    avg_read_seconds = models.PositiveIntegerField(default=278)

    class Meta:
        ordering = ["-date"]


class AdInquiry(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    company = models.CharField(max_length=160)
    email = models.EmailField()
    message = models.TextField(blank=True, default="")
    reviewed = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class JobOpening(models.Model):
    id = models.CharField(primary_key=True, max_length=60)
    title = models.CharField(max_length=200)
    location = models.CharField(max_length=140)
    team = models.CharField(max_length=120)
    contract_type = models.CharField(max_length=60, blank=True, default="CDI")
    description = models.TextField(blank=True, default="")
    is_active = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class JobApplication(models.Model):
    class Status(models.TextChoices):
        NOUVELLE = "nouvelle", "Nouvelle"
        EN_COURS = "en_cours", "En cours"
        RETENUE = "retenue", "Retenue"
        REFUSEE = "refusee", "Refusée"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    opening = models.ForeignKey(JobOpening, on_delete=models.CASCADE, related_name="applications")
    applicant_name = models.CharField(max_length=160)
    email = models.EmailField()
    message = models.TextField()
    portfolio_url = models.CharField(max_length=500, blank=True, default="")
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.NOUVELLE, db_index=True
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class KeyFigure(models.Model):
    id = models.PositiveSmallIntegerField(primary_key=True, default=1)
    value_label = models.CharField(max_length=60, default="198 GW")
    description = models.CharField(
        max_length=320,
        default="Objectif européen de capacités d’interconnexion électrique à l’horizon 2035.",
    )
    series = models.JSONField(default=list)
    updated_at = models.DateTimeField(auto_now=True)

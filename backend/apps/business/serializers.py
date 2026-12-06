"""Serializers économiques : abonnements, publicités, demandes annonceurs, carrières, chiffre du jour, tâches, logs et paramètres."""
import uuid

from rest_framework import serializers

from apps.common.sanitization import parse_finite_float, sanitize_plain_text, validate_safe_url
from apps.editorial.models import AuthorProfile

from .models import (
    ActivityLog,
    AdCampaign,
    AdInquiry,
    Advertiser,
    DailyAnalyticsSnapshot,
    EditorialTask,
    JobApplication,
    JobOpening,
    KeyFigure,
    SiteSettings,
    Subscription,
    SubscriptionPlan,
)


class SubscriptionPlanSerializer(serializers.ModelSerializer):
    id = serializers.CharField(required=False, max_length=40)
    tagline = serializers.CharField(required=False, allow_blank=True, default="", max_length=240)
    monthly_price = serializers.FloatField()
    annual_price = serializers.FloatField()
    features = serializers.ListField(
        child=serializers.CharField(allow_blank=True, max_length=240),
        required=False,
        default=list,
    )

    class Meta:
        model = SubscriptionPlan
        fields = [
            "id",
            "name",
            "tagline",
            "monthly_price",
            "annual_price",
            "features",
            "highlighted",
        ]

    def validate_id(self, value: str) -> str:
        import re

        from django.utils.text import slugify

        clean = slugify(sanitize_plain_text(value))[:40]
        if not clean or not re.match(r"^[a-z0-9][a-z0-9-]{1,39}$", clean):
            raise serializers.ValidationError(
                "L'identifiant de la formule doit contenir entre 2 et 40 caractères alphanumériques."
            )
        if self.instance is None and SubscriptionPlan.objects.filter(pk=clean).exists():
            raise serializers.ValidationError("Une formule portant cet identifiant existe déjà.")
        return clean

    def validate_name(self, value: str) -> str:
        clean = sanitize_plain_text(value)
        if len(clean) < 2:
            raise serializers.ValidationError("Le nom de la formule doit contenir au moins 2 caractères.")
        return clean

    def validate_tagline(self, value: str) -> str:
        return sanitize_plain_text(value)

    def validate_monthly_price(self, value) -> float:
        num = parse_finite_float(value, "tarif mensuel")
        if num < 0 or num > 999999.99:
            raise serializers.ValidationError(
                "Le tarif mensuel doit être compris entre 0 et 999 999,99 HTG."
            )
        return round(num, 2)

    def validate_annual_price(self, value) -> float:
        num = parse_finite_float(value, "tarif annuel")
        if num < 0 or num > 999999.99:
            raise serializers.ValidationError(
                "Le tarif annuel doit être compris entre 0 et 999 999,99 HTG."
            )
        return round(num, 2)

    def validate_features(self, value) -> list[str]:
        if not isinstance(value, list):
            raise serializers.ValidationError("Les avantages doivent être une liste de textes.")
        if len(value) > 15:
            raise serializers.ValidationError("Une formule ne peut pas dépasser 15 avantages.")
        cleaned: list[str] = []
        for item in value:
            text = sanitize_plain_text(str(item or "")).strip()
            if text:
                cleaned.append(text[:240])
        return cleaned

    def create(self, validated_data):
        from django.utils.text import slugify

        if not validated_data.get("id"):
            base = slugify(validated_data["name"])[:24] or "formule"
            candidate = f"plan-{base}-{uuid.uuid4().hex[:6]}"[:40]
            validated_data["id"] = candidate
        return super().create(validated_data)

    def update(self, instance, validated_data):
        validated_data.pop("id", None)
        return super().update(instance, validated_data)


class SubscriptionSerializer(serializers.ModelSerializer):
    plan = SubscriptionPlanSerializer(read_only=True)
    user_email = serializers.EmailField(source="user.email", read_only=True)
    user_name = serializers.CharField(source="user.full_name", read_only=True)

    class Meta:
        model = Subscription
        fields = [
            "id",
            "user_email",
            "user_name",
            "plan",
            "billing_cycle",
            "is_active",
            "started_at",
            "expires_at",
        ]


class AdCampaignSerializer(serializers.ModelSerializer):
    advertiser_name = serializers.CharField(source="advertiser.name", read_only=True)
    advertiser = serializers.CharField(write_only=True, required=False)

    class Meta:
        model = AdCampaign
        fields = [
            "id",
            "advertiser",
            "advertiser_name",
            "title",
            "placement",
            "cta_label",
            "tagline",
            "start_date",
            "end_date",
            "impressions",
            "clicks",
            "budget_eur",
            "active",
        ]
        read_only_fields = ["id", "impressions", "clicks"]

    def validate_title(self, value: str) -> str:
        clean = sanitize_plain_text(value)
        if len(clean) < 2:
            raise serializers.ValidationError("Le titre de la campagne est requis.")
        return clean

    def validate_tagline(self, value: str) -> str:
        return sanitize_plain_text(value)

    def validate_cta_label(self, value: str) -> str:
        clean = sanitize_plain_text(value)
        if not clean:
            raise serializers.ValidationError("Le libellé du bouton d'appel à l'action est requis.")
        return clean

    def validate_advertiser(self, value: str) -> str:
        clean = sanitize_plain_text(value)
        if len(clean) < 2:
            raise serializers.ValidationError("Le nom de l'annonceur doit contenir au moins 2 caractères.")
        return clean

    def validate(self, attrs):
        start_date = attrs.get("start_date", getattr(self.instance, "start_date", None))
        end_date = attrs.get("end_date", getattr(self.instance, "end_date", None))
        if start_date and end_date and end_date < start_date:
            raise serializers.ValidationError(
                {"end_date": "La date de fin doit être postérieure ou égale à la date de début."}
            )
        return attrs

    def create(self, validated_data):
        advertiser_name = sanitize_plain_text(validated_data.pop("advertiser", "Annonceur"))
        if not advertiser_name:
            raise serializers.ValidationError({"advertiser": "Le nom de l'annonceur est requis."})
        advertiser, _ = Advertiser.objects.get_or_create(name=advertiser_name)
        return AdCampaign.objects.create(advertiser=advertiser, **validated_data)


class AdInquiryCreateSerializer(serializers.Serializer):
    company = serializers.CharField(min_length=2, max_length=160)
    email = serializers.EmailField()
    message = serializers.CharField(required=False, allow_blank=True, default="", max_length=2000)
    website = serializers.CharField(required=False, allow_blank=True, default="", write_only=True)

    def validate_company(self, value: str) -> str:
        clean = sanitize_plain_text(value)
        if len(clean) < 2:
            raise serializers.ValidationError("Le nom de l'organisme doit contenir au moins 2 caractères.")
        return clean

    def validate_email(self, value: str) -> str:
        return value.strip().lower()

    def validate_message(self, value: str) -> str:
        return sanitize_plain_text(value)


class AdInquiryAdminSerializer(serializers.ModelSerializer):
    class Meta:
        model = AdInquiry
        fields = ["id", "company", "email", "message", "reviewed", "created_at"]
        read_only_fields = ["id", "company", "email", "message", "created_at"]


class JobOpeningSerializer(serializers.ModelSerializer):
    id = serializers.CharField(required=False, max_length=60)

    class Meta:
        model = JobOpening
        fields = ["id", "title", "location", "team", "contract_type", "description", "is_active", "created_at"]
        read_only_fields = ["created_at"]

    def validate_title(self, value: str) -> str:
        clean = sanitize_plain_text(value)
        if len(clean) < 3:
            raise serializers.ValidationError("L'intitulé du poste doit contenir au moins 3 caractères.")
        return clean

    def validate_location(self, value: str) -> str:
        clean = sanitize_plain_text(value)
        if len(clean) < 2:
            raise serializers.ValidationError("La localisation est requise.")
        return clean

    def validate_team(self, value: str) -> str:
        clean = sanitize_plain_text(value)
        if len(clean) < 2:
            raise serializers.ValidationError("L'équipe ou le service est requis.")
        return clean

    def validate_contract_type(self, value: str) -> str:
        return sanitize_plain_text(value) or "CDI"

    def validate_description(self, value: str) -> str:
        return sanitize_plain_text(value)

    def create(self, validated_data):
        if not validated_data.get("id"):
            validated_data["id"] = f"job-{uuid.uuid4().hex[:8]}"
        return super().create(validated_data)


class JobApplicationCreateSerializer(serializers.Serializer):
    opening_id = serializers.SlugRelatedField(
        source="opening",
        slug_field="id",
        queryset=JobOpening.objects.filter(is_active=True),
    )
    applicant_name = serializers.CharField(min_length=2, max_length=160)
    email = serializers.EmailField()
    message = serializers.CharField(min_length=10, max_length=3000)
    portfolio_url = serializers.CharField(required=False, allow_blank=True, default="", max_length=500)
    website = serializers.CharField(required=False, allow_blank=True, default="", write_only=True)

    def validate_applicant_name(self, value: str) -> str:
        clean = sanitize_plain_text(value)
        if len(clean) < 2:
            raise serializers.ValidationError("Le nom complet doit contenir au moins 2 caractères.")
        return clean

    def validate_email(self, value: str) -> str:
        return value.strip().lower()

    def validate_message(self, value: str) -> str:
        clean = sanitize_plain_text(value)
        if len(clean) < 10:
            raise serializers.ValidationError("Le message de motivation doit contenir au moins 10 caractères.")
        return clean

    def validate_portfolio_url(self, value: str) -> str:
        return validate_safe_url(value)


class JobApplicationAdminSerializer(serializers.ModelSerializer):
    opening_id = serializers.CharField(source="opening.id", read_only=True)
    opening_title = serializers.CharField(source="opening.title", read_only=True)

    class Meta:
        model = JobApplication
        fields = [
            "id",
            "opening_id",
            "opening_title",
            "applicant_name",
            "email",
            "message",
            "portfolio_url",
            "status",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "opening_id",
            "opening_title",
            "applicant_name",
            "email",
            "message",
            "portfolio_url",
            "created_at",
        ]


class KeyFigureSerializer(serializers.ModelSerializer):
    class Meta:
        model = KeyFigure
        fields = ["value_label", "description", "series", "updated_at"]
        read_only_fields = ["updated_at"]

    def validate_value_label(self, value: str) -> str:
        clean = sanitize_plain_text(value)
        if not clean:
            raise serializers.ValidationError("La valeur principale du chiffre du jour est requise.")
        return clean

    def validate_description(self, value: str) -> str:
        clean = sanitize_plain_text(value)
        if len(clean) < 5:
            raise serializers.ValidationError("La légende du chiffre du jour doit contenir au moins 5 caractères.")
        return clean

    def validate_series(self, value):
        if not isinstance(value, list):
            raise serializers.ValidationError("La série doit être une liste de points.")
        if len(value) > 20:
            raise serializers.ValidationError("La série ne peut pas dépasser 20 points.")
        cleaned = []
        for pt in value:
            if not isinstance(pt, dict):
                raise serializers.ValidationError("Chaque point de la série doit être un objet valide.")
            annee = sanitize_plain_text(str(pt.get("annee", "")))[:32]
            if not annee:
                raise serializers.ValidationError("Chaque point doit comporter un libellé 'annee'.")
            raw_val = pt.get("valeur") if "valeur" in pt else pt.get("capacite")
            valeur = parse_finite_float(raw_val, f"série {annee}")
            cleaned.append({"annee": annee, "valeur": valeur})
        return cleaned


class EditorialTaskSerializer(serializers.ModelSerializer):
    assignee_id = serializers.SlugRelatedField(
        source="assignee",
        slug_field="id",
        queryset=AuthorProfile.objects.all(),
        allow_null=True,
        required=False,
    )
    due_date = serializers.CharField(source="due_date_label")

    class Meta:
        model = EditorialTask
        fields = ["id", "title", "assignee_id", "due_date", "priority", "done", "created_at"]
        read_only_fields = ["id", "created_at"]

    def validate_title(self, value: str) -> str:
        return sanitize_plain_text(value)


class ActivityLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = ActivityLog
        fields = [
            "id",
            "actor_name",
            "actor_role",
            "action",
            "target",
            "ip_address",
            "user_agent",
            "timestamp",
        ]


class SiteSettingsSerializer(serializers.ModelSerializer):
    _HEX_COLOR_RE = None

    class Meta:
        model = SiteSettings
        fields = [
            "magazine_name",
            "slogan",
            "edition_label",
            "region_coverage",
            "logo_url",
            "favicon_url",
            "primary_color",
            "accent_color",
            "default_language",
            "supported_languages",
            "contact_email",
            "legal_publisher",
            "legal_address",
            "demo_disclaimer",
            "seo_global_title",
            "seo_global_description",
            "cookies_policy_version",
            "social_links",
            "show_utility_ticker",
            "weather_display",
            "exchange_display",
        ]

    def validate_magazine_name(self, value: str) -> str:
        clean = sanitize_plain_text(value)
        if len(clean) < 2:
            raise serializers.ValidationError("Le nom de la publication doit contenir au moins 2 caractères.")
        return clean

    def validate_slogan(self, value: str) -> str:
        return sanitize_plain_text(value)

    def validate_edition_label(self, value: str) -> str:
        return sanitize_plain_text(value)

    def validate_region_coverage(self, value: str) -> str:
        return sanitize_plain_text(value)

    def validate_logo_url(self, value: str) -> str:
        return validate_safe_url(value)

    def validate_favicon_url(self, value: str) -> str:
        return validate_safe_url(value)

    def validate_primary_color(self, value: str) -> str:
        import re

        clean = sanitize_plain_text(value)
        if not re.match(r"^#[0-9A-Fa-f]{3,8}$", clean):
            raise serializers.ValidationError("Couleur hexadécimale invalide (ex. #102A43).")
        return clean

    def validate_accent_color(self, value: str) -> str:
        import re

        clean = sanitize_plain_text(value)
        if not re.match(r"^#[0-9A-Fa-f]{3,8}$", clean):
            raise serializers.ValidationError("Couleur hexadécimale invalide (ex. #B91C1C).")
        return clean

    def validate_default_language(self, value: str) -> str:
        clean = sanitize_plain_text(value).split("-")[0].lower()
        if clean not in {"fr", "en", "es", "ht"}:
            raise serializers.ValidationError("Langue par défaut non prise en charge (fr, en, es ou ht).")
        return clean

    def validate_supported_languages(self, value):
        if not isinstance(value, list):
            raise serializers.ValidationError("Les langues supportées doivent être une liste.")
        allowed = {"fr", "en", "es", "ht"}
        cleaned = []
        for item in value:
            code = sanitize_plain_text(str(item)).split("-")[0].lower()
            if code in allowed and code not in cleaned:
                cleaned.append(code)
        return cleaned or ["fr", "en", "es", "ht"]

    def validate_legal_publisher(self, value: str) -> str:
        return sanitize_plain_text(value)

    def validate_legal_address(self, value: str) -> str:
        return sanitize_plain_text(value)

    def validate_demo_disclaimer(self, value: str) -> str:
        return sanitize_plain_text(value)

    def validate_seo_global_title(self, value: str) -> str:
        return sanitize_plain_text(value)

    def validate_seo_global_description(self, value: str) -> str:
        return sanitize_plain_text(value)

    def validate_cookies_policy_version(self, value: str) -> str:
        return sanitize_plain_text(value)

    def validate_weather_display(self, value: str) -> str:
        return sanitize_plain_text(value)

    def validate_exchange_display(self, value: str) -> str:
        return sanitize_plain_text(value)

    def validate_social_links(self, value):
        if not isinstance(value, dict):
            raise serializers.ValidationError("Les liens sociaux doivent être un objet clé/valeur.")
        cleaned = {}
        for key, raw_url in value.items():
            clean_key = sanitize_plain_text(str(key))[:32]
            if not clean_key:
                continue
            cleaned[clean_key] = validate_safe_url(str(raw_url or ""))
        return cleaned


class DailyAnalyticsSnapshotSerializer(serializers.ModelSerializer):
    class Meta:
        model = DailyAnalyticsSnapshot
        fields = ["date", "visitors", "page_views", "avg_read_seconds"]

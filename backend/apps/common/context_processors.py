"""Context processor exposant le nom et les icônes du site aux gabarits Django (dont /admin/)."""
from __future__ import annotations

from django.db.utils import OperationalError, ProgrammingError


def _is_safe_url(url: str) -> bool:
    trimmed = (url or "").strip()
    if not trimmed or trimmed.startswith("//"):
        return False
    lower = trimmed.lower()
    return lower.startswith(("https://", "http://", "/"))


def site_branding(request):
    magazine_name = "Le Méridien"
    logo_url = ""
    favicon_url = ""
    primary_color = "#102A43"
    accent_color = "#B91C1C"

    try:
        from apps.business.models import SiteSettings

        settings_obj = (
            SiteSettings.objects.filter(id=1)
            .only(
                "magazine_name",
                "logo_url",
                "favicon_url",
                "primary_color",
                "accent_color",
            )
            .first()
        )
        if settings_obj:
            magazine_name = settings_obj.magazine_name or magazine_name
            if _is_safe_url(settings_obj.logo_url):
                logo_url = settings_obj.logo_url.strip()
            if _is_safe_url(settings_obj.favicon_url):
                favicon_url = settings_obj.favicon_url.strip()
            if settings_obj.primary_color:
                primary_color = settings_obj.primary_color
            if settings_obj.accent_color:
                accent_color = settings_obj.accent_color
    except (OperationalError, ProgrammingError):
        pass

    tab_icon_url = logo_url or favicon_url or "/icon.svg"
    apple_icon_url = logo_url or favicon_url or "/apple-touch-icon.png"

    return {
        "site_branding": {
            "magazine_name": magazine_name,
            "logo_url": logo_url,
            "favicon_url": favicon_url,
            "tab_icon_url": tab_icon_url,
            "apple_icon_url": apple_icon_url,
            "primary_color": primary_color,
            "accent_color": accent_color,
        }
    }

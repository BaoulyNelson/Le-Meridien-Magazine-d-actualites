"""Vues communes : santé (/health/), plan du site (/sitemap.xml) et flux RSS (/rss.xml)."""
from xml.sax.saxutils import escape

from django.conf import settings
from django.core.cache import cache
from django.db import connections
from django.http import HttpResponse
from django.utils.feedgenerator import Rss201rev2Feed
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.editorial.models import Article, Category


class HealthCheckView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = []

    def get(self, request):
        db_ok = True
        cache_ok = True
        try:
            connections["default"].cursor().execute("SELECT 1")
        except Exception:
            db_ok = False
        try:
            cache.set("health_probe", "1", 5)
            cache_ok = cache.get("health_probe") == "1"
        except Exception:
            cache_ok = False

        overall_ok = db_ok and cache_ok
        payload = {
            "status": "ok" if overall_ok else "degraded",
            "database": "up" if db_ok else "down",
            "cache": "up" if cache_ok else "down",
        }
        return Response(payload, status=200 if overall_ok else 503)


class SitemapXmlView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        base_url = getattr(settings, "FRONTEND_URL", "http://localhost:3000").rstrip("/")
        urls = [f"<url><loc>{escape(base_url)}/</loc><changefreq>hourly</changefreq><priority>1.0</priority></url>"]
        for cat in Category.objects.all():
            urls.append(
                f"<url><loc>{escape(base_url)}/rubrique/{escape(cat.slug)}</loc>"
                f"<changefreq>hourly</changefreq><priority>0.8</priority></url>"
            )
        articles = Article.objects.filter(status=Article.Status.PUBLIE).only("slug", "updated_at")[:500]
        for art in articles:
            lastmod = art.updated_at.strftime("%Y-%m-%d") if art.updated_at else ""
            urls.append(
                f"<url><loc>{escape(base_url)}/article/{escape(art.slug)}</loc>"
                f"<lastmod>{lastmod}</lastmod><changefreq>daily</changefreq><priority>0.9</priority></url>"
            )
        xml = (
            '<?xml version="1.0" encoding="UTF-8"?>\n'
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
            + "\n".join(urls)
            + "\n</urlset>"
        )
        return HttpResponse(xml, content_type="application/xml; charset=utf-8")


class RssFeedView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        from apps.business.models import SiteSettings

        base_url = getattr(settings, "FRONTEND_URL", "http://localhost:3000").rstrip("/")
        site_cfg = SiteSettings.objects.filter(id=1).first()
        mag_name = site_cfg.magazine_name if site_cfg and site_cfg.magazine_name else "Le Méridien"
        mag_desc = (
            site_cfg.seo_global_description
            if site_cfg and site_cfg.seo_global_description
            else "Enquêtes, analyses politiques, économie, culture, sciences et planète."
        )
        mag_lang = (site_cfg.default_language or "fr").split("-")[0].lower() if site_cfg else "fr"
        feed = Rss201rev2Feed(
            title=f"{mag_name} — Dernières actualités",
            link=f"{base_url}/",
            description=mag_desc,
            language=mag_lang,
        )
        articles = (
            Article.objects.filter(status=Article.Status.PUBLIE)
            .select_related("author", "category")
            .order_by("-published_at")[:30]
        )
        for art in articles:
            feed.add_item(
                title=art.title,
                link=f"{base_url}/article/{art.slug}",
                description=art.deck,
                author_name=art.author.name if art.author else "La rédaction",
                pubdate=art.published_at,
                categories=[art.category.name] if art.category else [],
            )
        return HttpResponse(feed.writeString("utf-8"), content_type="application/rss+xml; charset=utf-8")


class RobotsTxtView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = []

    def get(self, request):
        base_url = getattr(settings, "FRONTEND_URL", "http://localhost:3000").rstrip("/")
        content = (
            "User-agent: *\n"
            "Disallow: /redaction/\n"
            "Disallow: /api/\n"
            "Disallow: /admin/\n"
            f"Sitemap: {base_url}/sitemap.xml\n"
        )
        return HttpResponse(content, content_type="text/plain; charset=utf-8")


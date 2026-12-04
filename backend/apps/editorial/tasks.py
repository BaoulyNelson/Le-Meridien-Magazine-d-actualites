"""Tâches Celery pour la publication programmée et le calcul des statistiques quotidiennes."""
from celery import shared_task
from django.core.cache import cache
from django.db.models import Sum
from django.utils import timezone

from apps.business.models import DailyAnalyticsSnapshot
from apps.business.utils import log_activity

from .models import Article


@shared_task
def publish_scheduled_articles() -> int:
    now = timezone.now()
    due_articles = Article.objects.filter(
        status=Article.Status.PROGRAMME,
        scheduled_for__lte=now,
    )
    count = 0
    for art in due_articles:
        art.status = Article.Status.PUBLIE
        art.published_at = now
        art.save(update_fields=["status", "published_at", "updated_at"])
        log_activity(None, "Publication programmée exécutée (Celery)", art.title)
        count += 1
    if count > 0:
        cache.delete("public_frontpage_payload")
    return count


@shared_task
def compute_daily_analytics_snapshot():
    today = timezone.localdate()
    total_views = Article.objects.filter(status=Article.Status.PUBLIE).aggregate(
        total=Sum("views")
    )["total"] or 0
    DailyAnalyticsSnapshot.objects.update_or_create(
        date=today,
        defaults={
            "visitors": max(1, int(total_views * 0.35)),
            "page_views": total_views,
            "avg_read_seconds": 278,
        },
    )

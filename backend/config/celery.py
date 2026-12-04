"""Configuration Celery et planification Beat pour Le Méridien."""
import os
from celery import Celery
from celery.schedules import crontab

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.dev")

app = Celery("le_meridien")
app.config_from_object("django.conf:settings", namespace="CELERY")
app.autodiscover_tasks()

app.conf.beat_schedule = {
    "publier-articles-programmes-chaque-minute": {
        "task": "apps.editorial.tasks.publish_scheduled_articles",
        "schedule": 60.0,
    },
    "calculer-statistiques-quotidiennes": {
        "task": "apps.editorial.tasks.compute_daily_analytics_snapshot",
        "schedule": crontab(minute=5, hour=0),
    },
}
app.conf.timezone = "Europe/Paris"

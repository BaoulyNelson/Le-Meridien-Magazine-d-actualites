"""Paramètres de développement local."""
import os
from django.core.management.utils import get_random_secret_key

from .base import *  # noqa: F401, F403

DEBUG = True
if not SECRET_KEY:  # noqa: F405
    SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY") or get_random_secret_key()

ALLOWED_HOSTS = ["localhost", "127.0.0.1", "0.0.0.0", "backend"]

# Si PostgreSQL n'est pas configuré localement hors Docker, possibilité d'utiliser SQLite en dev rapide
if os.environ.get("USE_SQLITE_DEV", "False").lower() == "true":
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",  # noqa: F405
        }
    }
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
        }
    }
    CELERY_TASK_ALWAYS_EAGER = True

JWT_COOKIE_SECURE = os.environ.get("JWT_COOKIE_SECURE", "False").lower() == "true"
CSRF_COOKIE_SECURE = JWT_COOKIE_SECURE

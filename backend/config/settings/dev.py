"""Paramètres de développement local."""
import os
from django.core.management.utils import get_random_secret_key

from .base import *  # noqa: F401, F403

DEBUG = True
if not SECRET_KEY:  # noqa: F405
    SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY") or get_random_secret_key()

ALLOWED_HOSTS = ["localhost", "127.0.0.1", "0.0.0.0", "backend"]

LOCAL_FRONTEND_ORIGINS = [
    "http://127.0.0.1:3000",
    "http://localhost:3001",
    "http://127.0.0.1:3001",
]
CORS_ALLOWED_ORIGINS = list(dict.fromkeys([*CORS_ALLOWED_ORIGINS, *LOCAL_FRONTEND_ORIGINS]))  # noqa: F405
CSRF_TRUSTED_ORIGINS = list(dict.fromkeys([*CSRF_TRUSTED_ORIGINS, *LOCAL_FRONTEND_ORIGINS]))  # noqa: F405

# Le cache local évite de dépendre d'un serveur Redis pour le développement.
CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
    }
}

# Si PostgreSQL n'est pas configuré localement hors Docker, possibilité d'utiliser SQLite en dev rapide
if os.environ.get("USE_SQLITE_DEV", "False").lower() == "true":
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",  # noqa: F405
        }
    }
    CELERY_TASK_ALWAYS_EAGER = True

JWT_COOKIE_SECURE = os.environ.get("JWT_COOKIE_SECURE", "False").lower() == "true"
CSRF_COOKIE_SECURE = JWT_COOKIE_SECURE
SESSION_COOKIE_SECURE = JWT_COOKIE_SECURE

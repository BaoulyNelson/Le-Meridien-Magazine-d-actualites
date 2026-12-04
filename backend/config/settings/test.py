"""Paramètres de test pytest (base SQLite isolée, cache mémoire, Celery synchrone)."""
from django.core.management.utils import get_random_secret_key

from .base import *  # noqa: F401, F403

DEBUG = False
SECRET_KEY = get_random_secret_key()

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": ":memory:",
    }
}

CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
    }
}

CELERY_TASK_ALWAYS_EAGER = True
CELERY_TASK_EAGER_PROPAGATES = True
EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
JWT_COOKIE_SECURE = False
CSRF_COOKIE_SECURE = False

# En test unitaire, accélère Argon2 tout en conservant le même algorithme
PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.Argon2PasswordHasher",
]

GOOGLE_CLIENT_ID = "test-google-client-id.apps.googleusercontent.com"
GOOGLE_CLIENT_SECRET = "test-google-client-secret"
GOOGLE_ALLOWED_DOMAINS = []
SOCIAL_REDIRECT_ALLOWLIST = [
    "http://localhost:3000/auth/google/callback",
    "http://127.0.0.1:3000/auth/google/callback",
]

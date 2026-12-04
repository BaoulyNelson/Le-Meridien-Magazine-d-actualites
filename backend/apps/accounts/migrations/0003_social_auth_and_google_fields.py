"""Modèles Google OpenID Connect : ComptesSociaux, SocialAuthState, SocialMergeToken et champs User."""
import secrets
import uuid

from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [
        ("accounts", "0002_favorites_and_history"),
    ]

    operations = [
        migrations.AddField(
            model_name="user",
            name="allow_google_login",
            field=models.BooleanField(default=False),
        ),
        migrations.AddField(
            model_name="user",
            name="avatar_url",
            field=models.URLField(blank=True, default="", max_length=500),
        ),
        migrations.AddField(
            model_name="user",
            name="last_reauthenticated_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.CreateModel(
            name="ComptesSociaux",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("provider", models.CharField(choices=[("google", "Google")], db_index=True, max_length=32)),
                ("provider_sub", models.CharField(max_length=255)),
                ("email_at_provider", models.EmailField(blank=True, default="", max_length=254)),
                ("linked_at", models.DateTimeField(auto_now_add=True)),
                ("last_login_at", models.DateTimeField(blank=True, null=True)),
                (
                    "user",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="social_accounts",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={
                "verbose_name": "Compte social",
                "verbose_name_plural": "Comptes sociaux",
                "ordering": ["-linked_at"],
            },
        ),
        migrations.CreateModel(
            name="SocialAuthState",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("provider", models.CharField(choices=[("google", "Google")], default="google", max_length=32)),
                ("state", models.CharField(db_index=True, max_length=128, unique=True)),
                ("nonce", models.CharField(max_length=128)),
                ("code_verifier", models.CharField(max_length=255)),
                ("redirect_uri", models.CharField(max_length=500)),
                ("intent", models.CharField(choices=[("login", "Connexion"), ("link", "Liaison")], default="login", max_length=16)),
                ("next_path", models.CharField(blank=True, default="", max_length=300)),
                ("expires_at", models.DateTimeField()),
                ("used", models.BooleanField(default=False)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                (
                    "user",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="social_auth_states",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
        ),
        migrations.CreateModel(
            name="SocialMergeToken",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("provider", models.CharField(choices=[("google", "Google")], default="google", max_length=32)),
                ("provider_sub", models.CharField(max_length=255)),
                ("provider_email", models.EmailField(max_length=254)),
                ("token", models.CharField(default=secrets.token_urlsafe, max_length=128, unique=True)),
                ("email_token", models.CharField(blank=True, max_length=128, null=True, unique=True)),
                ("expires_at", models.DateTimeField()),
                ("used", models.BooleanField(default=False)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                (
                    "user",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="social_merge_tokens",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
        ),
        migrations.AddConstraint(
            model_name="comptessociaux",
            constraint=models.UniqueConstraint(fields=("provider", "provider_sub"), name="uniq_social_provider_sub"),
        ),
        migrations.AddConstraint(
            model_name="comptessociaux",
            constraint=models.UniqueConstraint(fields=("user", "provider"), name="uniq_social_user_provider"),
        ),
    ]

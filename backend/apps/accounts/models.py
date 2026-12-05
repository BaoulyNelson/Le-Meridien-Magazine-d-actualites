"""Modèles d'authentification, comptes sociaux (OIDC), rôles, profils lecteurs, favoris et historique."""
from datetime import timedelta
import secrets
import uuid

from django.conf import settings
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.utils import timezone


class UserRole(models.TextChoices):
    ADMINISTRATEUR = "administrateur", "Administrateur"
    REDACTEUR_EN_CHEF = "redacteur_en_chef", "Rédacteur en chef"
    EDITEUR = "editeur", "Éditeur / Secrétaire de rédaction"
    JOURNALISTE = "journaliste", "Journaliste"
    CORRESPONDANT = "correspondant", "Correspondant"
    PHOTOGRAPHE = "photographe", "Photographe / Vidéaste"
    MODERATEUR = "moderateur", "Modérateur"
    RESPONSABLE_PUB = "responsable_pub", "Responsable publicité"
    LECTEUR = "lecteur", "Lecteur"


class UserManager(BaseUserManager):
    def create_user(self, email: str, password: str | None = None, **extra_fields):
        if not email:
            raise ValueError("L'adresse courriel est obligatoire.")
        email = self.normalize_email(email)
        user = self.model(email=email, **extra_fields)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_superuser(self, email: str, password: str, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("is_active", True)
        extra_fields.setdefault("email_verified", True)
        extra_fields.setdefault("role", UserRole.ADMINISTRATEUR)
        return self.create_user(email, password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(unique=True, db_index=True)
    full_name = models.CharField(max_length=150)
    avatar_url = models.CharField(max_length=500, blank=True, default="")
    avatar_file = models.FileField(upload_to="avatars/%Y/%m/", null=True, blank=True)
    role = models.CharField(
        max_length=32,
        choices=UserRole.choices,
        default=UserRole.LECTEUR,
        db_index=True,
    )
    allow_google_login = models.BooleanField(default=False)
    email_verified = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    failed_login_attempts = models.PositiveIntegerField(default=0)
    locked_until = models.DateTimeField(null=True, blank=True)
    last_reauthenticated_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["full_name"]

    class Meta:
        verbose_name = "Utilisateur"
        verbose_name_plural = "Utilisateurs"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.full_name} ({self.get_role_display()})"

    @property
    def is_locked(self) -> bool:
        return bool(self.locked_until and self.locked_until > timezone.now())

    def mark_reauthenticated(self, save: bool = True) -> None:
        self.last_reauthenticated_at = timezone.now()
        if save and self.pk:
            self.save(update_fields=["last_reauthenticated_at"])

    def has_recent_reauth(self, max_age_seconds: int | None = None) -> bool:
        if not self.last_reauthenticated_at:
            return False
        window = max_age_seconds or getattr(settings, "SOCIAL_AUTH_REAUTH_MAX_AGE_SECONDS", 600)
        return self.last_reauthenticated_at >= timezone.now() - timedelta(seconds=window)

    def record_failed_login(self):
        self.failed_login_attempts += 1
        max_attempts = getattr(settings, "AUTH_MAX_FAILED_ATTEMPTS", 5)
        lock_minutes = getattr(settings, "AUTH_LOCKOUT_MINUTES", 15)
        if self.failed_login_attempts >= max_attempts:
            self.locked_until = timezone.now() + timedelta(minutes=lock_minutes)
        self.save(update_fields=["failed_login_attempts", "locked_until"])

    def reset_failed_logins(self):
        if self.failed_login_attempts > 0 or self.locked_until is not None:
            self.failed_login_attempts = 0
            self.locked_until = None
            self.save(update_fields=["failed_login_attempts", "locked_until"])


class ComptesSociaux(models.Model):
    """Lien générique vers un fournisseur OIDC externe (identifié par le `sub`, sans stockage de jetons)."""

    class Provider(models.TextChoices):
        GOOGLE = "google", "Google"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="social_accounts")
    provider = models.CharField(max_length=32, choices=Provider.choices, db_index=True)
    provider_sub = models.CharField(max_length=255)
    email_at_provider = models.EmailField(blank=True, default="")
    linked_at = models.DateTimeField(auto_now_add=True)
    last_login_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        verbose_name = "Compte social"
        verbose_name_plural = "Comptes sociaux"
        ordering = ["-linked_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["provider", "provider_sub"],
                name="uniq_social_provider_sub",
            ),
            models.UniqueConstraint(
                fields=["user", "provider"],
                name="uniq_social_user_provider",
            ),
        ]

    def __str__(self):
        return f"{self.get_provider_display()} ({self.provider_sub})"


class SocialAuthState(models.Model):
    """État PKCE + state + nonce à usage unique pour les flux OpenID Connect."""

    class Intent(models.TextChoices):
        LOGIN = "login", "Connexion"
        LINK = "link", "Liaison"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    provider = models.CharField(
        max_length=32,
        choices=ComptesSociaux.Provider.choices,
        default=ComptesSociaux.Provider.GOOGLE,
    )
    state = models.CharField(max_length=128, unique=True, db_index=True)
    nonce = models.CharField(max_length=128)
    code_verifier = models.CharField(max_length=255)
    redirect_uri = models.CharField(max_length=500)
    intent = models.CharField(max_length=16, choices=Intent.choices, default=Intent.LOGIN)
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="social_auth_states",
    )
    next_path = models.CharField(max_length=300, blank=True, default="")
    expires_at = models.DateTimeField()
    used = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    @property
    def is_valid(self) -> bool:
        return not self.used and self.expires_at > timezone.now()


class SocialMergeToken(models.Model):
    """Jeton temporaire (15 min, usage unique) pour confirmer explicitement la liaison d'un compte existant."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="social_merge_tokens")
    provider = models.CharField(
        max_length=32,
        choices=ComptesSociaux.Provider.choices,
        default=ComptesSociaux.Provider.GOOGLE,
    )
    provider_sub = models.CharField(max_length=255)
    provider_email = models.EmailField()
    token = models.CharField(max_length=128, unique=True, default=secrets.token_urlsafe)
    email_token = models.CharField(max_length=128, unique=True, null=True, blank=True)
    expires_at = models.DateTimeField()
    used = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    @classmethod
    def issue_for(
        cls,
        *,
        user: User,
        provider: str,
        provider_sub: str,
        provider_email: str,
    ) -> "SocialMergeToken":
        ttl_minutes = getattr(settings, "SOCIAL_MERGE_TOKEN_TTL_MINUTES", 15)
        return cls.objects.create(
            user=user,
            provider=provider,
            provider_sub=provider_sub,
            provider_email=provider_email,
            expires_at=timezone.now() + timedelta(minutes=ttl_minutes),
        )

    @property
    def is_valid(self) -> bool:
        return not self.used and self.expires_at > timezone.now()


class EmailVerificationToken(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="verification_tokens")
    token = models.CharField(max_length=96, unique=True, default=secrets.token_urlsafe)
    expires_at = models.DateTimeField()
    used = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    @classmethod
    def issue_for(cls, user: User) -> "EmailVerificationToken":
        return cls.objects.create(
            user=user,
            expires_at=timezone.now() + timedelta(hours=48),
        )

    @property
    def is_valid(self) -> bool:
        return not self.used and self.expires_at > timezone.now()


class PasswordResetToken(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="password_reset_tokens")
    token = models.CharField(max_length=96, unique=True, default=secrets.token_urlsafe)
    expires_at = models.DateTimeField()
    used = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    @classmethod
    def issue_for(cls, user: User) -> "PasswordResetToken":
        return cls.objects.create(
            user=user,
            expires_at=timezone.now() + timedelta(hours=2),
        )

    @property
    def is_valid(self) -> bool:
        return not self.used and self.expires_at > timezone.now()


class ReaderPreference(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="preferences")
    interests = models.JSONField(default=list, blank=True)
    notifications_enabled = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)


class Favorite(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="favorites")
    article = models.ForeignKey(
        "editorial.Article", on_delete=models.CASCADE, related_name="favorited_by"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("user", "article")
        ordering = ["-created_at"]


class ReadingHistory(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="reading_history")
    article = models.ForeignKey(
        "editorial.Article", on_delete=models.CASCADE, related_name="read_by"
    )
    read_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("user", "article")
        ordering = ["-read_at"]

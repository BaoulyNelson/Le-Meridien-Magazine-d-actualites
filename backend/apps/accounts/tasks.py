"""Tâches Celery pour la vérification d'email, la réinitialisation de mot de passe et la fusion sociale."""
from celery import shared_task
from django.conf import settings
from django.core.mail import send_mail


@shared_task
def send_verification_email_task(email: str, full_name: str, token: str):
    link = f"{settings.FRONTEND_URL}/compte?verify_email={token}"
    send_mail(
        subject="Confirmez votre adresse courriel — Le Méridien",
        message=(
            f"Bonjour {full_name},\n\n"
            f"Veuillez confirmer votre adresse courriel en suivant ce lien :\n{link}\n\n"
            "La rédaction du Méridien"
        ),
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[email],
        fail_silently=True,
    )


@shared_task
def send_password_reset_email_task(email: str, full_name: str, token: str):
    link = f"{settings.FRONTEND_URL}/compte?reset_token={token}"
    send_mail(
        subject="Réinitialisation de votre mot de passe — Le Méridien",
        message=(
            f"Bonjour {full_name},\n\n"
            f"Pour définir un nouveau mot de passe (lien valable 2 heures) :\n{link}\n\n"
            "Si vous n'êtes pas à l'origine de cette demande, ignorez ce message."
        ),
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[email],
        fail_silently=True,
    )


@shared_task
def send_social_merge_email_task(email: str, full_name: str, token: str):
    link = f"{settings.FRONTEND_URL}/compte?google_merge_token={token}"
    send_mail(
        subject="Confirmez la liaison avec Google — Le Méridien",
        message=(
            f"Bonjour {full_name},\n\n"
            "Une demande de liaison entre votre compte Le Méridien et Google a été initiée.\n"
            f"Pour confirmer cette association (lien à usage unique valable 15 minutes) :\n{link}\n\n"
            "Si vous n'êtes pas à l'origine de cette demande, ignorez ce message."
        ),
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[email],
        fail_silently=True,
    )

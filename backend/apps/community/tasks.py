"""Tâches Celery pour le double opt-in et l'envoi des campagnes newsletter."""
from celery import shared_task
from django.conf import settings
from django.core.mail import send_mail
from django.utils import timezone

from .models import NewsletterCampaign, NewsletterSubscriber


@shared_task
def send_newsletter_double_optin_email(email: str, confirm_token: str, unsubscribe_token: str):
    confirm_url = f"{settings.FRONTEND_URL}/newsletter?confirm={confirm_token}"
    unsub_url = f"{settings.FRONTEND_URL}/newsletter?unsubscribe={unsubscribe_token}"
    send_mail(
        subject="Confirmez votre inscription aux lettres d'information du Méridien",
        message=(
            "Bonjour,\n\n"
            "Pour finaliser votre abonnement aux lettres d'information du Méridien (double opt-in), "
            f"veuillez cliquer sur ce lien :\n{confirm_url}\n\n"
            f"Pour vous désinscrire à tout moment : {unsub_url}\n"
        ),
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[email],
        fail_silently=True,
    )


@shared_task
def dispatch_newsletter_campaign_task(campaign_id: str) -> int:
    campaign = NewsletterCampaign.objects.filter(pk=campaign_id).first()
    if not campaign:
        return 0
    subscribers = NewsletterSubscriber.objects.filter(is_confirmed=True)
    sent_count = 0
    for sub in subscribers.iterator():
        unsub_url = f"{settings.FRONTEND_URL}/newsletter?unsubscribe={sub.unsubscribe_token}"
        send_mail(
            subject=f"[Le Méridien] {campaign.subject}",
            message=(
                f"Édition : {campaign.segment}\n\n"
                "Retrouvez nos derniers articles et enquêtes sur le site du Méridien.\n\n"
                f"Se désabonner : {unsub_url}\n"
            ),
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[sub.email],
            fail_silently=True,
        )
        sent_count += 1
    campaign.status = NewsletterCampaign.Status.ENVOYEE
    campaign.sent_at = timezone.now()
    campaign.recipients = max(sent_count, campaign.recipients)
    campaign.save(update_fields=["status", "sent_at", "recipients"])
    return sent_count

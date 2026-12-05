"""Vues API publiques et CMS pour communauté, multimédia, sondages, commentaires, newsletters et tuyaux."""
from datetime import timedelta
import hashlib

from django.conf import settings
from django.db import IntegrityError, transaction
from django.db.models import F, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import (
    CanAccessCms,
    CanManageNewsletters,
    CanModerateComments,
    CanPublishEditorial,
    CanWriteEditorial,
)
from apps.business.models import Subscription
from apps.business.utils import log_activity
from apps.common.throttles import (
    AnonymousTipRateThrottle,
    CommentRateThrottle,
    InquiryRateThrottle,
    NewsletterRateThrottle,
)
from apps.editorial.models import Article

from .models import (
    AnonymousTip,
    Comment,
    CommentVote,
    ContactMessage,
    EventItem,
    NewsletterCampaign,
    NewsletterSubscriber,
    NewsletterTopic,
    PhotoGallery,
    PodcastItem,
    Poll,
    PollOption,
    PollVote,
    VideoItem,
)
from .serializers import (
    AnonymousTipAdminSerializer,
    AnonymousTipCreateSerializer,
    CommentCreateSerializer,
    CommentSerializer,
    ContactMessageAdminSerializer,
    ContactMessageCreateSerializer,
    EventItemSerializer,
    NewsletterCampaignSerializer,
    NewsletterSubscribeSerializer,
    NewsletterTopicSerializer,
    PhotoGallerySerializer,
    PodcastItemSerializer,
    PollCreateSerializer,
    PollSerializer,
    VideoItemSerializer,
)
from .tasks import dispatch_newsletter_campaign_task, send_newsletter_double_optin_email


def compute_client_fingerprint(request) -> str:
    """Empreinte condensée non réversible utilisée uniquement pour l'unicité des votes anonymes."""
    xff = request.META.get("HTTP_X_FORWARDED_FOR", "")
    ip = xff.split(",")[0].strip() if xff else request.META.get("REMOTE_ADDR", "")
    ua = request.META.get("HTTP_USER_AGENT", "")
    raw = f"{ip}|{ua}|{settings.SECRET_KEY[:16]}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


class PublicMultimediaView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        return Response(
            {
                "videos": VideoItemSerializer(VideoItem.objects.all(), many=True).data,
                "podcasts": PodcastItemSerializer(PodcastItem.objects.all(), many=True).data,
                "galleries": PhotoGallerySerializer(
                    PhotoGallery.objects.prefetch_related("photos").all(), many=True
                ).data,
                "events": EventItemSerializer(EventItem.objects.all(), many=True).data,
                "newsletter_topics": NewsletterTopicSerializer(
                    NewsletterTopic.objects.all(), many=True
                ).data,
                "polls": PollSerializer(Poll.objects.prefetch_related("options").all(), many=True).data,
            }
        )


class PollVoteView(APIView):
    permission_classes = [AllowAny]

    @transaction.atomic
    def post(self, request, poll_id):
        poll = get_object_or_404(Poll, pk=poll_id)
        if not poll.is_active or poll.closes_at < timezone.localdate():
            return Response(
                {
                    "error": {
                        "code": "sondage_clos",
                        "message": "Ce sondage est clos.",
                        "details": None,
                        "status_code": 400,
                    }
                },
                status=400,
            )

        option_id = request.data.get("option_id")
        option = get_object_or_404(PollOption, pk=option_id, poll=poll)

        user = request.user if request.user.is_authenticated else None
        fingerprint = "" if user else compute_client_fingerprint(request)

        try:
            PollVote.objects.create(
                poll=poll,
                option=option,
                user=user,
                fingerprint_hash=fingerprint,
            )
        except IntegrityError:
            return Response(
                {
                    "error": {
                        "code": "deja_vote",
                        "message": "Vous avez déjà voté à ce sondage.",
                        "details": None,
                        "status_code": 409,
                    }
                },
                status=409,
            )

        PollOption.objects.filter(pk=option.pk).update(votes_count=F("votes_count") + 1)
        poll.refresh_from_db()
        return Response(PollSerializer(poll).data)


class ArticleCommentsView(APIView):
    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAuthenticated()]
        return [AllowAny()]

    def get_throttles(self):
        if self.request.method == "POST":
            return [CommentRateThrottle()]
        return []

    def get(self, request, article_id):
        qs = Comment.objects.filter(article_id=article_id)
        if request.user and request.user.is_authenticated:
            qs = qs.filter(
                Q(status=Comment.Status.APPROUVE)
                | Q(author=request.user, status=Comment.Status.EN_ATTENTE)
            )
        else:
            qs = qs.filter(status=Comment.Status.APPROUVE)
        return Response(CommentSerializer(qs.order_by("-created_at"), many=True).data)

    def post(self, request, article_id):
        payload = {**request.data, "article_id": str(article_id)}
        serializer = CommentCreateSerializer(data=payload)
        serializer.is_valid(raise_exception=True)

        parent = None
        parent_id = serializer.validated_data.get("parent_id")
        if parent_id:
            parent = get_object_or_404(
                Comment.objects.select_related("parent__parent"),
                pk=parent_id,
                article_id=article_id,
            )
            if parent.status != Comment.Status.APPROUVE:
                return Response(
                    {
                        "error": {
                            "code": "parent_non_approuve",
                            "message": "Impossible de répondre à un commentaire qui n'est pas encore approuvé.",
                            "details": None,
                            "status_code": 400,
                        }
                    },
                    status=400,
                )
            # Profondeur : racine = 0, réponse = 1, sous-réponse = 2 ; niveau >= 3 refusé
            if parent.parent_id is not None and parent.parent.parent_id is not None:
                return Response(
                    {
                        "error": {
                            "code": "profondeur_maximale",
                            "message": "Les réponses aux commentaires sont limitées à deux niveaux.",
                            "details": None,
                            "status_code": 400,
                        }
                    },
                    status=400,
                )

        user = request.user
        if Comment.objects.filter(author=user, is_blocked_user=True).exists():
            return Response(
                {
                    "error": {
                        "code": "compte_restreint",
                        "message": "Votre compte ne peut plus publier de commentaires.",
                        "details": None,
                        "status_code": 403,
                    }
                },
                status=403,
            )

        is_subscriber = Subscription.objects.filter(user=user, is_active=True).exists()
        badge = "Abonné" if is_subscriber else ""
        # Les abonnés et membres rédaction sont publiés en statut approuvé, sinon en attente de modération
        initial_status = (
            Comment.Status.APPROUVE
            if (is_subscriber or user.role != "lecteur")
            else Comment.Status.EN_ATTENTE
        )
        article = get_object_or_404(Article, pk=article_id, status=Article.Status.PUBLIE)
        comment = Comment.objects.create(
            article=article,
            author=user,
            author_name=user.full_name,
            author_badge=badge,
            parent=parent,
            content=serializer.validated_data["content"],
            status=initial_status,
        )
        return Response(CommentSerializer(comment).data, status=status.HTTP_201_CREATED)


class CommentVoteView(APIView):
    permission_classes = [AllowAny]

    @transaction.atomic
    def post(self, request, comment_id):
        comment = get_object_or_404(Comment, pk=comment_id)
        direction = request.data.get("direction")
        if direction not in ("up", "down"):
            return Response(
                {
                    "error": {
                        "code": "direction_invalide",
                        "message": "La direction du vote doit être 'up' ou 'down'.",
                        "details": None,
                        "status_code": 400,
                    }
                },
                status=400,
            )

        user = request.user if request.user.is_authenticated else None
        fingerprint = "" if user else compute_client_fingerprint(request)
        if CommentVote.objects.filter(
            comment=comment, user=user, fingerprint_hash=fingerprint
        ).exists():
            return Response(
                {
                    "error": {
                        "code": "deja_vote",
                        "message": "Vous avez déjà évalué ce commentaire.",
                        "details": None,
                        "status_code": 409,
                    }
                },
                status=409,
            )

        CommentVote.objects.create(
            comment=comment, user=user, fingerprint_hash=fingerprint, direction=direction
        )
        if direction == "up":
            Comment.objects.filter(pk=comment.pk).update(helpful_count=F("helpful_count") + 1)
        else:
            Comment.objects.filter(pk=comment.pk).update(not_helpful_count=F("not_helpful_count") + 1)
        comment.refresh_from_db()
        return Response(CommentSerializer(comment).data)


class CommentReportView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [CommentRateThrottle]

    def post(self, request, comment_id):
        comment = get_object_or_404(Comment, pk=comment_id)
        comment.status = Comment.Status.SIGNALE
        comment.save(update_fields=["status"])
        return Response({"message": "Commentaire signalé à l'équipe de modération."})


class NewsletterSubscribeView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [NewsletterRateThrottle]

    @transaction.atomic
    def post(self, request):
        serializer = NewsletterSubscribeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]
        topic_ids = serializer.validated_data["topic_ids"] or ["nl-matinale"]

        sub, _ = NewsletterSubscriber.objects.get_or_create(email=email)
        valid_topics = NewsletterTopic.objects.filter(id__in=topic_ids)
        if valid_topics.exists():
            sub.topics.add(*valid_topics)
        send_newsletter_double_optin_email.delay(sub.email, sub.confirm_token, sub.unsubscribe_token)
        return Response(
            {
                "message": "Votre demande a été enregistrée. Vérifiez votre courriel pour confirmer (double opt-in).",
                "is_confirmed": sub.is_confirmed,
            },
            status=status.HTTP_201_CREATED,
        )


class NewsletterConfirmView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        token = str(request.data.get("token", "")).strip()
        sub = NewsletterSubscriber.objects.filter(confirm_token=token).first()
        if not sub:
            return Response(
                {
                    "error": {
                        "code": "jeton_invalide",
                        "message": "Lien de confirmation newsletter invalide.",
                        "details": None,
                        "status_code": 400,
                    }
                },
                status=400,
            )
        if not sub.is_confirmed:
            sub.is_confirmed = True
            sub.confirmed_at = timezone.now()
            sub.save(update_fields=["is_confirmed", "confirmed_at"])
            for topic in sub.topics.all():
                NewsletterTopic.objects.filter(pk=topic.pk).update(
                    subscriber_count=F("subscriber_count") + 1
                )
        return Response({"message": "Inscription aux newsletters confirmée."})


class NewsletterUnsubscribeView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        token = str(request.data.get("token", "")).strip()
        sub = NewsletterSubscriber.objects.filter(unsubscribe_token=token).first()
        if not sub:
            return Response(
                {
                    "error": {
                        "code": "jeton_invalide",
                        "message": "Lien de désinscription invalide.",
                        "details": None,
                        "status_code": 400,
                    }
                },
                status=400,
            )
        sub.delete()
        return Response({"message": "Vous êtes désinscrit de nos lettres d'information."})


class ReaderNewsletterToggleView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        sub = NewsletterSubscriber.objects.filter(email__iexact=request.user.email).first()
        topic_ids = list(sub.topics.values_list("id", flat=True)) if sub else []
        return Response({"topic_ids": topic_ids, "is_confirmed": bool(sub and sub.is_confirmed)})

    def post(self, request):
        topic_id = request.data.get("topic_id")
        topic = get_object_or_404(NewsletterTopic, pk=topic_id)
        sub, _ = NewsletterSubscriber.objects.get_or_create(
            email=request.user.email.lower(),
            defaults={"is_confirmed": True, "confirmed_at": timezone.now()},
        )
        if sub.topics.filter(pk=topic.pk).exists():
            sub.topics.remove(topic)
            subscribed = False
        else:
            sub.topics.add(topic)
            subscribed = True
        return Response(
            {
                "subscribed": subscribed,
                "topic_ids": list(sub.topics.values_list("id", flat=True)),
            }
        )


class AnonymousTipSubmitView(APIView):
    """Dépôt de tuyau confidentiel : aucune adresse IP, User-Agent ou utilisateur n'est enregistré."""
    permission_classes = [AllowAny]
    throttle_classes = [AnonymousTipRateThrottle]

    def post(self, request):
        serializer = AnonymousTipCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if serializer.validated_data.get("website"):
            return Response(
                {
                    "id": None,
                    "message": "Votre signalement a été transmis de manière strictement anonyme à la rédaction.",
                },
                status=status.HTTP_201_CREATED,
            )
        tip = serializer.save()
        return Response(
            {
                "id": str(tip.id),
                "message": "Votre signalement a été transmis de manière strictement anonyme à la rédaction.",
            },
            status=status.HTTP_201_CREATED,
        )


class PublicContactView(APIView):
    """Courrier des lecteurs (non anonyme), stocké séparément des tuyaux anonymes."""
    permission_classes = [AllowAny]
    throttle_classes = [InquiryRateThrottle]

    def post(self, request):
        serializer = ContactMessageCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if serializer.validated_data.get("website"):
            return Response(
                {
                    "id": None,
                    "message": "Votre message a bien été envoyé à la rédaction.",
                },
                status=status.HTTP_201_CREATED,
            )
        msg = ContactMessage.objects.create(
            sender_name=serializer.validated_data["sender_name"],
            sender_email=serializer.validated_data["sender_email"],
            subject=serializer.validated_data["subject"],
            message=serializer.validated_data["message"],
        )
        return Response(
            {
                "id": str(msg.id),
                "message": "Votre message a bien été envoyé à la rédaction.",
            },
            status=status.HTTP_201_CREATED,
        )


class CmsCommentViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Comment.objects.all().order_by("-created_at")
    serializer_class = CommentSerializer
    permission_classes = [IsAuthenticated, CanModerateComments]

    @action(detail=True, methods=["post"])
    def moderate(self, request, pk=None):
        comment = self.get_object()
        new_status = request.data.get("status")
        block_user = bool(request.data.get("block_user", False))
        if new_status not in dict(Comment.Status.choices):
            return Response(
                {
                    "error": {
                        "code": "statut_invalide",
                        "message": "Statut de modération invalide.",
                        "details": None,
                        "status_code": 400,
                    }
                },
                status=400,
            )
        comment.status = new_status
        if block_user:
            comment.is_blocked_user = True
            if comment.author_id:
                Comment.objects.filter(author_id=comment.author_id).update(is_blocked_user=True)
        comment.save(update_fields=["status", "is_blocked_user"])
        log_activity(request.user, f"Modération commentaire ({new_status})", str(comment.id))
        return Response(CommentSerializer(comment).data)


class CmsPollViewSet(viewsets.ModelViewSet):
    queryset = Poll.objects.prefetch_related("options").all().order_by("-created_at")
    serializer_class = PollSerializer
    permission_classes = [IsAuthenticated, CanPublishEditorial]

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        serializer = PollCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        Poll.objects.filter(is_active=True).update(is_active=False)
        closes_at = serializer.validated_data.get("closes_at") or (
            timezone.localdate() + timedelta(days=7)
        )
        poll = Poll.objects.create(
            question=serializer.validated_data["question"],
            category=serializer.validated_data["category"],
            is_active=True,
            closes_at=closes_at,
        )
        for label in serializer.validated_data["options"]:
            PollOption.objects.create(poll=poll, label=label, votes_count=0)
        log_activity(request.user, "Création sondage", poll.question)
        return Response(PollSerializer(poll).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def toggle(self, request, pk=None):
        poll = self.get_object()
        if poll.is_active:
            poll.is_active = False
            poll.save(update_fields=["is_active"])
            log_activity(request.user, "Clôture sondage", poll.question)
        else:
            Poll.objects.filter(is_active=True).update(is_active=False)
            poll.is_active = True
            update_fields = ["is_active"]
            if poll.closes_at < timezone.localdate():
                poll.closes_at = timezone.localdate() + timedelta(days=7)
                update_fields.append("closes_at")
            poll.save(update_fields=update_fields)
            log_activity(request.user, "Activation sondage", poll.question)
        return Response(PollSerializer(poll).data)

    def perform_destroy(self, instance):
        question = instance.question
        instance.delete()
        log_activity(self.request.user, "Suppression sondage", question)


class CmsNewsletterCampaignViewSet(viewsets.ModelViewSet):
    queryset = NewsletterCampaign.objects.all().order_by("-created_at")
    serializer_class = NewsletterCampaignSerializer
    permission_classes = [IsAuthenticated, CanManageNewsletters]

    def perform_create(self, serializer):
        confirmed_count = NewsletterSubscriber.objects.filter(is_confirmed=True).count()
        campaign = serializer.save(recipients=confirmed_count)
        log_activity(self.request.user, "Création campagne newsletter", campaign.subject)
        if campaign.status == NewsletterCampaign.Status.ENVOYEE:
            dispatch_newsletter_campaign_task.delay(str(campaign.id))

    @action(detail=True, methods=["post"])
    def send_now(self, request, pk=None):
        campaign = self.get_object()
        dispatch_newsletter_campaign_task.delay(str(campaign.id))
        log_activity(request.user, "Déclenchement envoi newsletter", campaign.subject)
        return Response({"message": "Envoi de la newsletter mis en file Celery."})


class CmsAnonymousTipViewSet(viewsets.ModelViewSet):
    queryset = AnonymousTip.objects.all().order_by("-submitted_date")
    serializer_class = AnonymousTipAdminSerializer
    permission_classes = [IsAuthenticated, CanAccessCms, CanPublishEditorial]
    http_method_names = ["get", "patch", "head", "options"]


class CmsContactMessageViewSet(viewsets.ModelViewSet):
    queryset = ContactMessage.objects.all().order_by("-created_at")
    serializer_class = ContactMessageAdminSerializer
    permission_classes = [IsAuthenticated, CanModerateComments]
    http_method_names = ["get", "patch", "head", "options"]

    def perform_update(self, serializer):
        msg = serializer.save()
        log_activity(
            self.request.user,
            "Suivi courrier lecteur",
            f"{msg.subject} ({'traité' if msg.reviewed else 'en attente'})",
        )


class CmsVideoViewSet(viewsets.ModelViewSet):
    queryset = VideoItem.objects.all().order_by("-published_at")
    serializer_class = VideoItemSerializer

    def get_permissions(self):
        if self.request.method in ("GET", "HEAD", "OPTIONS"):
            return [IsAuthenticated(), CanAccessCms()]
        return [IsAuthenticated(), CanWriteEditorial()]

    def perform_create(self, serializer):
        vid = serializer.save()
        log_activity(self.request.user, "Ajout vidéo éditoriale", vid.title)

    def perform_update(self, serializer):
        vid = serializer.save()
        log_activity(self.request.user, "Mise à jour vidéo éditoriale", vid.title)

    def perform_destroy(self, instance):
        title = instance.title
        instance.delete()
        log_activity(self.request.user, "Suppression vidéo éditoriale", title)


class CmsPodcastViewSet(viewsets.ModelViewSet):
    queryset = PodcastItem.objects.all().order_by("-published_at")
    serializer_class = PodcastItemSerializer

    def get_permissions(self):
        if self.request.method in ("GET", "HEAD", "OPTIONS"):
            return [IsAuthenticated(), CanAccessCms()]
        return [IsAuthenticated(), CanWriteEditorial()]

    def perform_create(self, serializer):
        pod = serializer.save()
        log_activity(self.request.user, "Ajout épisode podcast", pod.title)

    def perform_update(self, serializer):
        pod = serializer.save()
        log_activity(self.request.user, "Mise à jour épisode podcast", pod.title)

    def perform_destroy(self, instance):
        title = instance.title
        instance.delete()
        log_activity(self.request.user, "Suppression épisode podcast", title)

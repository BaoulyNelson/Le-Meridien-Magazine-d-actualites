"""Vues API économiques : abonnements, publicités, demandes annonceurs, carrières, chiffre du jour, tâches, logs, analytics et paramètres."""
from datetime import timedelta

from django.db import transaction
from django.db.models import Count, F, ProtectedError, Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.accounts.permissions import (
    CanAccessCms,
    CanEditSettings,
    CanManageAds,
    CanManageFrontPage,
    CanManageSubscriptions,
    CanManageUsers,
    CanReviewEditorial,
    CanViewAnalytics,
)
from apps.common.throttles import InquiryRateThrottle
from apps.community.models import Comment, NewsletterSubscriber
from apps.editorial.models import Article

from .models import (
    ActivityLog,
    AdCampaign,
    AdInquiry,
    DailyAnalyticsSnapshot,
    EditorialTask,
    JobApplication,
    JobOpening,
    KeyFigure,
    SiteSettings,
    Subscription,
    SubscriptionPlan,
)
from .serializers import (
    ActivityLogSerializer,
    AdCampaignSerializer,
    AdInquiryAdminSerializer,
    AdInquiryCreateSerializer,
    DailyAnalyticsSnapshotSerializer,
    EditorialTaskSerializer,
    JobApplicationAdminSerializer,
    JobApplicationCreateSerializer,
    JobOpeningSerializer,
    KeyFigureSerializer,
    SiteSettingsSerializer,
    SubscriptionPlanSerializer,
    SubscriptionSerializer,
)
from .utils import log_activity


class PublicPlansAndSettingsView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        plans = SubscriptionPlan.objects.all()
        settings_obj, _ = SiteSettings.objects.get_or_create(id=1)
        ads = AdCampaign.objects.filter(active=True).select_related("advertiser")
        key_figure_obj, _ = KeyFigure.objects.get_or_create(id=1)
        return Response(
            {
                "plans": SubscriptionPlanSerializer(plans, many=True).data,
                "settings": SiteSettingsSerializer(settings_obj).data,
                "ads": AdCampaignSerializer(ads, many=True).data,
                "key_figure": KeyFigureSerializer(key_figure_obj).data,
            }
        )


class PublicAdInquiryView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [InquiryRateThrottle]

    def post(self, request):
        serializer = AdInquiryCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if serializer.validated_data.get("website"):
            return Response(
                {
                    "id": None,
                    "message": "Votre demande de dossier annonceur a bien été transmise à la régie.",
                },
                status=status.HTTP_201_CREATED,
            )
        inquiry = AdInquiry.objects.create(
            company=serializer.validated_data["company"],
            email=serializer.validated_data["email"],
            message=serializer.validated_data.get("message", ""),
        )
        return Response(
            {
                "id": str(inquiry.id),
                "message": "Votre demande de dossier annonceur a bien été transmise à la régie.",
            },
            status=status.HTTP_201_CREATED,
        )


class PublicCareersView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        openings = JobOpening.objects.filter(is_active=True)
        return Response({"results": JobOpeningSerializer(openings, many=True).data})


class PublicCareerApplyView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [InquiryRateThrottle]

    def post(self, request):
        serializer = JobApplicationCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if serializer.validated_data.get("website"):
            return Response(
                {
                    "id": None,
                    "message": "Votre candidature a bien été enregistrée par la direction des ressources humaines.",
                },
                status=status.HTTP_201_CREATED,
            )
        application = JobApplication.objects.create(
            opening=serializer.validated_data["opening"],
            applicant_name=serializer.validated_data["applicant_name"],
            email=serializer.validated_data["email"],
            message=serializer.validated_data["message"],
            portfolio_url=serializer.validated_data.get("portfolio_url", ""),
        )
        return Response(
            {
                "id": str(application.id),
                "message": "Votre candidature a bien été enregistrée par la direction des ressources humaines.",
            },
            status=status.HTTP_201_CREATED,
        )


class ReaderSubscribeView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request):
        plan_id = request.data.get("plan_id")
        billing_cycle = request.data.get("billing_cycle", Subscription.BillingCycle.MONTHLY)
        if billing_cycle not in (
            Subscription.BillingCycle.MONTHLY,
            Subscription.BillingCycle.ANNUAL,
        ):
            billing_cycle = Subscription.BillingCycle.MONTHLY

        if not plan_id:
            Subscription.objects.filter(user=request.user, is_active=True).update(is_active=False)
            log_activity(request.user, "Résiliation d'abonnement", request.user.email)
            return Response({"subscription_plan_id": None, "message": "Votre abonnement a été résilié."})

        plan = get_object_or_404(SubscriptionPlan, pk=plan_id)
        Subscription.objects.filter(user=request.user, is_active=True).update(is_active=False)
        days = 365 if billing_cycle == Subscription.BillingCycle.ANNUAL else 30
        sub = Subscription.objects.create(
            user=request.user,
            plan=plan,
            billing_cycle=billing_cycle,
            is_active=True,
            expires_at=timezone.now() + timedelta(days=days),
        )
        log_activity(request.user, f"Souscription formule {plan.name}", request.user.email)
        return Response(
            {
                "subscription_plan_id": plan.id,
                "subscription": SubscriptionSerializer(sub).data,
                "message": f"Abonnement « {plan.name} » activé.",
            },
            status=status.HTTP_201_CREATED,
        )


class AdClickTrackView(APIView):
    permission_classes = [AllowAny]

    def post(self, request, pk):
        updated = AdCampaign.objects.filter(pk=pk, active=True).update(clicks=F("clicks") + 1)
        if not updated:
            return Response({"ok": False}, status=404)
        return Response({"ok": True})


class CmsAdCampaignViewSet(viewsets.ModelViewSet):
    queryset = AdCampaign.objects.select_related("advertiser").all().order_by("-start_date")
    serializer_class = AdCampaignSerializer
    permission_classes = [IsAuthenticated, CanManageAds]

    def perform_create(self, serializer):
        ad = serializer.save()
        log_activity(self.request.user, "Création campagne publicitaire", ad.title)

    @action(detail=True, methods=["post"])
    def toggle(self, request, pk=None):
        ad = self.get_object()
        ad.active = not ad.active
        ad.save(update_fields=["active"])
        log_activity(
            request.user,
            f"Campagne publicitaire {'activée' if ad.active else 'mise en pause'}",
            ad.title,
        )
        return Response(AdCampaignSerializer(ad).data)


class CmsAdInquiryViewSet(viewsets.ModelViewSet):
    queryset = AdInquiry.objects.all()
    serializer_class = AdInquiryAdminSerializer
    permission_classes = [IsAuthenticated, CanManageAds]
    http_method_names = ["get", "patch", "head", "options"]

    def perform_update(self, serializer):
        inquiry = serializer.save()
        log_activity(
            self.request.user,
            "Suivi demande annonceur",
            f"{inquiry.company} ({'traitée' if inquiry.reviewed else 'en attente'})",
        )


class CmsJobOpeningViewSet(viewsets.ModelViewSet):
    queryset = JobOpening.objects.all()
    serializer_class = JobOpeningSerializer
    permission_classes = [IsAuthenticated, CanManageUsers]

    def perform_create(self, serializer):
        opening = serializer.save()
        log_activity(self.request.user, "Création offre d'emploi", opening.title)

    def perform_update(self, serializer):
        opening = serializer.save()
        log_activity(self.request.user, "Mise à jour offre d'emploi", opening.title)


class CmsJobApplicationViewSet(viewsets.ModelViewSet):
    queryset = JobApplication.objects.select_related("opening").all()
    serializer_class = JobApplicationAdminSerializer
    permission_classes = [IsAuthenticated, CanManageUsers]
    http_method_names = ["get", "patch", "head", "options"]

    def perform_update(self, serializer):
        app = serializer.save()
        log_activity(
            self.request.user,
            f"Mise à jour candidature ({app.status})",
            f"{app.applicant_name} — {app.opening.title}",
        )


class CmsKeyFigureView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [IsAuthenticated(), CanAccessCms()]
        return [IsAuthenticated(), CanManageFrontPage()]

    def get(self, request):
        obj, _ = KeyFigure.objects.get_or_create(id=1)
        return Response(KeyFigureSerializer(obj).data)

    def put(self, request):
        obj, _ = KeyFigure.objects.get_or_create(id=1)
        serializer = KeyFigureSerializer(obj, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        log_activity(request.user, "Mise à jour du chiffre du jour", obj.value_label)
        return Response(serializer.data)

    patch = put


class CmsSubscriptionPlanViewSet(viewsets.ModelViewSet):
    queryset = SubscriptionPlan.objects.all().order_by("monthly_price", "name")
    serializer_class = SubscriptionPlanSerializer
    permission_classes = [IsAuthenticated, CanManageSubscriptions]

    def perform_create(self, serializer):
        plan = serializer.save()
        log_activity(self.request.user, "Création formule d'abonnement", plan.name)

    def perform_update(self, serializer):
        plan = serializer.save()
        log_activity(self.request.user, "Mise à jour formule d'abonnement", plan.name)

    @transaction.atomic
    def destroy(self, request, *args, **kwargs):
        plan = self.get_object()
        if Subscription.objects.filter(plan=plan).exists():
            return Response(
                {
                    "error": {
                        "code": "plan_in_use",
                        "message": "Impossible de supprimer cette formule car des abonnements de lecteurs y sont rattachés. Vous pouvez toutefois la modifier.",
                        "details": None,
                        "status_code": status.HTTP_409_CONFLICT,
                    }
                },
                status=status.HTTP_409_CONFLICT,
            )
        plan_name = plan.name
        try:
            plan.delete()
        except ProtectedError:
            return Response(
                {
                    "error": {
                        "code": "plan_in_use",
                        "message": "Impossible de supprimer cette formule car des abonnements de lecteurs y sont rattachés.",
                        "details": None,
                        "status_code": status.HTTP_409_CONFLICT,
                    }
                },
                status=status.HTTP_409_CONFLICT,
            )
        log_activity(request.user, "Suppression formule d'abonnement", plan_name)
        return Response(status=status.HTTP_204_NO_CONTENT)


class CmsSubscriptionViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Subscription.objects.select_related("user", "plan").all().order_by("-started_at")
    serializer_class = SubscriptionSerializer
    permission_classes = [IsAuthenticated, CanManageSubscriptions]


class CmsTaskViewSet(viewsets.ModelViewSet):
    queryset = EditorialTask.objects.all()
    serializer_class = EditorialTaskSerializer

    def get_permissions(self):
        if self.request.method in ("GET", "HEAD", "OPTIONS") or self.action == "toggle":
            return [IsAuthenticated(), CanAccessCms()]
        return [IsAuthenticated(), CanReviewEditorial()]

    @action(detail=True, methods=["post"])
    def toggle(self, request, pk=None):
        task = self.get_object()
        task.done = not task.done
        task.save(update_fields=["done"])
        return Response(EditorialTaskSerializer(task).data)


class CmsActivityLogViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = ActivityLog.objects.all().order_by("-timestamp")[:100]
    serializer_class = ActivityLogSerializer
    permission_classes = [IsAuthenticated, CanAccessCms]


class CmsSiteSettingsView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [IsAuthenticated(), CanAccessCms()]
        return [IsAuthenticated(), CanEditSettings()]

    def get(self, request):
        obj, _ = SiteSettings.objects.get_or_create(id=1)
        return Response(SiteSettingsSerializer(obj).data)

    def put(self, request):
        obj, _ = SiteSettings.objects.get_or_create(id=1)
        serializer = SiteSettingsSerializer(obj, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        log_activity(request.user, "Mise à jour des paramètres du site", obj.magazine_name)
        return Response(serializer.data)

    patch = put


class CmsAnalyticsView(APIView):
    permission_classes = [IsAuthenticated, CanViewAnalytics]

    def get(self, request):
        published_qs = Article.objects.filter(status=Article.Status.PUBLIE)
        total_views = published_qs.aggregate(v=Sum("views"))["v"] or 0
        avg_completion = published_qs.aggregate(c=Sum("avg_read_completion"))["c"] or 0
        pub_count = published_qs.count() or 1

        by_category = list(
            published_qs.values("category__name", "category_id")
            .annotate(articles=Count("id"), views=Sum("views"))
            .order_by("-views")
        )
        top_articles = list(
            published_qs.order_by("-views").values(
                "id", "slug", "title", "category_id", "views", "avg_read_completion"
            )[:10]
        )
        snapshots = DailyAnalyticsSnapshotSerializer(
            DailyAnalyticsSnapshot.objects.order_by("date")[:14], many=True
        ).data

        return Response(
            {
                "kpis": {
                    "published_articles": published_qs.count(),
                    "draft_or_review_articles": Article.objects.exclude(
                        status=Article.Status.PUBLIE
                    ).count(),
                    "total_views": total_views,
                    "avg_read_completion": round(avg_completion / pub_count),
                    "active_subscribers": Subscription.objects.filter(is_active=True).count(),
                    "confirmed_newsletter_subscribers": NewsletterSubscriber.objects.filter(
                        is_confirmed=True
                    ).count(),
                    "pending_comments": Comment.objects.filter(
                        status__in=[Comment.Status.EN_ATTENTE, Comment.Status.SIGNALE]
                    ).count(),
                    "registered_users": User.objects.count(),
                },
                "by_category": by_category,
                "top_articles": top_articles,
                "daily_series": snapshots,
            }
        )

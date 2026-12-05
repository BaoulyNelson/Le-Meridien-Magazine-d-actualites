"""Routes URL business et paramètres."""
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    AdClickTrackView,
    CmsActivityLogViewSet,
    CmsAdCampaignViewSet,
    CmsAdInquiryViewSet,
    CmsAnalyticsView,
    CmsJobApplicationViewSet,
    CmsJobOpeningViewSet,
    CmsKeyFigureView,
    CmsSiteSettingsView,
    CmsSubscriptionPlanViewSet,
    CmsSubscriptionViewSet,
    CmsTaskViewSet,
    PublicAdInquiryView,
    PublicCareerApplyView,
    PublicCareersView,
    PublicPlansAndSettingsView,
    ReaderSubscribeView,
)

router = DefaultRouter()
router.register("ads", CmsAdCampaignViewSet, basename="cms-ads")
router.register("ad-inquiries", CmsAdInquiryViewSet, basename="cms-ad-inquiries")
router.register("job-openings", CmsJobOpeningViewSet, basename="cms-job-openings")
router.register("job-applications", CmsJobApplicationViewSet, basename="cms-job-applications")
router.register("subscription-plans", CmsSubscriptionPlanViewSet, basename="cms-subscription-plans")
router.register("subscriptions", CmsSubscriptionViewSet, basename="cms-subscriptions")
router.register("tasks", CmsTaskViewSet, basename="cms-tasks")
router.register("logs", CmsActivityLogViewSet, basename="cms-logs")

urlpatterns = [
    path("public/business/", PublicPlansAndSettingsView.as_view(), name="public-business"),
    path("public/ads/<uuid:pk>/click/", AdClickTrackView.as_view(), name="ad-click"),
    path("public/ad-inquiries/", PublicAdInquiryView.as_view(), name="public-ad-inquiries"),
    path("public/careers/", PublicCareersView.as_view(), name="public-careers"),
    path("public/careers/apply/", PublicCareerApplyView.as_view(), name="public-careers-apply"),
    path("reader/subscribe/", ReaderSubscribeView.as_view(), name="reader-subscribe"),
    path("cms/settings/", CmsSiteSettingsView.as_view(), name="cms-settings"),
    path("cms/key-figure/", CmsKeyFigureView.as_view(), name="cms-key-figure"),
    path("cms/analytics/", CmsAnalyticsView.as_view(), name="cms-analytics"),
    path("cms/", include(router.urls)),
]

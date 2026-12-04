"""Enregistrement admin Django pour l'application business."""
from django.contrib import admin

from .models import (
    ActivityLog,
    AdCampaign,
    AdInquiry,
    Advertiser,
    DailyAnalyticsSnapshot,
    EditorialTask,
    JobApplication,
    JobOpening,
    KeyFigure,
    SiteSettings,
    Subscription,
    SubscriptionPlan,
)

admin.site.register(SubscriptionPlan)
admin.site.register(Subscription)
admin.site.register(Advertiser)
admin.site.register(AdCampaign)
admin.site.register(AdInquiry)
admin.site.register(JobOpening)
admin.site.register(JobApplication)
admin.site.register(KeyFigure)
admin.site.register(EditorialTask)
admin.site.register(ActivityLog)
admin.site.register(SiteSettings)
admin.site.register(DailyAnalyticsSnapshot)

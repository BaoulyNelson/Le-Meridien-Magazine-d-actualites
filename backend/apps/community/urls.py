"""Routes communauté et multimédia."""
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    AnonymousTipSubmitView,
    ArticleCommentsView,
    CmsAnonymousTipViewSet,
    CmsCommentViewSet,
    CmsContactMessageViewSet,
    CmsNewsletterCampaignViewSet,
    CmsPodcastViewSet,
    CmsPollViewSet,
    CmsVideoViewSet,
    CommentReportView,
    CommentVoteView,
    NewsletterConfirmView,
    NewsletterSubscribeView,
    NewsletterUnsubscribeView,
    PollVoteView,
    PublicContactView,
    PublicMultimediaView,
    ReaderNewsletterToggleView,
)

router = DefaultRouter()
router.register("comments", CmsCommentViewSet, basename="cms-comments")
router.register("polls", CmsPollViewSet, basename="cms-polls")
router.register("newsletters", CmsNewsletterCampaignViewSet, basename="cms-newsletters")
router.register("tips", CmsAnonymousTipViewSet, basename="cms-tips")
router.register("contact-messages", CmsContactMessageViewSet, basename="cms-contact-messages")
router.register("videos", CmsVideoViewSet, basename="cms-videos")
router.register("podcasts", CmsPodcastViewSet, basename="cms-podcasts")

urlpatterns = [
    path("public/multimedia/", PublicMultimediaView.as_view(), name="public-multimedia"),
    path("public/polls/<uuid:poll_id>/vote/", PollVoteView.as_view(), name="poll-vote"),
    path(
        "public/articles/<uuid:article_id>/comments/",
        ArticleCommentsView.as_view(),
        name="article-comments",
    ),
    path("public/comments/<uuid:comment_id>/vote/", CommentVoteView.as_view(), name="comment-vote"),
    path(
        "public/comments/<uuid:comment_id>/report/",
        CommentReportView.as_view(),
        name="comment-report",
    ),
    path(
        "public/newsletter/subscribe/",
        NewsletterSubscribeView.as_view(),
        name="newsletter-subscribe",
    ),
    path(
        "public/newsletter/confirm/",
        NewsletterConfirmView.as_view(),
        name="newsletter-confirm",
    ),
    path(
        "public/newsletter/unsubscribe/",
        NewsletterUnsubscribeView.as_view(),
        name="newsletter-unsubscribe",
    ),
    path("public/tips/", AnonymousTipSubmitView.as_view(), name="anonymous-tip"),
    path("public/contact/", PublicContactView.as_view(), name="public-contact"),
    path(
        "reader/newsletters/",
        ReaderNewsletterToggleView.as_view(),
        name="reader-newsletters",
    ),
    path("cms/", include(router.urls)),
]

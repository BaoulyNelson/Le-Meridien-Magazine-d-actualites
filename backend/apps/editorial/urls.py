"""Routes éditoriales publiques et back-office."""
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    CmsArticleViewSet,
    CmsAuthorViewSet,
    CmsCategorySubtopicView,
    CmsCategoryViewSet,
    CmsFrontPageView,
    CmsLiveBlogViewSet,
    CmsMediaAssetViewSet,
    PublicArticleViewSet,
    PublicAuthorDetailView,
    PublicAuthorListView,
    PublicCategoryListView,
    PublicDossierListView,
    PublicFrontPageView,
    PublicLiveBlogListView,
)

public_router = DefaultRouter()
public_router.register("articles", PublicArticleViewSet, basename="public-articles")

cms_router = DefaultRouter()
cms_router.register("articles", CmsArticleViewSet, basename="cms-articles")
cms_router.register("categories", CmsCategoryViewSet, basename="cms-categories")
cms_router.register("media", CmsMediaAssetViewSet, basename="cms-media")
cms_router.register("authors", CmsAuthorViewSet, basename="cms-authors")
cms_router.register("live-blogs", CmsLiveBlogViewSet, basename="cms-live-blogs")

urlpatterns = [
    path("public/frontpage/", PublicFrontPageView.as_view(), name="public-frontpage"),
    path("public/categories/", PublicCategoryListView.as_view(), name="public-categories"),
    path("public/authors/", PublicAuthorListView.as_view(), name="public-authors"),
    path("public/authors/<str:pk>/", PublicAuthorDetailView.as_view(), name="public-author-detail"),
    path("public/dossiers/", PublicDossierListView.as_view(), name="public-dossiers"),
    path("public/live-blogs/", PublicLiveBlogListView.as_view(), name="public-live-blogs"),
    path("public/", include(public_router.urls)),
    path("cms/frontpage/", CmsFrontPageView.as_view(), name="cms-frontpage"),
    path(
        "cms/categories/<slug:slug>/subtopics/",
        CmsCategorySubtopicView.as_view(),
        name="cms-category-subtopics",
    ),
    path("cms/", include(cms_router.urls)),
]

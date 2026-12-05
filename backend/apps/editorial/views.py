"""Vues API éditoriales publiques et back-office rédactionnel (/api/v1/)."""
from django.core.cache import cache
from django.db import transaction
from django.db.models import Count, F, Prefetch, ProtectedError, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from django.utils.text import slugify
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.filters import OrderingFilter
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import ReadingHistory
from apps.accounts.permissions import (
    CanAccessCms,
    CanManageFrontPage,
    CanManageMedia,
    CanPublishEditorial,
    CanWriteEditorial,
    user_has_perm,
)
from apps.business.utils import log_activity
from apps.common.sanitization import sanitize_plain_text, validate_safe_url
from apps.common.throttles import SearchRateThrottle
from apps.common.upload_validators import validate_and_rename_upload

from .filters import ArticleFilter
from .models import (
    Article,
    ArticleRevision,
    AuthorProfile,
    Category,
    Dossier,
    FrontPageConfig,
    InternalNote,
    LiveBlog,
    LiveBlogUpdate,
    MediaAsset,
    Subtopic,
)
from .permissions import WORKFLOW_TRANSITIONS, CanManageArticleObject
from .serializers import (
    ArticleDetailSerializer,
    ArticleListSerializer,
    ArticleRevisionSerializer,
    ArticleWriteSerializer,
    AuthorProfileSerializer,
    CategorySerializer,
    DossierSerializer,
    InternalNoteSerializer,
    LiveBlogSerializer,
    LiveBlogUpdateSerializer,
    MediaAssetSerializer,
)


class PublicFrontPageView(APIView):
    """Retourne les rubriques, la composition de la Une, les articles publiés (liste sans blocs paywall), dossiers et directs."""
    permission_classes = [AllowAny]

    def get(self, request):
        cached = cache.get("public_frontpage_payload")
        if cached is not None:
            return Response(cached)

        published_dossier_articles = Prefetch(
            "articles",
            queryset=Article.objects.filter(status=Article.Status.PUBLIE).only(
                "id", "dossier_id", "status"
            ),
        )
        categories = Category.objects.prefetch_related("subtopics").all()
        authors = AuthorProfile.objects.annotate(
            published_articles_count=Count(
                "articles", filter=Q(articles__status=Article.Status.PUBLIE), distinct=True
            )
        ).all()
        dossiers = Dossier.objects.prefetch_related(published_dossier_articles).all()
        live_blogs = LiveBlog.objects.prefetch_related("updates").all()
        articles = (
            Article.objects.filter(status=Article.Status.PUBLIE)
            .select_related("author", "category")
            .prefetch_related("tags")
            .order_by("-published_at")
        )
        fp = FrontPageConfig.objects.filter(id=1).prefetch_related("sub_featured_articles").first()
        featured_id = str(fp.featured_article_id) if fp and fp.featured_article_id else None
        sub_featured_ids = (
            [str(a.id) for a in fp.sub_featured_articles.all()]
            if fp
            else []
        )

        payload = {
            "categories": CategorySerializer(categories, many=True).data,
            "authors": AuthorProfileSerializer(authors, many=True).data,
            "dossiers": DossierSerializer(dossiers, many=True).data,
            "live_blogs": LiveBlogSerializer(live_blogs, many=True).data,
            "articles": ArticleListSerializer(articles, many=True).data,
            "frontpage": {
                "featured_id": featured_id,
                "sub_featured_ids": sub_featured_ids,
            },
        }
        cache.set("public_frontpage_payload", payload, 60)
        return Response(payload)


class PublicArticleViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [AllowAny]
    lookup_field = "slug"
    filter_backends = [DjangoFilterBackend, OrderingFilter]
    filterset_class = ArticleFilter
    ordering_fields = ["published_at", "views"]
    ordering = ["-published_at"]

    def get_throttles(self):
        if self.request.query_params.get("q"):
            return [SearchRateThrottle()]
        return []

    def get_queryset(self):
        qs = (
            Article.objects.filter(status=Article.Status.PUBLIE)
            .select_related("author", "co_author", "category", "dossier")
            .prefetch_related("tags")
        )
        if self.action == "retrieve":
            qs = qs.prefetch_related("revisions", "internal_notes")
        return qs

    def get_serializer_class(self):
        if self.action == "retrieve":
            return ArticleDetailSerializer
        return ArticleListSerializer

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        Article.objects.filter(pk=instance.pk).update(views=F("views") + 1)
        instance.refresh_from_db(fields=["views"])
        if request.user and request.user.is_authenticated:
            ReadingHistory.objects.update_or_create(user=request.user, article=instance)
        serializer = self.get_serializer(instance, context={"request": request})
        return Response(serializer.data)


class PublicCategoryListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        qs = Category.objects.prefetch_related("subtopics").all()
        return Response(CategorySerializer(qs, many=True).data)


class PublicAuthorListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        authors = AuthorProfile.objects.annotate(
            published_articles_count=Count(
                "articles", filter=Q(articles__status=Article.Status.PUBLIE), distinct=True
            )
        ).all()
        return Response(AuthorProfileSerializer(authors, many=True).data)


class PublicAuthorDetailView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, pk):
        author = get_object_or_404(
            AuthorProfile.objects.annotate(
                published_articles_count=Count(
                    "articles", filter=Q(articles__status=Article.Status.PUBLIE), distinct=True
                )
            ),
            pk=pk,
        )
        articles = (
            Article.objects.filter(status=Article.Status.PUBLIE, author=author)
            .select_related("author", "category")
            .prefetch_related("tags")
        )
        return Response(
            {
                "author": AuthorProfileSerializer(author).data,
                "articles": ArticleListSerializer(articles, many=True).data,
            }
        )


class PublicDossierListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        qs = Dossier.objects.prefetch_related(
            Prefetch(
                "articles",
                queryset=Article.objects.filter(status=Article.Status.PUBLIE).only(
                    "id", "dossier_id", "status"
                ),
            )
        ).all()
        return Response(DossierSerializer(qs, many=True).data)


class PublicLiveBlogListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        qs = LiveBlog.objects.prefetch_related("updates").all()
        return Response(LiveBlogSerializer(qs, many=True).data)


class CmsArticleViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated, CanAccessCms, CanManageArticleObject]
    filter_backends = [DjangoFilterBackend, OrderingFilter]
    filterset_class = ArticleFilter
    ordering_fields = ["updated_at", "published_at", "views"]
    ordering = ["-updated_at"]

    def get_queryset(self):
        return (
            Article.objects.all()
            .select_related("author", "co_author", "category", "dossier")
            .prefetch_related("tags", "revisions", "internal_notes")
        )

    def get_serializer_class(self):
        if self.action in ("create", "update", "partial_update"):
            return ArticleWriteSerializer
        if self.action == "retrieve":
            return ArticleDetailSerializer
        return ArticleDetailSerializer

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = self.get_serializer(instance, context={"request": request})
        response = Response(serializer.data)
        response["ETag"] = f'"{instance.version}"'
        return response

    def perform_create(self, serializer):
        article = serializer.save()
        log_activity(self.request.user, "Création d'article", article.title)
        cache.delete("public_frontpage_payload")

    def perform_update(self, serializer):
        article = serializer.save()
        log_activity(self.request.user, "Modification d'article", article.title)
        cache.delete("public_frontpage_payload")

    def perform_destroy(self, instance):
        title = instance.title
        instance.delete()
        log_activity(self.request.user, "Suppression d'article", title)
        cache.delete("public_frontpage_payload")

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def workflow(self, request, pk=None):
        article = self.get_object()
        target_status = request.data.get("status")
        if target_status not in dict(Article.Status.choices):
            return Response(
                {
                    "error": {
                        "code": "statut_invalide",
                        "message": "Statut éditorial inconnu.",
                        "details": None,
                        "status_code": 400,
                    }
                },
                status=400,
            )

        if target_status == article.status:
            return Response(ArticleDetailSerializer(article, context={"request": request}).data)

        allowed_roles = WORKFLOW_TRANSITIONS.get((article.status, target_status), set())
        if not (request.user.is_superuser or request.user.role in allowed_roles):
            return Response(
                {
                    "error": {
                        "code": "transition_refusee",
                        "message": (
                            f"Transition « {article.status} → {target_status} » non autorisée "
                            f"pour votre rôle ({request.user.get_role_display()})."
                        ),
                        "details": None,
                        "status_code": status.HTTP_403_FORBIDDEN,
                    }
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        article.status = target_status
        if target_status == Article.Status.PROGRAMME:
            raw_sched = request.data.get("scheduled_for")
            dt = parse_datetime(raw_sched) if raw_sched else None
            if not dt:
                return Response(
                    {
                        "error": {
                            "code": "date_manquante",
                            "message": "Veuillez fournir une date ISO valide pour la publication programmée.",
                            "details": None,
                            "status_code": 400,
                        }
                    },
                    status=400,
                )
            article.scheduled_for = dt
        elif target_status == Article.Status.PUBLIE:
            article.published_at = timezone.now()
            article.scheduled_for = None
        else:
            article.scheduled_for = None

        article.version += 1
        article.save()
        ArticleRevision.objects.create(
            article=article,
            version_number=article.version,
            author_name=request.user.full_name,
            note=f"Transition workflow vers {article.get_status_display()}",
            title=article.title,
            deck=article.deck,
            blocks=article.blocks,
        )
        log_activity(
            request.user,
            f"Transition workflow ({article.get_status_display()})",
            article.title,
        )
        cache.delete("public_frontpage_payload")
        return Response(ArticleDetailSerializer(article, context={"request": request}).data)

    @action(detail=True, methods=["post"])
    def notes(self, request, pk=None):
        article = self.get_object()
        text = sanitize_plain_text(str(request.data.get("text", "")))
        if not text:
            return Response(
                {
                    "error": {
                        "code": "note_vide",
                        "message": "Le texte de la note interne est requis.",
                        "details": None,
                        "status_code": 400,
                    }
                },
                status=400,
            )
        note = InternalNote.objects.create(
            article=article,
            author_name=request.user.full_name,
            role_label=request.user.get_role_display(),
            text=text,
        )
        return Response(InternalNoteSerializer(note).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["get"])
    def revisions(self, request, pk=None):
        article = self.get_object()
        return Response(ArticleRevisionSerializer(article.revisions.all(), many=True).data)


class CmsMediaAssetViewSet(viewsets.ModelViewSet):
    queryset = MediaAsset.objects.all().order_by("-uploaded_at")
    serializer_class = MediaAssetSerializer
    permission_classes = [IsAuthenticated, CanManageMedia]

    def create(self, request, *args, **kwargs):
        title = sanitize_plain_text(str(request.data.get("title", "")))
        asset_type = str(request.data.get("asset_type", "auto")).strip().lower() or "auto"
        caption = sanitize_plain_text(str(request.data.get("caption", "")))
        credit = sanitize_plain_text(str(request.data.get("credit", ""))) or request.user.full_name
        crop_focus = str(request.data.get("crop_focus", "center"))
        if crop_focus not in ("center", "top", "bottom"):
            crop_focus = "center"

        uploaded_file = request.FILES.get("file")
        if uploaded_file is not None:
            _, real_mime, resolved_type, original_filename, file_size = validate_and_rename_upload(
                uploaded_file, asset_type
            )
            asset = MediaAsset.objects.create(
                title=title or original_filename,
                asset_type=resolved_type,
                file=uploaded_file,
                mime_type=real_mime,
                original_filename=original_filename,
                file_size=file_size,
                caption=caption,
                credit=credit,
                crop_focus=crop_focus,
                uploaded_by=request.user,
            )
        else:
            external_url = validate_safe_url(str(request.data.get("external_url", "")))
            if not external_url:
                return Response(
                    {
                        "error": {
                            "code": "fichier_manquant",
                            "message": "Veuillez téléverser un fichier ou fournir une URL valide.",
                            "details": None,
                            "status_code": 400,
                        }
                    },
                    status=400,
                )
            resolved_ext_type = asset_type
            if resolved_ext_type not in {"image", "video", "audio", "document"}:
                lower_url = external_url.lower().split("?")[0]
                if lower_url.endswith((".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif")):
                    resolved_ext_type = "image"
                elif lower_url.endswith((".mp4", ".webm", ".mov")):
                    resolved_ext_type = "video"
                elif lower_url.endswith((".mp3", ".m4a", ".ogg", ".wav")):
                    resolved_ext_type = "audio"
                else:
                    resolved_ext_type = "document"
            asset = MediaAsset.objects.create(
                title=title or "Ressource externe",
                asset_type=resolved_ext_type,
                external_url=external_url,
                caption=caption,
                credit=credit,
                crop_focus=crop_focus,
                uploaded_by=request.user,
            )
        log_activity(request.user, "Ajout média", asset.title)
        return Response(MediaAssetSerializer(asset).data, status=status.HTTP_201_CREATED)

    def perform_destroy(self, instance):
        title = instance.title
        if instance.file:
            instance.file.delete(save=False)
        instance.delete()
        log_activity(self.request.user, "Suppression média", title)


class CmsFrontPageView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [IsAuthenticated(), CanAccessCms()]
        return [IsAuthenticated(), CanManageFrontPage()]

    def get(self, request):
        fp, _ = FrontPageConfig.objects.get_or_create(id=1)
        return Response(
            {
                "featured_id": str(fp.featured_article_id) if fp.featured_article_id else None,
                "sub_featured_ids": [
                    str(pk) for pk in fp.sub_featured_articles.values_list("id", flat=True)
                ],
            }
        )

    @transaction.atomic
    def put(self, request):
        featured_id = request.data.get("featured_id")
        sub_featured_ids = request.data.get("sub_featured_ids") or []
        featured = get_object_or_404(Article, pk=featured_id)
        sub_qs = Article.objects.filter(pk__in=sub_featured_ids)

        Article.objects.update(is_featured=False, is_sub_featured=False)
        Article.objects.filter(pk=featured.pk).update(is_featured=True)
        sub_qs.update(is_sub_featured=True)

        fp, _ = FrontPageConfig.objects.get_or_create(id=1)
        fp.featured_article = featured
        fp.updated_by = request.user
        fp.save()
        fp.sub_featured_articles.set(sub_qs)

        log_activity(request.user, "Réorganisation de la Une", featured.title)
        cache.delete("public_frontpage_payload")
        return Response(
            {
                "featured_id": str(featured.id),
                "sub_featured_ids": [str(a.id) for a in sub_qs],
                "message": "Composition de la Une enregistrée.",
            }
        )


class CmsCategoryViewSet(viewsets.ModelViewSet):
    queryset = Category.objects.prefetch_related("subtopics").all()
    serializer_class = CategorySerializer
    lookup_field = "slug"

    def get_permissions(self):
        if self.request.method in ("GET", "HEAD", "OPTIONS"):
            return [IsAuthenticated(), CanAccessCms()]
        return [IsAuthenticated(), CanPublishEditorial()]

    def perform_create(self, serializer):
        category = serializer.save()
        log_activity(self.request.user, "Création de rubrique", category.name)
        cache.delete("public_frontpage_payload")

    def perform_update(self, serializer):
        category = serializer.save()
        log_activity(self.request.user, "Modification de rubrique", category.name)
        cache.delete("public_frontpage_payload")

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        cat_name = instance.name
        try:
            instance.delete()
        except ProtectedError:
            return Response(
                {
                    "error": {
                        "code": "rubrique_utilisee",
                        "message": (
                            "Impossible de supprimer cette rubrique car des articles, dossiers, "
                            "directs ou contenus communautaires y sont rattachés."
                        ),
                        "details": None,
                        "status_code": status.HTTP_409_CONFLICT,
                    }
                },
                status=status.HTTP_409_CONFLICT,
            )
        log_activity(request.user, "Suppression de rubrique", cat_name)
        cache.delete("public_frontpage_payload")
        return Response(status=status.HTTP_204_NO_CONTENT)


class CmsCategorySubtopicView(APIView):
    permission_classes = [IsAuthenticated, CanPublishEditorial]

    def post(self, request, slug):
        category = get_object_or_404(Category, slug=slug)
        name = sanitize_plain_text(str(request.data.get("name", "")))
        if not name:
            return Response(
                {
                    "error": {
                        "code": "nom_requis",
                        "message": "Le nom de la sous-rubrique est obligatoire.",
                        "details": None,
                        "status_code": 400,
                    }
                },
                status=400,
            )
        Subtopic.objects.get_or_create(
            category=category,
            slug=slugify(name) or "sous-rubrique",
            defaults={"name": name},
        )
        cache.delete("public_frontpage_payload")
        return Response(CategorySerializer(category).data, status=status.HTTP_201_CREATED)


class CmsAuthorViewSet(viewsets.ModelViewSet):
    queryset = (
        AuthorProfile.objects.annotate(
            published_articles_count=Count(
                "articles", filter=Q(articles__status=Article.Status.PUBLIE), distinct=True
            )
        )
        .all()
        .order_by("name")
    )
    serializer_class = AuthorProfileSerializer

    def get_permissions(self):
        if self.request.method in ("GET", "HEAD", "OPTIONS"):
            return [IsAuthenticated(), CanAccessCms()]
        return [IsAuthenticated(), CanPublishEditorial()]

    def perform_create(self, serializer):
        author = serializer.save()
        log_activity(self.request.user, "Ajout d'un membre à la rédaction", author.name)
        cache.delete("public_frontpage_payload")


class CmsLiveBlogViewSet(viewsets.ModelViewSet):
    queryset = LiveBlog.objects.prefetch_related("updates").all()
    serializer_class = LiveBlogSerializer

    def get_permissions(self):
        if self.request.method in ("GET", "HEAD", "OPTIONS"):
            return [IsAuthenticated(), CanAccessCms()]
        if self.action == "updates":
            return [IsAuthenticated(), CanWriteEditorial()]
        return [IsAuthenticated(), CanPublishEditorial()]

    @action(detail=True, methods=["post"])
    def updates(self, request, pk=None):
        if not (user_has_perm(request.user, "can_write") or user_has_perm(request.user, "can_publish")):
            return Response(
                {
                    "error": {
                        "code": "permission_refusee",
                        "message": "Droits insuffisants pour publier dans le fil en direct.",
                        "details": None,
                        "status_code": 403,
                    }
                },
                status=403,
            )
        live_blog = self.get_object()
        title = sanitize_plain_text(str(request.data.get("title", "")))
        content = sanitize_plain_text(str(request.data.get("content", "")))
        is_key_event = bool(request.data.get("is_key_event", False))
        if not title or not content:
            return Response(
                {
                    "error": {
                        "code": "champs_requis",
                        "message": "Titre et contenu du flash en direct requis.",
                        "details": None,
                        "status_code": 400,
                    }
                },
                status=400,
            )
        upd = LiveBlogUpdate.objects.create(
            live_blog=live_blog,
            title=title,
            content=content,
            author_name=request.user.full_name,
            is_key_event=is_key_event,
        )
        log_activity(request.user, "Flash en direct publié", title)
        cache.delete("public_frontpage_payload")
        return Response(LiveBlogUpdateSerializer(upd).data, status=status.HTTP_201_CREATED)

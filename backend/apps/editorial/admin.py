"""Enregistrement admin Django pour l'application editorial."""
from django.contrib import admin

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
    Tag,
)

admin.site.register(Category)
admin.site.register(Subtopic)
admin.site.register(Tag)
admin.site.register(AuthorProfile)
admin.site.register(MediaAsset)
admin.site.register(Dossier)
admin.site.register(Article)
admin.site.register(ArticleRevision)
admin.site.register(InternalNote)
admin.site.register(FrontPageConfig)
admin.site.register(LiveBlog)
admin.site.register(LiveBlogUpdate)

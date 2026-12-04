"""Enregistrement admin Django pour l'application community."""
from django.contrib import admin

from .models import (
    AnonymousTip,
    Comment,
    ContactMessage,
    EventItem,
    GalleryPhoto,
    NewsletterCampaign,
    NewsletterSubscriber,
    NewsletterTopic,
    PhotoGallery,
    PodcastItem,
    Poll,
    PollOption,
    VideoItem,
)

admin.site.register(VideoItem)
admin.site.register(PodcastItem)
admin.site.register(PhotoGallery)
admin.site.register(GalleryPhoto)
admin.site.register(Poll)
admin.site.register(PollOption)
admin.site.register(Comment)
admin.site.register(EventItem)
admin.site.register(NewsletterTopic)
admin.site.register(NewsletterSubscriber)
admin.site.register(NewsletterCampaign)
admin.site.register(AnonymousTip)
admin.site.register(ContactMessage)

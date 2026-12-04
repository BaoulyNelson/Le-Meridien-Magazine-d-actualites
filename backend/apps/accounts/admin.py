from django.contrib import admin
from .models import ComptesSociaux, Favorite, ReaderPreference, ReadingHistory, User

admin.site.register(User)
admin.site.register(ComptesSociaux)
admin.site.register(ReaderPreference)
admin.site.register(Favorite)
admin.site.register(ReadingHistory)

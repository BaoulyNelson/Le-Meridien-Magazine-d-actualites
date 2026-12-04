"""Filtres avancés pour la recherche et les rubriques (django-filter)."""
from datetime import timedelta

from django.db.models import Q
from django.utils import timezone
import django_filters

from .models import Article


class ArticleFilter(django_filters.FilterSet):
    category = django_filters.CharFilter(field_name="category__slug")
    subtopic = django_filters.CharFilter(field_name="subtopic", lookup_expr="iexact")
    badge = django_filters.CharFilter(field_name="badge")
    author = django_filters.CharFilter(method="filter_author")
    tag = django_filters.CharFilter(field_name="tags__name", lookup_expr="iexact")
    period = django_filters.CharFilter(method="filter_period")
    status = django_filters.CharFilter(field_name="status")
    q = django_filters.CharFilter(method="filter_q")

    class Meta:
        model = Article
        fields = ["category", "subtopic", "badge", "author", "tag", "period", "status", "q"]

    def filter_author(self, queryset, name, value):
        return queryset.filter(Q(author_id=value) | Q(co_author_id=value))

    def filter_period(self, queryset, name, value):
        now = timezone.now()
        if value == "week":
            return queryset.filter(published_at__gte=now - timedelta(days=7))
        if value == "month":
            return queryset.filter(published_at__gte=now - timedelta(days=30))
        return queryset

    def filter_q(self, queryset, name, value):
        term = (value or "").strip()
        if not term:
            return queryset
        return queryset.filter(
            Q(title__icontains=term)
            | Q(deck__icontains=term)
            | Q(tags__name__icontains=term)
            | Q(author__name__icontains=term)
        ).distinct()

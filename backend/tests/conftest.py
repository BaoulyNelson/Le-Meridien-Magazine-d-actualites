"""Fixtures pytest isolées (mots de passe générés dynamiquement, cache nettoyé, client avec CSRF)."""
import secrets

from django.core.cache import cache
import pytest
from rest_framework.test import APIClient

from apps.accounts.models import User, UserRole
from apps.editorial.models import Article, AuthorProfile, Category


@pytest.fixture(autouse=True)
def clear_django_cache():
    cache.clear()
    yield
    cache.clear()


@pytest.fixture
def strong_password():
    return f"MrD-aA{secrets.token_urlsafe(12)}!9z"


@pytest.fixture
def user_factory(db, strong_password):
    def create_user(email: str, role: str = UserRole.LECTEUR, full_name: str = "Testeur", **kwargs):
        email_verified = kwargs.pop("email_verified", True)
        return User.objects.create_user(
            email=email,
            password=strong_password,
            full_name=full_name,
            role=role,
            email_verified=email_verified,
            **kwargs,
        )

    return create_user


@pytest.fixture
def csrf_client(db):
    return APIClient(enforce_csrf_checks=True)


@pytest.fixture
def login_as(csrf_client, strong_password):
    def _login(user: User):
        csrf_res = csrf_client.get("/api/v1/auth/csrf/")
        csrf_token = csrf_res.cookies["csrftoken"].value
        res = csrf_client.post(
            "/api/v1/auth/login/",
            {"email": user.email, "password": strong_password},
            format="json",
            HTTP_X_CSRFTOKEN=csrf_token,
        )
        assert res.status_code == 200
        csrf_client.credentials(HTTP_X_CSRFTOKEN=csrf_client.cookies["csrftoken"].value)
        return csrf_client

    return _login


@pytest.fixture
def base_editorial(db, user_factory):
    cat = Category.objects.create(slug="politique", name="Politique", description="Desc")
    j_user1 = user_factory("j1@lemeridien.demo", UserRole.JOURNALISTE, "Journaliste Un")
    j_user2 = user_factory("j2@lemeridien.demo", UserRole.JOURNALISTE, "Journaliste Deux")
    author1 = AuthorProfile.objects.create(
        id="j-1", user=j_user1, name="Journaliste Un", role_title="Reporter", bio="Bio", initials="JU", beat=cat, email=j_user1.email
    )
    author2 = AuthorProfile.objects.create(
        id="j-2", user=j_user2, name="Journaliste Deux", role_title="Reporter", bio="Bio", initials="JD", beat=cat, email=j_user2.email
    )
    blocks = [
        {"id": "b1", "type": "paragraph", "text": "Premier paragraphe public."},
        {"id": "b2", "type": "subheading", "text": "Sous-titre public"},
        {"id": "b3", "type": "paragraph", "text": "Contenu réservé aux abonnés."},
        {"id": "b4", "type": "paragraph", "text": "Conclusion réservée aux abonnés."},
    ]
    free_art = Article.objects.create(
        slug="article-libre",
        kicker="Politique",
        title="Article gratuit",
        deck="Chapô libre",
        category=cat,
        status=Article.Status.PUBLIE,
        author=author1,
        created_by=j_user1,
        is_premium=False,
        blocks=blocks,
    )
    premium_art = Article.objects.create(
        slug="article-abonne",
        kicker="Enquête",
        title="Article premium",
        deck="Chapô enquête",
        category=cat,
        status=Article.Status.PUBLIE,
        author=author1,
        created_by=j_user1,
        is_premium=True,
        blocks=blocks,
    )
    return {
        "category": cat,
        "j_user1": j_user1,
        "j_user2": j_user2,
        "author1": author1,
        "author2": author2,
        "free_art": free_art,
        "premium_art": premium_art,
    }

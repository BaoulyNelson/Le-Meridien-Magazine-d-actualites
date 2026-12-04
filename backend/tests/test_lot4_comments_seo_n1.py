"""Tests de régression du Lot 4 : visibilité commentaires, profondeur max 2, robots.txt et absence de N+1."""
from django.core.cache import cache
from django.db import connection
from django.test.utils import CaptureQueriesContext
import pytest
from rest_framework.test import APIClient

from apps.accounts.models import UserRole
from apps.community.models import Comment
from apps.editorial.models import Article, AuthorProfile, Dossier


def _auth_client(user, password: str) -> APIClient:
    client = APIClient(enforce_csrf_checks=True)
    csrf_res = client.get("/api/v1/auth/csrf/")
    csrf_token = csrf_res.cookies["csrftoken"].value
    res = client.post(
        "/api/v1/auth/login/",
        {"email": user.email, "password": password},
        format="json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )
    assert res.status_code == 200
    client.credentials(HTTP_X_CSRFTOKEN=client.cookies["csrftoken"].value)
    return client


@pytest.mark.django_db
def test_comment_pending_visibility_for_author_only(user_factory, base_editorial, strong_password):
    article = base_editorial["free_art"]
    reader1 = user_factory("lect1@lemeridien.demo", UserRole.LECTEUR, "Lecteur Un")
    reader2 = user_factory("lect2@lemeridien.demo", UserRole.LECTEUR, "Lecteur Deux")

    c1_client = _auth_client(reader1, strong_password)
    res_post = c1_client.post(
        f"/api/v1/public/articles/{article.id}/comments/",
        {"content": "Mon commentaire en attente de modération."},
        format="json",
    )
    assert res_post.status_code == 201
    assert res_post.json()["status"] == Comment.Status.EN_ATTENTE

    # L'auteur voit son propre commentaire en attente
    res_self = c1_client.get(f"/api/v1/public/articles/{article.id}/comments/")
    assert res_self.status_code == 200
    assert len(res_self.json()) == 1
    assert res_self.json()[0]["status"] == Comment.Status.EN_ATTENTE

    # Un autre lecteur connecté ne le voit pas
    c2_client = _auth_client(reader2, strong_password)
    res_other = c2_client.get(f"/api/v1/public/articles/{article.id}/comments/")
    assert res_other.status_code == 200
    assert len(res_other.json()) == 0

    # Un visiteur anonyme ne le voit pas
    res_anon = APIClient().get(f"/api/v1/public/articles/{article.id}/comments/")
    assert res_anon.status_code == 200
    assert len(res_anon.json()) == 0


@pytest.mark.django_db
def test_comment_reply_depth_limited_to_two_levels(user_factory, base_editorial, strong_password):
    article = base_editorial["free_art"]
    # Un journaliste publie directement en statut approuvé
    j_user = base_editorial["j_user1"]
    reader = user_factory("lect-depth@lemeridien.demo", UserRole.LECTEUR, "Lecteur Profondeur")

    j_client = _auth_client(j_user, strong_password)
    r_client = _auth_client(reader, strong_password)

    # Niveau 0 (racine)
    root = j_client.post(
        f"/api/v1/public/articles/{article.id}/comments/",
        {"content": "Commentaire racine de niveau zéro."},
        format="json",
    )
    assert root.status_code == 201
    root_id = root.json()["id"]

    # Niveau 1 (réponse à racine)
    lvl1 = j_client.post(
        f"/api/v1/public/articles/{article.id}/comments/",
        {"content": "Réponse de niveau un.", "parent_id": root_id},
        format="json",
    )
    assert lvl1.status_code == 201
    lvl1_id = lvl1.json()["id"]

    # Niveau 2 (sous-réponse à niveau 1) => accepté (201)
    lvl2 = j_client.post(
        f"/api/v1/public/articles/{article.id}/comments/",
        {"content": "Sous-réponse de niveau deux acceptée.", "parent_id": lvl1_id},
        format="json",
    )
    assert lvl2.status_code == 201
    lvl2_id = lvl2.json()["id"]

    # Niveau 3 (réponse à niveau 2) => rejeté (400)
    lvl3 = j_client.post(
        f"/api/v1/public/articles/{article.id}/comments/",
        {"content": "Tentative de troisième niveau interdite.", "parent_id": lvl2_id},
        format="json",
    )
    assert lvl3.status_code == 400
    assert lvl3.json()["error"]["code"] == "profondeur_maximale"

    # Impossible de répondre à un commentaire encore en attente
    pending = r_client.post(
        f"/api/v1/public/articles/{article.id}/comments/",
        {"content": "Commentaire lecteur non encore approuvé."},
        format="json",
    )
    assert pending.status_code == 201
    pending_id = pending.json()["id"]

    reply_pending = j_client.post(
        f"/api/v1/public/articles/{article.id}/comments/",
        {"content": "Réponse à un commentaire en attente.", "parent_id": pending_id},
        format="json",
    )
    assert reply_pending.status_code == 400
    assert reply_pending.json()["error"]["code"] == "parent_non_approuve"


@pytest.mark.django_db
def test_robots_txt_endpoint():
    res = APIClient().get("/robots.txt")
    assert res.status_code == 200
    assert "text/plain" in res["Content-Type"]
    body = res.content.decode("utf-8")
    assert "User-agent: *" in body
    assert "Disallow: /redaction/" in body
    assert "Disallow: /api/" in body
    assert "Disallow: /admin/" in body
    assert "Sitemap:" in body
    assert "/sitemap.xml" in body


@pytest.mark.django_db
def test_public_endpoints_have_no_n_plus_one_queries(user_factory, base_editorial):
    cat = base_editorial["category"]
    anon = APIClient()

    def _measure_queries():
        cache.clear()
        with CaptureQueriesContext(connection) as ctx_fp:
            assert anon.get("/api/v1/public/frontpage/").status_code == 200
        with CaptureQueriesContext(connection) as ctx_au:
            assert anon.get("/api/v1/public/authors/").status_code == 200
        with CaptureQueriesContext(connection) as ctx_do:
            assert anon.get("/api/v1/public/dossiers/").status_code == 200
        return len(ctx_fp), len(ctx_au), len(ctx_do)

    # État initial (2 auteurs, 0 dossier)
    for i in range(2):
        Dossier.objects.create(
            id=f"dos-init-{i}",
            slug=f"dos-init-{i}",
            title=f"Dossier initial {i}",
            subtitle="Sous-titre",
            description="Description",
            cover_image="https://cdn.example.com/d.jpg",
            category=cat,
        )
    q_small = _measure_queries()

    # Ajout de 5 nouveaux auteurs, 5 dossiers et 5 articles publiés
    for idx in range(5):
        u = user_factory(f"n1-auth-{idx}@lemeridien.demo", UserRole.JOURNALISTE, f"Auteur {idx}")
        au = AuthorProfile.objects.create(
            id=f"n1-a-{idx}",
            user=u,
            name=f"Auteur {idx}",
            role_title="Reporter",
            bio="Bio",
            initials="AU",
            beat=cat,
            email=u.email,
        )
        dos = Dossier.objects.create(
            id=f"dos-extra-{idx}",
            slug=f"dos-extra-{idx}",
            title=f"Dossier extra {idx}",
            subtitle="Sous-titre",
            description="Description",
            cover_image="https://cdn.example.com/d2.jpg",
            category=cat,
        )
        Article.objects.create(
            slug=f"n1-article-{idx}",
            kicker="Politique",
            title=f"Article N+1 {idx}",
            deck="Chapô test N+1",
            category=cat,
            status=Article.Status.PUBLIE,
            author=au,
            created_by=u,
            dossier=dos,
            blocks=[{"id": "b1", "type": "paragraph", "text": "Texte public."}],
        )

    q_large = _measure_queries()
    assert q_large == q_small

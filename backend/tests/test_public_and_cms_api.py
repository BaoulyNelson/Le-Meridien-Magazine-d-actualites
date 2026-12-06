"""Tests API publique, recherche avancée, commentaires, RSS, sitemap et healthcheck."""


def test_public_frontpage_search_and_seo_endpoints(csrf_client, base_editorial):
    fp = csrf_client.get("/api/v1/public/frontpage/")
    assert fp.status_code == 200
    assert len(fp.data["articles"]) == 2

    search = csrf_client.get("/api/v1/public/articles/?q=gratuit&category=politique")
    assert search.status_code == 200
    assert search.data["count"] == 1
    assert search.data["results"][0]["slug"] == "article-libre"

    sitemap = csrf_client.get("/sitemap.xml")
    assert sitemap.status_code == 200
    assert "article-libre" in sitemap.content.decode("utf-8")

    rss = csrf_client.get("/rss.xml")
    assert rss.status_code == 200
    assert "Article gratuit" in rss.content.decode("utf-8")

    health = csrf_client.get("/health/")
    assert health.status_code == 200
    assert health.data["status"] == "ok"


def test_uniform_error_format_on_404(csrf_client):
    res = csrf_client.get("/api/v1/public/articles/inexistant/")
    assert res.status_code == 404
    assert "error" in res.data
    assert set(res.data["error"].keys()) == {"code", "message", "details", "status_code"}


def test_gallery_block_sanitization_and_rejection():
    import pytest
    from rest_framework.exceptions import ValidationError
    from apps.common.sanitization import sanitize_and_validate_blocks

    cleaned = sanitize_and_validate_blocks(
        [
            {
                "id": "gal-1",
                "type": "gallery",
                "title": "<b>Reportage</b> terrain",
                "images": [
                    {
                        "id": "img-1",
                        "src": "/media/uploads/photo1.jpg",
                        "caption": "<script>alert(1)</script>Légende",
                        "credit": "Photo Presse",
                    },
                    {"id": "img-empty", "src": "", "caption": "Ignorée"},
                ],
            }
        ]
    )
    assert len(cleaned) == 1
    assert cleaned[0]["type"] == "gallery"
    assert cleaned[0]["title"] == "Reportage terrain"
    assert len(cleaned[0]["images"]) == 1
    assert cleaned[0]["images"][0]["caption"] == "Légende"

    with pytest.raises(ValidationError):
        sanitize_and_validate_blocks(
            [
                {
                    "id": "gal-bad",
                    "type": "gallery",
                    "images": [{"id": "x", "src": "javascript:alert(1)"}],
                }
            ]
        )


def test_cms_polls_videos_and_podcasts_lifecycle(login_as, user_factory, csrf_client, base_editorial):
    from apps.accounts.models import UserRole

    editor = user_factory("redac_chef_media@lemeridien.demo", UserRole.REDACTEUR_EN_CHEF)
    client = login_as(editor)

    # Sondage avec 3 options -> actif en Une
    poll_res = client.post(
        "/api/v1/cms/polls/",
        {
            "question": "Faut-il étendre les transports nocturnes ?",
            "category": "politique",
            "options": ["Oui, partout", "Uniquement le week-end", "Non"],
        },
        format="json",
    )
    assert poll_res.status_code == 201
    poll_id = poll_res.data["id"]
    assert poll_res.data["is_active"] is True
    assert len(poll_res.data["options"]) == 3

    pub = csrf_client.get("/api/v1/public/multimedia/")
    assert pub.status_code == 200
    assert any(p["id"] == poll_id and p["is_active"] for p in pub.data["polls"])

    # Clôture puis réactivation via toggle
    off_res = client.post(f"/api/v1/cms/polls/{poll_id}/toggle/")
    assert off_res.status_code == 200
    assert off_res.data["is_active"] is False

    on_res = client.post(f"/api/v1/cms/polls/{poll_id}/toggle/")
    assert on_res.status_code == 200
    assert on_res.data["is_active"] is True

    # Création & suppression vidéo et podcast
    vid_res = client.post(
        "/api/v1/cms/videos/",
        {
            "title": "Reportage portuaire",
            "category": "politique",
            "duration": "03:45",
            "thumbnail": "/media/uploads/thumb.jpg",
            "video_url": "/media/uploads/clip.mp4",
            "summary": "Immersion.",
            "author_name": "Rédaction",
        },
        format="json",
    )
    assert vid_res.status_code == 201
    assert client.delete(f"/api/v1/cms/videos/{vid_res.data['id']}/").status_code == 204

    pod_res = client.post(
        "/api/v1/cms/podcasts/",
        {
            "title": "Épisode spécial énergie",
            "series": "La Matinale",
            "episode_number": 42,
            "duration_seconds": 900,
            "duration_label": "15 min",
            "cover_image": "/media/uploads/cover.jpg",
            "audio_url": "/media/uploads/ep42.mp3",
            "host_name": "Rédaction",
            "summary": "Entretien.",
        },
        format="json",
    )
    assert pod_res.status_code == 201
    assert client.delete(f"/api/v1/cms/podcasts/{pod_res.data['id']}/").status_code == 204
    assert client.delete(f"/api/v1/cms/polls/{poll_id}/").status_code == 204


def test_cms_subscription_plans_dynamic_crud_and_permissions(login_as, user_factory, csrf_client):
    from apps.accounts.models import UserRole

    reader = user_factory("lecteur_plans@lemeridien.demo", UserRole.LECTEUR)
    reader_client = login_as(reader)
    denied = reader_client.post(
        "/api/v1/cms/subscription-plans/",
        {
            "name": "Test Interdit",
            "tagline": "Non autorisé",
            "monthly_price": 5,
            "annual_price": 50,
            "features": ["Accès"],
        },
        format="json",
    )
    assert denied.status_code == 403

    admin = user_factory("admin_plans@lemeridien.demo", UserRole.ADMINISTRATEUR)
    admin_client = login_as(admin)

    # Validation prix négatif rejetée
    bad = admin_client.post(
        "/api/v1/cms/subscription-plans/",
        {
            "name": "Tarif invalide",
            "monthly_price": -2,
            "annual_price": 10,
            "features": [],
        },
        format="json",
    )
    assert bad.status_code == 400

    # Création dynamique avec nettoyage nh3
    created = admin_client.post(
        "/api/v1/cms/subscription-plans/",
        {
            "name": "<script>x</script>Formule Étudiante",
            "tagline": "<b>Accès campus</b> complet",
            "monthly_price": 3.5,
            "annual_price": 35,
            "features": ["Accès illimité", "<i>Archives</i> 10 ans", ""],
            "highlighted": True,
        },
        format="json",
    )
    assert created.status_code == 201
    plan_id = created.data["id"]
    assert created.data["name"] == "Formule Étudiante"
    assert created.data["tagline"] == "Accès campus complet"
    assert created.data["features"] == ["Accès illimité", "Archives 10 ans"]
    assert created.data["highlighted"] is True

    # Visible sur l'endpoint public
    pub = csrf_client.get("/api/v1/public/business/")
    assert pub.status_code == 200
    assert any(p["id"] == plan_id and p["monthly_price"] == 3.5 for p in pub.data["plans"])

    # Modification dynamique (montant HTG > 10 000 pris en charge)
    patched = admin_client.patch(
        f"/api/v1/cms/subscription-plans/{plan_id}/",
        {"monthly_price": 1500, "annual_price": 15000, "highlighted": False},
        format="json",
    )
    assert patched.status_code == 200
    assert patched.data["monthly_price"] == 1500
    assert patched.data["annual_price"] == 15000
    assert patched.data["highlighted"] is False

    # Souscription d'un lecteur bloque la suppression (409)
    sub_res = reader_client.post(
        "/api/v1/reader/subscribe/",
        {"plan_id": plan_id, "billing_cycle": "monthly"},
        format="json",
    )
    assert sub_res.status_code == 201

    conflict = admin_client.delete(f"/api/v1/cms/subscription-plans/{plan_id}/")
    assert conflict.status_code == 409
    assert conflict.data["error"]["code"] == "plan_in_use"

    # Suppression d'une formule inutilisée autorisée (204)
    unused = admin_client.post(
        "/api/v1/cms/subscription-plans/",
        {
            "name": "Pass Éphémère",
            "tagline": "Sans lecteur",
            "monthly_price": 2,
            "annual_price": 20,
            "features": ["Lecture"],
        },
        format="json",
    )
    assert unused.status_code == 201
    assert admin_client.delete(f"/api/v1/cms/subscription-plans/{unused.data['id']}/").status_code == 204


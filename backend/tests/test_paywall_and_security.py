"""Tests de sécurité : mur d'abonnement serveur, XSS nh3, MIME upload, anonymat tuyau, RGPD et sondage."""
from django.core.files.uploadedfile import SimpleUploadedFile

from apps.accounts.models import UserRole
from apps.business.models import Subscription, SubscriptionPlan
from apps.community.models import AnonymousTip, Poll, PollOption


def test_paywall_enforced_server_side(csrf_client, user_factory, login_as, base_editorial):
    slug = base_editorial["premium_art"].slug
    # 1. Visiteur anonyme : uniquement 2 blocs + is_paywalled=True
    anon_res = csrf_client.get(f"/api/v1/public/articles/{slug}/")
    assert anon_res.status_code == 200
    assert anon_res.data["is_paywalled"] is True
    assert len(anon_res.data["blocks"]) == 2

    # 2. Lecteur connecté sans abonnement : toujours paywalled
    reader = user_factory("free_reader@lemeridien.demo", UserRole.LECTEUR)
    r_client = login_as(reader)
    free_res = r_client.get(f"/api/v1/public/articles/{slug}/")
    assert free_res.data["is_paywalled"] is True
    assert len(free_res.data["blocks"]) == 2

    # 3. Lecteur abonné : accès intégral aux 4 blocs
    plan = SubscriptionPlan.objects.create(
        id="plan-test", name="Essentiel", tagline="Test", monthly_price=4, annual_price=39, features=[]
    )
    Subscription.objects.create(user=reader, plan=plan, is_active=True)
    sub_res = r_client.get(f"/api/v1/public/articles/{slug}/")
    assert sub_res.data["is_paywalled"] is False
    assert len(sub_res.data["blocks"]) == 4


def test_xss_stripped_from_blocks_and_comments(login_as, user_factory, base_editorial):
    j1 = base_editorial["j_user1"]
    client = login_as(j1)
    res = client.post(
        "/api/v1/cms/articles/",
        {
            "kicker": "<b>Test</b>",
            "title": "<script>alert(1)</script>Titre Propre",
            "deck": "Chapô <img src=x onerror=alert(1)>",
            "category": "politique",
            "author_id": "j-1",
            "blocks": [{"id": "b1", "type": "paragraph", "text": "<script>steal()</script>Texte sûr"}],
        },
        format="json",
    )
    assert res.status_code == 201
    assert "<script>" not in res.data["title"]
    assert "<script>" not in res.data["blocks"][0]["text"]


def test_upload_rejects_spoofed_mime(login_as, user_factory):
    photo = user_factory("phot@lemeridien.demo", UserRole.PHOTOGRAPHE)
    client = login_as(photo)
    fake_jpg = SimpleUploadedFile("exploit.jpg", b"MZ\x90\x00not_an_image", content_type="image/jpeg")
    res = client.post(
        "/api/v1/cms/media/",
        {"title": "Faux JPEG", "asset_type": "image", "file": fake_jpg},
        format="multipart",
    )
    assert res.status_code == 400


def test_anonymous_tip_stores_no_ip_or_user(csrf_client):
    csrf_client.get("/api/v1/auth/csrf/")
    res = csrf_client.post(
        "/api/v1/public/tips/",
        {"subject": "Information importante", "message": "Dossier transmis à la rédaction de manière anonyme."},
        format="json",
        HTTP_X_CSRFTOKEN=csrf_client.cookies["csrftoken"].value,
        REMOTE_ADDR="203.0.113.45",
        HTTP_USER_AGENT="SecretBrowser/1.0",
    )
    assert res.status_code == 201
    tip = AnonymousTip.objects.first()
    field_names = {f.name for f in AnonymousTip._meta.get_fields()}
    assert "ip_address" not in field_names
    assert "user_agent" not in field_names
    assert "user" not in field_names
    assert tip.subject == "Information importante"


def test_poll_allows_single_vote_per_user(user_factory, login_as, base_editorial):
    poll = Poll.objects.create(
        question="Question test ?",
        category=base_editorial["category"],
        is_active=True,
        closes_at="2030-01-01",
    )
    opt1 = PollOption.objects.create(poll=poll, label="Option A", votes_count=0)
    opt2 = PollOption.objects.create(poll=poll, label="Option B", votes_count=0)

    reader = user_factory("voter@lemeridien.demo", UserRole.LECTEUR)
    client = login_as(reader)

    r1 = client.post(f"/api/v1/public/polls/{poll.id}/vote/", {"option_id": str(opt1.id)}, format="json")
    assert r1.status_code == 200
    r2 = client.post(f"/api/v1/public/polls/{poll.id}/vote/", {"option_id": str(opt2.id)}, format="json")
    assert r2.status_code == 409


def test_gdpr_export_and_delete(user_factory, login_as, base_editorial):
    reader = user_factory("rgpd@lemeridien.demo", UserRole.LECTEUR)
    client = login_as(reader)
    exp = client.get("/api/v1/reader/gdpr/export/")
    assert exp.status_code == 200
    assert exp.data["profile"]["email"] == reader.email

    dele = client.delete("/api/v1/reader/gdpr/delete/")
    assert dele.status_code == 200
    assert not type(reader).objects.filter(email="rgpd@lemeridien.demo").exists()


def test_chart_block_rejects_invalid_numbers_with_400(login_as, base_editorial):
    j1 = base_editorial["j_user1"]
    client = login_as(j1)

    for bad_point in [
        {"label": "2026", "value": "not-a-number"},
        {"label": "2026", "value": None},
        {"label": "2026", "value": True},
        {"label": "2026", "value": "nan"},
        {"label": "2026", "value": "inf"},
        {"label": "2026", "value": 10, "secondary": "abc"},
    ]:
        res = client.post(
            "/api/v1/cms/articles/",
            {
                "kicker": "Économie",
                "title": "Article graphique invalide",
                "deck": "Chapô test",
                "category": "politique",
                "author_id": "j-1",
                "blocks": [
                    {
                        "id": "c1",
                        "type": "chart",
                        "title": "Indice",
                        "subtitle": "Sous-titre",
                        "unit": "%",
                        "data": [bad_point],
                    }
                ],
            },
            format="json",
        )
        assert res.status_code == 400

    ok_res = client.post(
        "/api/v1/cms/articles/",
        {
            "kicker": "Économie",
            "title": "Article graphique valide",
            "deck": "Chapô test",
            "category": "politique",
            "author_id": "j-1",
            "blocks": [
                {
                    "id": "c2",
                    "type": "chart",
                    "title": "Indice",
                    "subtitle": "Sous-titre",
                    "unit": "%",
                    "data": [{"label": "2026", "value": 42.5, "secondary": "12.25"}],
                }
            ],
        },
        format="json",
    )
    assert ok_res.status_code == 201
    assert ok_res.data["blocks"][0]["data"][0] == {
        "label": "2026",
        "value": 42.5,
        "secondary": 12.25,
    }


def test_protocol_relative_and_unsafe_urls_rejected(login_as, base_editorial):
    j1 = base_editorial["j_user1"]
    client = login_as(j1)

    for unsafe in ["//evil.example/img.jpg", "javascript:alert(1)", "data:text/html,<svg>"]:
        res = client.post(
            "/api/v1/cms/articles/",
            {
                "kicker": "Test",
                "title": "Lien dangereux",
                "deck": "Chapô",
                "category": "politique",
                "author_id": "j-1",
                "image": unsafe,
                "blocks": [
                    {
                        "id": "i1",
                        "type": "image",
                        "src": "/media/ok.jpg",
                        "caption": "Ok",
                        "credit": "CR",
                    }
                ],
            },
            format="json",
        )
        assert res.status_code == 400

        blk_res = client.post(
            "/api/v1/cms/articles/",
            {
                "kicker": "Test",
                "title": "Bloc image dangereux",
                "deck": "Chapô",
                "category": "politique",
                "author_id": "j-1",
                "blocks": [
                    {
                        "id": "i1",
                        "type": "image",
                        "src": unsafe,
                        "caption": "Bad",
                        "credit": "CR",
                    }
                ],
            },
            format="json",
        )
        assert blk_res.status_code == 400


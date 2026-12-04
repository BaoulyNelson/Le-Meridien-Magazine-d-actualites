"""Tests de régression du Lot 3 : formulaires publics réels, honeypot, RBAC CMS, médias et chiffre du jour."""
import pytest
from rest_framework.test import APIClient

from apps.accounts.models import UserRole
from apps.business.models import AdCampaign, AdInquiry, JobApplication, JobOpening, KeyFigure
from apps.community.models import AnonymousTip, ContactMessage, PodcastItem, VideoItem
from apps.editorial.models import Category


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
def test_ad_inquiries_public_honeypot_and_rbac(user_factory, strong_password):
    anon = APIClient()
    # Honeypot rempli => 201 nominal mais aucune ligne créée en base
    spam_res = anon.post(
        "/api/v1/public/ad-inquiries/",
        {
            "company": "Spam Corp",
            "email": "spam@example.com",
            "message": "Offre promotionnelle",
            "website": "https://spam.example",
        },
        format="json",
    )
    assert spam_res.status_code == 201
    assert spam_res.json()["id"] is None
    assert AdInquiry.objects.count() == 0

    # Soumission légitime
    ok_res = anon.post(
        "/api/v1/public/ad-inquiries/",
        {
            "company": "Maison Caraïbe",
            "email": "regie@maisoncaraibe.example",
            "message": "Campagne trimestre 3",
            "website": "",
        },
        format="json",
    )
    assert ok_res.status_code == 201
    inquiry_id = ok_res.json()["id"]
    assert inquiry_id is not None
    assert AdInquiry.objects.count() == 1

    # RBAC CMS : journaliste refusé (403), responsable_pub autorisé (200)
    journalist = user_factory("j-ad@lemeridien.demo", UserRole.JOURNALISTE, "Journaliste")
    pub_mgr = user_factory("pub@lemeridien.demo", UserRole.RESPONSABLE_PUB, "Régie Pub")

    j_client = _auth_client(journalist, strong_password)
    assert j_client.get("/api/v1/cms/ad-inquiries/").status_code == 403

    pub_client = _auth_client(pub_mgr, strong_password)
    list_res = pub_client.get("/api/v1/cms/ad-inquiries/")
    assert list_res.status_code == 200
    assert len(list_res.json()["results"]) == 1

    patch_res = pub_client.patch(
        f"/api/v1/cms/ad-inquiries/{inquiry_id}/",
        {"reviewed": True},
        format="json",
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["reviewed"] is True


@pytest.mark.django_db
def test_contact_vs_anonymous_tip_isolation_and_rbac(user_factory, strong_password):
    anon = APIClient()

    # Contact honeypot => aucune création
    spam_contact = anon.post(
        "/api/v1/public/contact/",
        {
            "sender_name": "Robot",
            "sender_email": "bot@example.com",
            "subject": "Promo",
            "message": "Message automatisé suffisamment long",
            "website": "http://spam.tld",
        },
        format="json",
    )
    assert spam_contact.status_code == 201
    assert ContactMessage.objects.count() == 0

    # Contact légitime
    res_contact = anon.post(
        "/api/v1/public/contact/",
        {
            "sender_name": "Claire Dupont",
            "sender_email": "claire@example.com",
            "subject": "Demande de rectification",
            "message": "Bonjour, voici une précision factuelle concernant votre dernier dossier.",
        },
        format="json",
    )
    assert res_contact.status_code == 201
    contact_id = res_contact.json()["id"]
    assert ContactMessage.objects.count() == 1
    assert AnonymousTip.objects.count() == 0

    # Tuyau anonyme : honeypot rejeté silencieusement, vrai tuyau créé isolément sans IP/user
    spam_tip = anon.post(
        "/api/v1/public/tips/",
        {
            "subject": "Test bot",
            "message": "Contenu de test suffisamment long pour passer la validation",
            "website": "https://bot.example",
        },
        format="json",
    )
    assert spam_tip.status_code == 201
    assert AnonymousTip.objects.count() == 0

    real_tip = anon.post(
        "/api/v1/public/tips/",
        {
            "subject": "Marché public suspect",
            "message": "Des pièces comptables montrent des irrégularités sur l'appel d'offres.",
        },
        format="json",
    )
    assert real_tip.status_code == 201
    assert AnonymousTip.objects.count() == 1
    assert ContactMessage.objects.count() == 1
    tip_fields = {f.name for f in AnonymousTip._meta.get_fields()}
    assert not {"ip_address", "user_agent", "author", "email", "sender_email"} & tip_fields

    # RBAC /cms/contact-messages/ : journaliste 403, modérateur 200
    journalist = user_factory("j-msg@lemeridien.demo", UserRole.JOURNALISTE, "Journaliste")
    moderator = user_factory("mod-msg@lemeridien.demo", UserRole.MODERATEUR, "Modérateur")

    assert _auth_client(journalist, strong_password).get("/api/v1/cms/contact-messages/").status_code == 403
    mod_client = _auth_client(moderator, strong_password)
    res_list = mod_client.get("/api/v1/cms/contact-messages/")
    assert res_list.status_code == 200
    assert len(res_list.json()["results"]) == 1
    res_patch = mod_client.patch(
        f"/api/v1/cms/contact-messages/{contact_id}/",
        {"reviewed": True},
        format="json",
    )
    assert res_patch.status_code == 200
    assert res_patch.json()["reviewed"] is True


@pytest.mark.django_db
def test_careers_public_validation_honeypot_and_cms_rbac(user_factory, strong_password):
    active_job = JobOpening.objects.create(
        id="job-active",
        title="Journaliste Data",
        location="Paris",
        team="Rédaction",
        contract_type="CDI",
        is_active=True,
    )
    JobOpening.objects.create(
        id="job-closed",
        title="Poste archivé",
        location="Lyon",
        team="Rédaction",
        contract_type="CDD",
        is_active=False,
    )

    anon = APIClient()
    res_openings = anon.get("/api/v1/public/careers/")
    assert res_openings.status_code == 200
    ids = [o["id"] for o in res_openings.json()["results"]]
    assert ids == ["job-active"]

    # URL dangereuse rejetée (400)
    bad_url = anon.post(
        "/api/v1/public/careers/apply/",
        {
            "opening_id": active_job.id,
            "applicant_name": "Nadia Benali",
            "email": "nadia@example.com",
            "message": "Voici ma candidature détaillée pour le poste de journaliste data.",
            "portfolio_url": "javascript:alert(1)",
        },
        format="json",
    )
    assert bad_url.status_code == 400
    assert JobApplication.objects.count() == 0

    # Honeypot => 201 sans enregistrement
    spam_apply = anon.post(
        "/api/v1/public/careers/apply/",
        {
            "opening_id": active_job.id,
            "applicant_name": "Spam",
            "email": "spam@example.com",
            "message": "Texte suffisamment long pour la validation minimale du message.",
            "portfolio_url": "https://portfolio.example.com",
            "website": "http://badbot.example",
        },
        format="json",
    )
    assert spam_apply.status_code == 201
    assert JobApplication.objects.count() == 0

    # Candidature valide
    ok_apply = anon.post(
        "/api/v1/public/careers/apply/",
        {
            "opening_id": active_job.id,
            "applicant_name": "Nadia Benali",
            "email": "nadia@example.com",
            "message": "Expérience de cinq ans en journalisme de données et visualisation.",
            "portfolio_url": "https://nadia-portfolio.example.com",
        },
        format="json",
    )
    assert ok_apply.status_code == 201
    assert JobApplication.objects.count() == 1
    app_id = ok_apply.json()["id"]

    # RBAC CMS : journaliste 403, rédacteur en chef 200
    journalist = user_factory("j-hr@lemeridien.demo", UserRole.JOURNALISTE, "Journaliste")
    chief = user_factory("chief-hr@lemeridien.demo", UserRole.REDACTEUR_EN_CHEF, "Rédac Chef")

    j_client = _auth_client(journalist, strong_password)
    assert j_client.get("/api/v1/cms/job-openings/").status_code == 403
    assert j_client.get("/api/v1/cms/job-applications/").status_code == 403

    chief_client = _auth_client(chief, strong_password)
    assert chief_client.get("/api/v1/cms/job-openings/").status_code == 200
    apps_res = chief_client.get("/api/v1/cms/job-applications/")
    assert apps_res.status_code == 200
    assert len(apps_res.json()["results"]) == 1

    status_res = chief_client.patch(
        f"/api/v1/cms/job-applications/{app_id}/",
        {"status": "en_cours"},
        format="json",
    )
    assert status_res.status_code == 200
    assert status_res.json()["status"] == "en_cours"


@pytest.mark.django_db
def test_key_figure_public_validation_and_rbac(user_factory, strong_password):
    anon = APIClient()
    pub_res = anon.get("/api/v1/public/business/")
    assert pub_res.status_code == 200
    assert "key_figure" in pub_res.json()

    journalist = user_factory("j-kf@lemeridien.demo", UserRole.JOURNALISTE, "Journaliste")
    editor = user_factory("ed-kf@lemeridien.demo", UserRole.EDITEUR, "Éditeur")

    assert (
        _auth_client(journalist, strong_password)
        .put("/api/v1/cms/key-figure/", {"value_label": "42 %"}, format="json")
        .status_code
        == 403
    )

    ed_client = _auth_client(editor, strong_password)
    bad_kf = ed_client.put(
        "/api/v1/cms/key-figure/",
        {
            "value_label": "210 GW",
            "description": "Nouvelle mesure validée.",
            "series": [{"annee": "2024", "valeur": "NaN"}],
        },
        format="json",
    )
    assert bad_kf.status_code == 400

    ok_kf = ed_client.put(
        "/api/v1/cms/key-figure/",
        {
            "value_label": "215 GW",
            "description": "Capacité installée actualisée sur le réseau.",
            "series": [{"annee": "2023", "valeur": 190}, {"annee": "2024", "valeur": 215}],
        },
        format="json",
    )
    assert ok_kf.status_code == 200
    assert KeyFigure.objects.get(id=1).value_label == "215 GW"
    assert anon.get("/api/v1/public/business/").json()["key_figure"]["value_label"] == "215 GW"


@pytest.mark.django_db
def test_ad_campaign_rejects_end_before_start(user_factory, strong_password):
    pub_mgr = user_factory("pub-date@lemeridien.demo", UserRole.RESPONSABLE_PUB, "Régie Pub")
    client = _auth_client(pub_mgr, strong_password)

    bad = client.post(
        "/api/v1/cms/ads/",
        {
            "advertiser": "Banque Atlantique",
            "title": "Campagne incohérente",
            "placement": "banniere_haut",
            "cta_label": "Découvrir",
            "tagline": "Offre de financement",
            "start_date": "2026-06-10",
            "end_date": "2026-06-01",
            "budget_eur": 3000,
            "active": True,
        },
        format="json",
    )
    assert bad.status_code == 400
    assert AdCampaign.objects.count() == 0


@pytest.mark.django_db
def test_cms_videos_and_podcasts_url_validation_and_rbac(user_factory, strong_password):
    Category.objects.get_or_create(slug="societe", defaults={"name": "Société", "description": "Société"})

    reader = user_factory("lect-media@lemeridien.demo", UserRole.LECTEUR, "Lecteur")
    photo = user_factory("photo-media@lemeridien.demo", UserRole.PHOTOGRAPHE, "Photographe")
    journalist = user_factory("journ-media@lemeridien.demo", UserRole.JOURNALISTE, "Journaliste")

    # Lecteur et photographe refusés (403)
    assert (
        _auth_client(reader, strong_password)
        .post("/api/v1/cms/videos/", {"title": "Test"}, format="json")
        .status_code
        == 403
    )
    assert (
        _auth_client(photo, strong_password)
        .post("/api/v1/cms/podcasts/", {"title": "Test"}, format="json")
        .status_code
        == 403
    )

    j_client = _auth_client(journalist, strong_password)

    # URL javascript:// refusée sur vidéo et podcast
    bad_vid = j_client.post(
        "/api/v1/cms/videos/",
        {
            "title": "Reportage dangereux",
            "category": "societe",
            "duration": "04:12",
            "thumbnail": "https://cdn.example.com/thumb.jpg",
            "video_url": "javascript:alert(1)",
            "summary": "Résumé court",
            "author_name": "Journaliste",
        },
        format="json",
    )
    assert bad_vid.status_code == 400

    bad_pod = j_client.post(
        "/api/v1/cms/podcasts/",
        {
            "title": "Épisode dangereux",
            "series": "La Matinale",
            "episode_number": 12,
            "duration_seconds": 600,
            "duration_label": "10 min",
            "cover_image": "https://cdn.example.com/cover.jpg",
            "audio_url": "javascript:alert(2)",
            "host_name": "Journaliste",
            "summary": "Résumé audio",
        },
        format="json",
    )
    assert bad_pod.status_code == 400

    # Créations valides en HTTPS
    ok_vid = j_client.post(
        "/api/v1/cms/videos/",
        {
            "title": "Reportage portuaire réel",
            "category": "societe",
            "duration": "05:30",
            "thumbnail": "https://cdn.example.com/thumb.jpg",
            "video_url": "https://cdn.example.com/reportage.mp4",
            "summary": "Analyse terrain",
            "author_name": "Journaliste",
        },
        format="json",
    )
    assert ok_vid.status_code == 201
    assert VideoItem.objects.count() == 1

    ok_pod = j_client.post(
        "/api/v1/cms/podcasts/",
        {
            "title": "Épisode spécial énergie",
            "series": "La Matinale",
            "episode_number": 15,
            "duration_seconds": 720,
            "duration_label": "12 min",
            "cover_image": "https://cdn.example.com/cover.jpg",
            "audio_url": "https://cdn.example.com/episode15.mp3",
            "host_name": "Journaliste",
            "summary": "Entretien grand format",
        },
        format="json",
    )
    assert ok_pod.status_code == 201
    assert PodcastItem.objects.count() == 1

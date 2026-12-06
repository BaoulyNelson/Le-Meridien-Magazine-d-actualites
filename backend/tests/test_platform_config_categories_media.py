"""Tests de régression : rubriques dynamiques CRUD, configuration plateforme, sélecteur de langue et téléversement universel."""
from io import BytesIO

from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image

from apps.accounts.models import UserRole
from apps.editorial.models import MediaAsset


def _make_png_bytes() -> bytes:
    buf = BytesIO()
    img = Image.new("RGB", (12, 12), color=(16, 42, 67))
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_cms_categories_crud_and_protected_delete(login_as, user_factory, csrf_client, base_editorial):
    journalist = base_editorial["j_user1"]
    j_client = login_as(journalist)
    deny_res = j_client.post(
        "/api/v1/cms/categories/",
        {"name": "Tech", "description": "Innovation et numérique"},
        format="json",
    )
    assert deny_res.status_code == 403

    editor = user_factory("editeur_cat@lemeridien.demo", UserRole.EDITEUR)
    e_client = login_as(editor)

    # Création avec sous-rubriques et ordre d'affichage
    create_res = e_client.post(
        "/api/v1/cms/categories/",
        {
            "name": "Innovation & Tech",
            "slug": "tech",
            "description": "Réseaux, IA et infrastructure numérique.",
            "accent_color": "#0F4C5C",
            "display_order": 9,
            "subtopics_list": ["Cybersécurité", "Cloud", "Matériel"],
        },
        format="json",
    )
    assert create_res.status_code == 201
    assert create_res.data["slug"] == "tech"
    assert create_res.data["display_order"] == 9
    assert sorted(create_res.data["subtopics"]) == ["Cloud", "Cybersécurité", "Matériel"]

    # Visible sur le payload public (cache invalidé)
    pub_res = csrf_client.get("/api/v1/public/frontpage/")
    assert pub_res.status_code == 200
    assert any(c["slug"] == "tech" for c in pub_res.data["categories"])

    # Modification de la rubrique
    patch_res = e_client.patch(
        "/api/v1/cms/categories/tech/",
        {"name": "Technologies", "subtopics_list": ["Sécurité", "Réseaux"]},
        format="json",
    )
    assert patch_res.status_code == 200
    assert patch_res.data["name"] == "Technologies"
    assert sorted(patch_res.data["subtopics"]) == ["Réseaux", "Sécurité"]

    # Suppression d'une rubrique utilisée par des articles -> 409 ProtectedError
    in_use_del = e_client.delete("/api/v1/cms/categories/politique/")
    assert in_use_del.status_code == 409
    assert in_use_del.data["error"]["code"] == "rubrique_utilisee"

    # Suppression d'une rubrique vide -> 204
    ok_del = e_client.delete("/api/v1/cms/categories/tech/")
    assert ok_del.status_code == 204


def test_site_settings_platform_config_and_validation(csrf_client, login_as, user_factory):
    # Paramètres publics neutres par défaut (bandeau météo/marchés désactivé)
    pub_res = csrf_client.get("/api/v1/public/business/")
    assert pub_res.status_code == 200
    assert pub_res.data["settings"]["show_utility_ticker"] is False
    assert pub_res.data["settings"]["weather_display"] == ""
    assert pub_res.data["settings"]["exchange_display"] == ""

    # Un éditeur ne peut pas modifier la configuration globale
    editor = user_factory("editeur_cfg@lemeridien.demo", UserRole.EDITEUR)
    e_client = login_as(editor)
    forbid_res = e_client.put(
        "/api/v1/cms/settings/",
        {"magazine_name": "Autre Titre"},
        format="json",
    )
    assert forbid_res.status_code == 403

    admin = user_factory("admin_cfg@lemeridien.demo", UserRole.ADMINISTRATEUR)
    a_client = login_as(admin)

    # Rejet d'une URL de logo dangereuse
    bad_logo = a_client.put(
        "/api/v1/cms/settings/",
        {"logo_url": "javascript:alert(1)"},
        format="json",
    )
    assert bad_logo.status_code == 400

    # Mise à jour complète de la plateforme
    upd = a_client.put(
        "/api/v1/cms/settings/",
        {
            "magazine_name": "Horizons Libres",
            "slogan": "Journalisme de fond sans frontières",
            "edition_label": "Édition internationale",
            "region_coverage": "Monde",
            "logo_url": "/media/uploads/logo.png",
            "primary_color": "#1E293B",
            "accent_color": "#0F766E",
            "default_language": "en",
            "supported_languages": ["fr", "en", "es"],
            "contact_email": "contact@horizonslibres.org",
            "legal_publisher": "Horizons Media Coop",
            "legal_address": "12 Rue des Presseurs",
            "demo_disclaimer": "Instance éditoriale personnalisée.",
            "show_utility_ticker": True,
            "weather_display": "Genève 16 °C",
            "exchange_display": "EUR/CHF 0,94",
        },
        format="json",
    )
    assert upd.status_code == 200
    assert upd.data["magazine_name"] == "Horizons Libres"
    assert upd.data["edition_label"] == "Édition internationale"
    assert upd.data["default_language"] == "en"
    assert upd.data["supported_languages"] == ["fr", "en", "es"]
    assert upd.data["show_utility_ticker"] is True
    assert upd.data["legal_publisher"] == "Horizons Media Coop"


def test_universal_media_upload_accepts_documents_and_blocks_scripts(login_as, user_factory):
    photo = user_factory("media_upload@lemeridien.demo", UserRole.PHOTOGRAPHE)
    client = login_as(photo)

    # 1. PDF en mode auto
    pdf_file = SimpleUploadedFile(
        "rapport-annuel.pdf",
        b"%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF",
        content_type="application/pdf",
    )
    res_pdf = client.post(
        "/api/v1/cms/media/",
        {"title": "Rapport annuel", "asset_type": "auto", "file": pdf_file},
        format="multipart",
    )
    assert res_pdf.status_code == 201
    assert res_pdf.data["asset_type"] == "document"
    assert res_pdf.data["original_filename"] == "rapport-annuel.pdf"
    assert res_pdf.data["file_size"] > 0

    # 2. Document Office .docx (conteneur ZIP)
    docx_file = SimpleUploadedFile(
        "note-editorial.docx",
        b"PK\x03\x04\x14\x00\x00\x00\x08\x00dummy-docx-archive",
        content_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    )
    res_docx = client.post(
        "/api/v1/cms/media/",
        {"asset_type": "auto", "file": docx_file},
        format="multipart",
    )
    assert res_docx.status_code == 201
    assert res_docx.data["asset_type"] == "document"
    assert res_docx.data["original_filename"] == "note-editorial.docx"

    # 3. Fichier CSV texte
    csv_file = SimpleUploadedFile(
        "budget-2026.csv",
        b"poste,montant\nEnergie,12500\nCulture,8400\n",
        content_type="text/csv",
    )
    res_csv = client.post(
        "/api/v1/cms/media/",
        {"asset_type": "auto", "file": csv_file},
        format="multipart",
    )
    assert res_csv.status_code == 201
    assert res_csv.data["asset_type"] == "document"
    assert res_csv.data["mime_type"] == "text/csv"

    # 4. Image PNG valide en mode auto
    png_file = SimpleUploadedFile("photo.png", _make_png_bytes(), content_type="image/png")
    res_png = client.post(
        "/api/v1/cms/media/",
        {"asset_type": "auto", "file": png_file},
        format="multipart",
    )
    assert res_png.status_code == 201
    assert res_png.data["asset_type"] == "image"

    # 5. Suppression du média créé
    asset_id = res_csv.data["id"]
    del_res = client.delete(f"/api/v1/cms/media/{asset_id}/")
    assert del_res.status_code == 204
    assert not MediaAsset.objects.filter(id=asset_id).exists()

    # 6. Blocage strict des fichiers actifs (.html, .svg, .js, .exe)
    for fname, payload, ctype in [
        ("page.html", b"<!doctype html><html><script>alert(1)</script></html>", "text/html"),
        ("vector.svg", b"<svg xmlns='http://www.w3.org/2000/svg'><script/></svg>", "image/svg+xml"),
        ("payload.js", b"console.log('xss')", "application/javascript"),
        ("bin.exe", b"MZ\x90\x00executable", "application/octet-stream"),
    ]:
        bad_file = SimpleUploadedFile(fname, payload, content_type=ctype)
        bad_res = client.post(
            "/api/v1/cms/media/",
            {"asset_type": "auto", "file": bad_file},
            format="multipart",
        )
        assert bad_res.status_code == 400


def test_site_settings_supports_haitian_creole_and_rejects_unknown_language(login_as, user_factory, csrf_client):
    admin = user_factory("admin_ht@lemeridien.demo", UserRole.ADMINISTRATEUR)
    a_client = login_as(admin)

    bad_lang = a_client.put(
        "/api/v1/cms/settings/",
        {"default_language": "xx"},
        format="json",
    )
    assert bad_lang.status_code == 400

    ok_ht = a_client.put(
        "/api/v1/cms/settings/",
        {
            "default_language": "ht",
            "supported_languages": ["fr", "en", "es", "ht"],
        },
        format="json",
    )
    assert ok_ht.status_code == 200
    assert ok_ht.data["default_language"] == "ht"
    assert ok_ht.data["supported_languages"] == ["fr", "en", "es", "ht"]

    pub_res = csrf_client.get("/api/v1/public/business/")
    assert pub_res.status_code == 200
    assert pub_res.data["settings"]["default_language"] == "ht"
    assert "ht" in pub_res.data["settings"]["supported_languages"]


def test_django_admin_displays_configured_site_logo_and_tab_icon(login_as, user_factory, csrf_client):
    from apps.business.models import SiteSettings

    SiteSettings.objects.update_or_create(
        id=1,
        defaults={
            "magazine_name": "PROVIDENCE MÉDIA",
            "logo_url": "/media/uploads/logo-providence.png",
            "favicon_url": "/media/uploads/favicon-providence.png",
        },
    )
    res = csrf_client.get("/admin/login/")
    assert res.status_code == 200
    html = res.content.decode("utf-8")
    assert '<link rel="icon" href="/media/uploads/logo-providence.png">' in html
    assert 'src="/media/uploads/logo-providence.png"' in html
    assert "PROVIDENCE MÉDIA — Administration" in html


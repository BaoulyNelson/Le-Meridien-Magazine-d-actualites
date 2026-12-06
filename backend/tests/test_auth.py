"""Tests d'authentification : cookies httpOnly JWT, CSRF, verrouillage, rotation refresh et reset."""
from django.conf import settings
from django.utils.module_loading import import_string

from apps.accounts.models import EmailVerificationToken, PasswordResetToken, UserRole


def test_register_verify_and_cookie_login(csrf_client, strong_password):
    csrf_client.get("/api/v1/auth/csrf/")
    csrf_tok = csrf_client.cookies["csrftoken"].value

    res = csrf_client.post(
        "/api/v1/auth/register/",
        {"email": "nouveau@lemeridien.demo", "full_name": "Jean Lecteur", "password": strong_password},
        format="json",
        HTTP_X_CSRFTOKEN=csrf_tok,
    )
    assert res.status_code == 201
    assert settings.JWT_ACCESS_COOKIE_NAME in res.cookies
    assert res.cookies[settings.JWT_ACCESS_COOKIE_NAME]["httponly"]
    assert res.data["user"]["role"] == UserRole.LECTEUR

    verif = EmailVerificationToken.objects.first()
    res_verif = csrf_client.post(
        "/api/v1/auth/verify-email/",
        {"token": verif.token},
        format="json",
        HTTP_X_CSRFTOKEN=csrf_client.cookies["csrftoken"].value,
    )
    assert res_verif.status_code == 200


def test_csrf_required_on_cookie_authenticated_mutation(csrf_client, user_factory, strong_password):
    user = user_factory("lecteur@lemeridien.demo", UserRole.LECTEUR)
    csrf_client.get("/api/v1/auth/csrf/")
    csrf_client.post(
        "/api/v1/auth/login/",
        {"email": user.email, "password": strong_password},
        format="json",
        HTTP_X_CSRFTOKEN=csrf_client.cookies["csrftoken"].value,
    )
    # Sans en-tête X-CSRFToken, une requête PATCH authentifiée par cookie doit être refusée (403)
    res = csrf_client.patch("/api/v1/auth/me/", {"full_name": "Hack"}, format="json")
    assert res.status_code == 403


def test_account_lockout_after_five_failed_attempts(csrf_client, user_factory, strong_password):
    user = user_factory("lock@lemeridien.demo", UserRole.LECTEUR)
    csrf_client.get("/api/v1/auth/csrf/")
    csrf_tok = csrf_client.cookies["csrftoken"].value

    for _ in range(5):
        res = csrf_client.post(
            "/api/v1/auth/login/",
            {"email": user.email, "password": "MauvaisMotDePasse!99"},
            format="json",
            HTTP_X_CSRFTOKEN=csrf_tok,
        )
        assert res.status_code == 401

    locked_res = csrf_client.post(
        "/api/v1/auth/login/",
        {"email": user.email, "password": strong_password},
        format="json",
        HTTP_X_CSRFTOKEN=csrf_tok,
    )
    assert locked_res.status_code == 423
    assert locked_res.data["error"]["code"] == "compte_verrouille"


def test_refresh_rotation_blacklists_previous_token(csrf_client, user_factory, login_as):
    user = user_factory("rot@lemeridien.demo", UserRole.LECTEUR)
    login_as(user)
    old_refresh = csrf_client.cookies[settings.JWT_REFRESH_COOKIE_NAME].value

    res = csrf_client.post("/api/v1/auth/refresh/", format="json")
    assert res.status_code == 200
    new_refresh = res.cookies[settings.JWT_REFRESH_COOKIE_NAME].value
    assert new_refresh != old_refresh

    # Réutilisation de l'ancien jeton refresh : doit échouer car révoqué
    csrf_client.cookies[settings.JWT_REFRESH_COOKIE_NAME] = old_refresh
    reuse = csrf_client.post("/api/v1/auth/refresh/", format="json")
    assert reuse.status_code == 401


def test_password_reset_flow(csrf_client, user_factory, strong_password):
    user = user_factory("reset@lemeridien.demo", UserRole.LECTEUR)
    csrf_client.get("/api/v1/auth/csrf/")
    csrf_tok = csrf_client.cookies["csrftoken"].value

    req = csrf_client.post(
        "/api/v1/auth/password-reset/",
        {"email": user.email},
        format="json",
        HTTP_X_CSRFTOKEN=csrf_tok,
    )
    assert req.status_code == 200
    tok = PasswordResetToken.objects.get(user=user)
    new_pwd = f"{strong_password}-New"
    conf = csrf_client.post(
        "/api/v1/auth/password-reset/confirm/",
        {"token": tok.token, "new_password": new_pwd},
        format="json",
        HTTP_X_CSRFTOKEN=csrf_tok,
    )
    assert conf.status_code == 200
    login = csrf_client.post(
        "/api/v1/auth/login/",
        {"email": user.email, "password": new_pwd},
        format="json",
        HTTP_X_CSRFTOKEN=csrf_tok,
    )
    assert login.status_code == 200


def test_weak_password_rejected_on_register_and_reset(csrf_client, user_factory):
    csrf_client.get("/api/v1/auth/csrf/")
    csrf_tok = csrf_client.cookies["csrftoken"].value

    # Trop court / sans majuscule / sans spécial
    res_reg = csrf_client.post(
        "/api/v1/auth/register/",
        {"email": "faible@lemeridien.demo", "full_name": "Claire Test", "password": "motdepasse123"},
        format="json",
        HTTP_X_CSRFTOKEN=csrf_tok,
    )
    assert res_reg.status_code == 400
    assert "password" in res_reg.data["error"]["details"]

    # Similaire au nom / courriel
    res_sim = csrf_client.post(
        "/api/v1/auth/register/",
        {"email": "julien.morel@lemeridien.demo", "full_name": "Julien Morel", "password": "JulienMorel!2026"},
        format="json",
        HTTP_X_CSRFTOKEN=csrf_tok,
    )
    assert res_sim.status_code == 400

    # Rejet sur réinitialisation
    user = user_factory("resetweak@lemeridien.demo", UserRole.LECTEUR)
    tok = PasswordResetToken.issue_for(user)
    res_reset = csrf_client.post(
        "/api/v1/auth/password-reset/confirm/",
        {"token": tok.token, "new_password": "Password1234"},
        format="json",
        HTTP_X_CSRFTOKEN=csrf_tok,
    )
    assert res_reset.status_code == 400
    assert "new_password" in res_reset.data["error"]["details"]

    # 7 caractères refusés malgré complexité, 8 caractères complexes acceptés
    res_seven = csrf_client.post(
        "/api/v1/auth/register/",
        {"email": "sept@lemeridien.demo", "full_name": "Lucie Test", "password": "K7!mP2x"},
        format="json",
        HTTP_X_CSRFTOKEN=csrf_tok,
    )
    assert res_seven.status_code == 400

    res_eight = csrf_client.post(
        "/api/v1/auth/register/",
        {"email": "huit@lemeridien.demo", "full_name": "Lucie Test", "password": "K7!mP2xQ"},
        format="json",
        HTTP_X_CSRFTOKEN=csrf_tok,
    )
    assert res_eight.status_code == 201


def test_change_password_and_cms_user_creation(csrf_client, user_factory, login_as, strong_password):
    reader = user_factory("lecteur.pwd@lemeridien.demo", UserRole.LECTEUR, "Marc Lecteur")
    login_as(reader)

    # Mot de passe actuel erroné refusé
    bad_cur = csrf_client.post(
        "/api/v1/auth/change-password/",
        {"current_password": "FauxMotDePasse!999", "new_password": f"{strong_password}Z1!"},
        format="json",
    )
    assert bad_cur.status_code == 400

    # Nouveau mot de passe faible refusé
    weak_new = csrf_client.post(
        "/api/v1/auth/change-password/",
        {"current_password": strong_password, "new_password": "tropfaible"},
        format="json",
    )
    assert weak_new.status_code == 400

    # Nouveau mot de passe fort accepté
    next_pwd = f"Nouveau!{strong_password}8"
    ok_res = csrf_client.post(
        "/api/v1/auth/change-password/",
        {"current_password": strong_password, "new_password": next_pwd},
        format="json",
    )
    assert ok_res.status_code == 200

    # Création utilisateur CMS par administrateur vs rédacteur en chef
    chief = user_factory("chef.users@lemeridien.demo", UserRole.REDACTEUR_EN_CHEF, "Chef Rédaction")
    login_as(chief)
    denied_admin = csrf_client.post(
        "/api/v1/cms/users/",
        {
            "email": "admin.non@lemeridien.demo",
            "full_name": "Tentative Admin",
            "role": UserRole.ADMINISTRATEUR,
            "password": next_pwd,
        },
        format="json",
    )
    assert denied_admin.status_code == 403

    admin = user_factory("admin.users@lemeridien.demo", UserRole.ADMINISTRATEUR, "Admin Rédaction")
    login_as(admin)
    weak_cms = csrf_client.post(
        "/api/v1/cms/users/",
        {
            "email": "journaliste.faible@lemeridien.demo",
            "full_name": "Journaliste Faible",
            "role": UserRole.JOURNALISTE,
            "password": "password1234",
        },
        format="json",
    )
    assert weak_cms.status_code == 400

    ok_cms = csrf_client.post(
        "/api/v1/cms/users/",
        {
            "email": "journaliste.fort@lemeridien.demo",
            "full_name": "Journaliste Fort",
            "role": UserRole.JOURNALISTE,
            "password": next_pwd,
        },
        format="json",
    )
    assert ok_cms.status_code == 201
    assert ok_cms.data["role"] == UserRole.JOURNALISTE


def test_base_password_hashers_are_importable_in_django5():
    from config.settings import base as base_settings

    assert len(base_settings.PASSWORD_HASHERS) >= 2
    assert base_settings.PASSWORD_HASHERS[0].endswith("Argon2PasswordHasher")
    for dotted_path in base_settings.PASSWORD_HASHERS:
        hasher_cls = import_string(dotted_path)
        hasher = hasher_cls()
        encoded = hasher.encode("K7!mP2xQ", hasher.salt())
        assert hasher.verify("K7!mP2xQ", encoded)


def test_profile_avatar_upload_validation_and_delete(csrf_client, user_factory, login_as):
    from io import BytesIO
    from django.core.files.uploadedfile import SimpleUploadedFile
    from PIL import Image

    # Unauthenticated upload/delete denied (401 or 403)
    csrf_client.get("/api/v1/auth/csrf/")
    csrf_tok = csrf_client.cookies["csrftoken"].value
    buf = BytesIO()
    Image.new("RGB", (24, 24), color=(16, 42, 67)).save(buf, format="PNG")
    png_bytes = buf.getvalue()

    unauth_res = csrf_client.post(
        "/api/v1/auth/me/avatar/",
        {"file": SimpleUploadedFile("avatar.png", png_bytes, content_type="image/png")},
        format="multipart",
        HTTP_X_CSRFTOKEN=csrf_tok,
    )
    assert unauth_res.status_code in (401, 403)

    reader = user_factory("avatar@lemeridien.demo", UserRole.LECTEUR, "Alice Avatar")
    client = login_as(reader)

    # SVG / active file blocked (400)
    bad_svg = SimpleUploadedFile(
        "avatar.svg",
        b"<svg xmlns='http://www.w3.org/2000/svg'><script/></svg>",
        content_type="image/svg+xml",
    )
    bad_res = client.post(
        "/api/v1/auth/me/avatar/",
        {"file": bad_svg},
        format="multipart",
    )
    assert bad_res.status_code == 400

    # Valid PNG upload succeeds and updates avatar_url
    ok_res = client.post(
        "/api/v1/auth/me/avatar/",
        {"file": SimpleUploadedFile("avatar.png", png_bytes, content_type="image/png")},
        format="multipart",
    )
    assert ok_res.status_code == 200
    assert ok_res.data["avatar_url"].startswith("/media/avatars/")

    # Delete avatar clears avatar_url
    del_res = client.delete("/api/v1/auth/me/avatar/")
    assert del_res.status_code == 200
    assert del_res.data["avatar_url"] == ""


def test_me_exposes_read_only_is_superuser_flag(login_as, user_factory):
    regular_admin = user_factory("reg.admin@lemeridien.demo", UserRole.ADMINISTRATEUR, "Admin Simple")
    reg_client = login_as(regular_admin)
    reg_me = reg_client.get("/api/v1/auth/me/")
    assert reg_me.status_code == 200
    assert reg_me.data["is_superuser"] is False

    # Tentative d'auto-élévation via PATCH /me/ ignorée
    patch_res = reg_client.patch(
        "/api/v1/auth/me/",
        {"full_name": "Admin Simple", "is_superuser": True},
        format="json",
    )
    assert patch_res.status_code == 200
    regular_admin.refresh_from_db()
    assert regular_admin.is_superuser is False
    assert patch_res.data["is_superuser"] is False

    superuser = user_factory("super@lemeridien.demo", UserRole.ADMINISTRATEUR, "Superuser", is_superuser=True)
    super_client = login_as(superuser)
    super_me = super_client.get("/api/v1/auth/me/")
    assert super_me.status_code == 200
    assert super_me.data["is_superuser"] is True


def test_superuser_already_logged_in_accesses_django_admin_without_reauth(
    csrf_client, user_factory, strong_password
):
    from django.conf import settings as dj_settings
    from rest_framework_simplejwt.tokens import RefreshToken

    # 1. Un administrateur non-superuser reste redirigé vers /admin/login/
    reg_admin = user_factory(
        "admin.nostaff@lemeridien.demo",
        UserRole.ADMINISTRATEUR,
        "Admin Sans Superuser",
        is_superuser=False,
    )
    reg_refresh = RefreshToken.for_user(reg_admin)
    csrf_client.cookies[dj_settings.JWT_ACCESS_COOKIE_NAME] = str(reg_refresh.access_token)
    csrf_client.cookies[dj_settings.JWT_REFRESH_COOKIE_NAME] = str(reg_refresh)
    denied_admin = csrf_client.get("/admin/")
    assert denied_admin.status_code == 302
    assert "/admin/login/" in denied_admin["Location"]

    # 2. Un superuser muni uniquement de ses cookies JWT accède directement à /admin/ sans nouvelle connexion
    superuser = user_factory(
        "super.sso@lemeridien.demo",
        UserRole.ADMINISTRATEUR,
        "Superuser SSO",
        is_superuser=True,
        is_staff=True,
    )
    super_refresh = RefreshToken.for_user(superuser)
    csrf_client.cookies[dj_settings.JWT_ACCESS_COOKIE_NAME] = str(super_refresh.access_token)
    csrf_client.cookies[dj_settings.JWT_REFRESH_COOKIE_NAME] = str(super_refresh)
    allowed_admin = csrf_client.get("/admin/")
    assert allowed_admin.status_code == 200

    # 3. Après déconnexion SPA, la session Django Admin est également fermée
    csrf_client.get("/api/v1/auth/csrf/")
    logout_res = csrf_client.post(
        "/api/v1/auth/logout/",
        {},
        format="json",
        HTTP_X_CSRFTOKEN=csrf_client.cookies["csrftoken"].value,
    )
    assert logout_res.status_code == 200
    after_logout = csrf_client.get("/admin/")
    assert after_logout.status_code == 302
    assert "/admin/login/" in after_logout["Location"]


def test_django_admin_login_preserves_session_when_visiting_site(
    csrf_client, user_factory, strong_password
):
    from django.conf import settings as dj_settings

    superuser = user_factory(
        "admin.viewsite@lemeridien.demo",
        UserRole.ADMINISTRATEUR,
        "Admin View Site",
        is_superuser=True,
        is_staff=True,
    )

    # Connexion directe via /admin/login/ (comme dans un onglet admin Django)
    login_page = csrf_client.get("/admin/login/")
    assert login_page.status_code == 200
    admin_login_res = csrf_client.post(
        "/admin/login/",
        {"username": superuser.email, "password": strong_password, "next": "/admin/"},
    )
    assert admin_login_res.status_code == 302
    assert dj_settings.JWT_ACCESS_COOKIE_NAME in admin_login_res.cookies
    assert dj_settings.JWT_REFRESH_COOKIE_NAME in admin_login_res.cookies

    # Clic sur « Voir le site » -> la SPA appelle /api/v1/auth/me/
    me_res = csrf_client.get("/api/v1/auth/me/")
    assert me_res.status_code == 200
    assert me_res.data["email"] == superuser.email
    assert me_res.data["is_superuser"] is True

    # Même si les cookies JWT sont absents (sessionid seul), /auth/me/ garde l'utilisateur connecté et réémet les JWT
    csrf_client.cookies.pop(dj_settings.JWT_ACCESS_COOKIE_NAME, None)
    csrf_client.cookies.pop(dj_settings.JWT_REFRESH_COOKIE_NAME, None)
    me_fallback = csrf_client.get("/api/v1/auth/me/")
    assert me_fallback.status_code == 200
    assert me_fallback.data["email"] == superuser.email
    assert dj_settings.JWT_ACCESS_COOKIE_NAME in me_fallback.cookies
    assert dj_settings.JWT_REFRESH_COOKIE_NAME in me_fallback.cookies

    # Déconnexion depuis /admin/logout/ -> déconnecte aussi côté site/API
    csrf_client.get("/admin/")
    admin_logout = csrf_client.post(
        "/admin/logout/",
        HTTP_X_CSRFTOKEN=csrf_client.cookies["csrftoken"].value,
    )
    assert admin_logout.status_code in (200, 302)
    after_admin_logout = csrf_client.get("/api/v1/auth/me/")
    assert after_admin_logout.status_code == 401




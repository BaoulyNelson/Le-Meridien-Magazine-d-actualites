"""Tests complets de l'authentification « Se connecter avec Google » (OIDC + PKCE + 14 règles + attaques)."""
from datetime import timedelta
import time
from unittest.mock import MagicMock
from urllib.parse import parse_qs, urlparse

from django.conf import settings
from django.core import mail
from django.test import override_settings
from django.utils import timezone
import requests

from apps.accounts.models import (
    ComptesSociaux,
    PasswordResetToken,
    SocialAuthState,
    SocialMergeToken,
    User,
    UserRole,
)
from apps.business.models import ActivityLog, Subscription, SubscriptionPlan

REDIRECT_URI = "http://localhost:3000/auth/google/callback"


def _get_csrf(client) -> str:
    res = client.get("/api/v1/auth/csrf/")
    assert res.status_code == 200
    token = client.cookies["csrftoken"].value
    client.credentials(HTTP_X_CSRFTOKEN=token)
    return token


def _start_google(client, intent="login", redirect_uri=REDIRECT_URI):
    _get_csrf(client)
    res = client.post(
        "/api/v1/auth/google/start/",
        {"intent": intent, "redirect_uri": redirect_uri},
        format="json",
    )
    return res


def _mock_google_oidc(monkeypatch, claims_override=None, access_token="mock-google-access-token"):
    """Simule l'échange OAuth2 et la validation OIDC google-auth en conservant les contrôles du nonce."""
    captured = {}

    def fake_post(url, data=None, **kwargs):
        captured["token_request_data"] = dict(data or {})
        resp = MagicMock()
        resp.status_code = 200
        resp.json.return_value = {
            "id_token": "mock.jwt.id_token",
            "access_token": access_token,
            "expires_in": 3600,
            "token_type": "Bearer",
        }
        return resp

    def fake_verify(raw_token, request_adapter, audience=None):
        captured["verified_audience"] = audience
        base_claims = {
            "iss": "https://accounts.google.com",
            "aud": settings.GOOGLE_CLIENT_ID,
            "exp": int(time.time()) + 3600,
            "sub": "google-sub-001",
            "email": "lecteur.google@example.com",
            "email_verified": True,
            "name": "Camille Google",
            "picture": "https://lh3.googleusercontent.com/a/avatar-test",
        }
        if claims_override:
            base_claims.update(claims_override)
        return base_claims

    monkeypatch.setattr("apps.accounts.social_google.requests.post", fake_post)
    monkeypatch.setattr("apps.accounts.social_google.google_id_token.verify_oauth2_token", fake_verify)
    return captured


def _complete_google_login(client, monkeypatch, claims_override=None, intent="login"):
    start_res = _start_google(client, intent=intent)
    assert start_res.status_code == 200
    state_str = start_res.data["state"]
    state_obj = SocialAuthState.objects.get(state=state_str)
    merged_claims = {"nonce": state_obj.nonce}
    if claims_override:
        merged_claims.update(claims_override)
    captured = _mock_google_oidc(monkeypatch, claims_override=merged_claims)
    cb_res = client.post(
        "/api/v1/auth/google/callback/",
        {"code": "auth-code-xyz", "state": state_str, "redirect_uri": REDIRECT_URI},
        format="json",
        REMOTE_ADDR="198.51.100.10",
        HTTP_USER_AGENT="MeridienTestBrowser/1.0",
    )
    return cb_res, state_obj, captured


# Règle 1 : Nouvel utilisateur (Lecteur uniquement, email vérifié, mot de passe inutilisable, profil capturé 1re fois seulement)
def test_rule_01_new_user_created_as_reader_only_and_profile_not_overwritten(csrf_client, monkeypatch):
    res, state_obj, captured = _complete_google_login(
        csrf_client,
        monkeypatch,
        claims_override={
            "sub": "sub-new-reader",
            "email": "Nouveau.Lecteur@Example.com",
            "name": "Alice Première",
            "picture": "https://lh3.googleusercontent.com/a/first-pic",
        },
    )
    assert res.status_code == 200
    assert res.data["status"] == "authenticated"
    assert settings.JWT_ACCESS_COOKIE_NAME in res.cookies
    assert res.cookies[settings.JWT_ACCESS_COOKIE_NAME]["httponly"] is True
    assert captured["token_request_data"]["code_verifier"] == state_obj.code_verifier

    user = User.objects.get(email="nouveau.lecteur@example.com")
    assert user.role == UserRole.LECTEUR
    assert user.email_verified is True
    assert user.has_usable_password() is False
    assert user.full_name == "Alice Première"
    assert user.avatar_url == "https://lh3.googleusercontent.com/a/first-pic"
    assert user.preferences.interests == ["politique", "economie"]

    social = ComptesSociaux.objects.get(user=user, provider=ComptesSociaux.Provider.GOOGLE)
    assert social.provider_sub == "sub-new-reader"

    # Reconnexion ultérieure avec nom/photo modifiés côté Google : ne doit PAS écraser les données locales
    res2, _, _ = _complete_google_login(
        csrf_client,
        monkeypatch,
        claims_override={
            "sub": "sub-new-reader",
            "email": "nouveau.lecteur@example.com",
            "name": "Alice Renommée Google",
            "picture": "https://lh3.googleusercontent.com/a/second-pic",
        },
    )
    assert res2.status_code == 200
    user.refresh_from_db()
    assert user.full_name == "Alice Première"
    assert user.avatar_url == "https://lh3.googleusercontent.com/a/first-pic"


# Règle 2 : Utilisateur Google déjà lié -> connexion directe via sub
def test_rule_02_existing_linked_google_user_logs_in_directly_via_sub(csrf_client, user_factory, monkeypatch):
    reader = user_factory("linked@lemeridien.demo", UserRole.LECTEUR, "Lecteur Lié")
    ComptesSociaux.objects.create(
        user=reader,
        provider=ComptesSociaux.Provider.GOOGLE,
        provider_sub="sub-linked-42",
        email_at_provider="linked@lemeridien.demo",
    )
    res, _, _ = _complete_google_login(
        csrf_client,
        monkeypatch,
        claims_override={"sub": "sub-linked-42", "email": "linked@lemeridien.demo"},
    )
    assert res.status_code == 200
    assert res.data["status"] == "authenticated"
    assert res.data["user"]["id"] == str(reader.id)
    assert settings.JWT_ACCESS_COOKIE_NAME in res.cookies


# Règle 3 : Email déjà inscrit par mot de passe (même non vérifié) -> jamais de fusion auto, confirmation par mot de passe ou lien 15 min
def test_rule_03_existing_password_account_never_auto_merges_and_confirms_via_password_or_email(
    csrf_client, user_factory, strong_password, monkeypatch
):
    # Cas A : compte local avec email NON vérifié + mot de passe -> fusion par mot de passe actuel
    unverified_user = user_factory(
        "unverified.local@lemeridien.demo",
        UserRole.LECTEUR,
        "Local Non Vérifié",
        email_verified=False,
    )
    res, _, _ = _complete_google_login(
        csrf_client,
        monkeypatch,
        claims_override={"sub": "sub-merge-1", "email": "unverified.local@lemeridien.demo"},
    )
    assert res.status_code == 200
    assert res.data["status"] == "merge_required"
    assert settings.JWT_ACCESS_COOKIE_NAME not in res.cookies
    assert not ComptesSociaux.objects.filter(user=unverified_user).exists()

    merge_token = res.data["merge_token"]

    # Mauvais mot de passe refusé
    bad_pw = csrf_client.post(
        "/api/v1/auth/google/merge/confirm-password/",
        {"merge_token": merge_token, "password": "MauvaisPassword!99"},
        format="json",
    )
    assert bad_pw.status_code == 401
    assert not ComptesSociaux.objects.filter(user=unverified_user).exists()

    # Mot de passe exact -> liaison confirmée + cookies émis + email vérifié
    ok_pw = csrf_client.post(
        "/api/v1/auth/google/merge/confirm-password/",
        {"merge_token": merge_token, "password": strong_password},
        format="json",
    )
    assert ok_pw.status_code == 200
    assert ok_pw.data["status"] == "authenticated"
    assert settings.JWT_ACCESS_COOKIE_NAME in ok_pw.cookies
    unverified_user.refresh_from_db()
    assert unverified_user.email_verified is True
    assert ComptesSociaux.objects.filter(user=unverified_user, provider_sub="sub-merge-1").exists()

    # Réutilisation du même merge_token refusée
    reuse_pw = csrf_client.post(
        "/api/v1/auth/google/merge/confirm-password/",
        {"merge_token": merge_token, "password": strong_password},
        format="json",
    )
    assert reuse_pw.status_code == 400

    # Cas B : fusion via lien email à usage unique (15 min)
    local_user2 = user_factory("merge.email@lemeridien.demo", UserRole.LECTEUR, "Local Email Merge")
    res2, _, _ = _complete_google_login(
        csrf_client,
        monkeypatch,
        claims_override={"sub": "sub-merge-2", "email": "merge.email@lemeridien.demo"},
    )
    assert res2.data["status"] == "merge_required"
    merge_token2 = res2.data["merge_token"]

    send_res = csrf_client.post(
        "/api/v1/auth/google/merge/send-email/",
        {"merge_token": merge_token2},
        format="json",
    )
    assert send_res.status_code == 200
    assert len(mail.outbox) == 1
    tok_obj = SocialMergeToken.objects.get(token=merge_token2)
    assert tok_obj.email_token in mail.outbox[0].body

    # Test expiration > 15 min refusée
    tok_obj.expires_at = timezone.now() - timedelta(seconds=1)
    tok_obj.save(update_fields=["expires_at"])
    expired_res = csrf_client.post(
        "/api/v1/auth/google/merge/confirm-email/",
        {"token": tok_obj.email_token},
        format="json",
    )
    assert expired_res.status_code == 400

    # Réactive la fenêtre de validité < 15 min puis confirme une fois
    tok_obj.expires_at = timezone.now() + timedelta(minutes=10)
    tok_obj.save(update_fields=["expires_at"])
    ok_email = csrf_client.post(
        "/api/v1/auth/google/merge/confirm-email/",
        {"token": tok_obj.email_token},
        format="json",
    )
    assert ok_email.status_code == 200
    assert ok_email.data["status"] == "authenticated"
    assert settings.JWT_ACCESS_COOKIE_NAME in ok_email.cookies
    assert ComptesSociaux.objects.filter(user=local_user2, provider_sub="sub-merge-2").exists()

    # Usage unique : deuxième tentative avec le même jeton email refusée
    replay_email = csrf_client.post(
        "/api/v1/auth/google/merge/confirm-email/",
        {"token": tok_obj.email_token},
        format="json",
    )
    assert replay_email.status_code == 400


# Règle 4 : email_verified == False -> refus avec message générique
def test_rule_04_unverified_google_email_rejected_with_generic_message(csrf_client, monkeypatch):
    res, _, _ = _complete_google_login(
        csrf_client,
        monkeypatch,
        claims_override={"sub": "sub-unverified", "email": "fake@example.com", "email_verified": False},
    )
    assert res.status_code == 403
    assert res.data["error"]["code"] == "google_email_non_verifie"
    assert not User.objects.filter(email="fake@example.com").exists()


# Règle 5 : Compte désactivé, suspendu ou verrouillé -> refus neutre / 423
def test_rule_05_inactive_and_locked_account_rejected_neutrally(csrf_client, user_factory, monkeypatch):
    disabled = user_factory("disabled@lemeridien.demo", UserRole.LECTEUR, is_active=False)
    ComptesSociaux.objects.create(
        user=disabled,
        provider=ComptesSociaux.Provider.GOOGLE,
        provider_sub="sub-disabled",
        email_at_provider=disabled.email,
    )
    res = _complete_google_login(
        csrf_client,
        monkeypatch,
        claims_override={"sub": "sub-disabled", "email": disabled.email},
    )[0]
    assert res.status_code == 403
    assert res.data["error"]["code"] == "compte_indisponible"
    assert "désactiv" not in res.data["error"]["message"].lower()

    # Compte verrouillé après échecs répétés
    locked = user_factory("locked.google@lemeridien.demo", UserRole.LECTEUR)
    locked.locked_until = timezone.now() + timedelta(minutes=15)
    locked.save(update_fields=["locked_until"])
    ComptesSociaux.objects.create(
        user=locked,
        provider=ComptesSociaux.Provider.GOOGLE,
        provider_sub="sub-locked",
        email_at_provider=locked.email,
    )
    res_locked = _complete_google_login(
        csrf_client,
        monkeypatch,
        claims_override={"sub": "sub-locked", "email": locked.email},
    )[0]
    assert res_locked.status_code == 423
    assert res_locked.data["error"]["code"] == "compte_verrouille"


# Règle 6 : Comptes rédaction refusés sauf création admin + option allow_google_login, rôle inchangé
def test_rule_06_editorial_accounts_blocked_unless_admin_authorized_and_role_preserved(
    csrf_client, user_factory, login_as, monkeypatch
):
    journalist = user_factory("j.interdit@lemeridien.demo", UserRole.JOURNALISTE, "Journaliste Bloqué")
    res_denied = _complete_google_login(
        csrf_client,
        monkeypatch,
        claims_override={"sub": "sub-j-denied", "email": journalist.email},
    )[0]
    assert res_denied.status_code == 403
    assert res_denied.data["error"]["code"] == "redaction_google_interdit"

    # Un rédacteur en chef ne peut PAS activer allow_google_login (réservé à l'administrateur)
    chief = user_factory("chief@lemeridien.demo", UserRole.REDACTEUR_EN_CHEF, "Chef")
    login_as(chief)
    chief_attempt = csrf_client.post(
        "/api/v1/cms/users/",
        {
            "email": "j.chief@lemeridien.demo",
            "full_name": "Tentative Chef",
            "role": UserRole.JOURNALISTE,
            "allow_google_login": True,
        },
        format="json",
    )
    assert chief_attempt.status_code == 403

    # Un administrateur crée le compte rédaction sans mot de passe avec allow_google_login=True
    admin = user_factory("admin.sso@lemeridien.demo", UserRole.ADMINISTRATEUR, "Admin SSO")
    login_as(admin)
    created_res = csrf_client.post(
        "/api/v1/cms/users/",
        {
            "email": "j.autorise@lemeridien.demo",
            "full_name": "Journaliste Autorisé",
            "role": UserRole.JOURNALISTE,
            "allow_google_login": True,
        },
        format="json",
    )
    assert created_res.status_code == 201
    assert created_res.data["allow_google_login"] is True

    # Déconnecte l'admin et teste la connexion Google du journaliste autorisé
    csrf_client.post("/api/v1/auth/logout/", format="json")
    ok_staff = _complete_google_login(
        csrf_client,
        monkeypatch,
        claims_override={"sub": "sub-j-allowed", "email": "j.autorise@lemeridien.demo"},
    )[0]
    assert ok_staff.status_code == 200
    assert ok_staff.data["status"] == "authenticated"
    assert ok_staff.data["user"]["role"] == UserRole.JOURNALISTE


# Règle 7 : Restriction de domaine via GOOGLE_ALLOWED_DOMAINS (vérification hd + domaine email)
@override_settings(GOOGLE_ALLOWED_DOMAINS=["lemeridien.fr"])
def test_rule_07_allowed_domains_checks_hd_and_email_domain(csrf_client, monkeypatch):
    # Gmail personnel sans hd -> refusé
    res_gmail = _complete_google_login(
        csrf_client,
        monkeypatch,
        claims_override={"sub": "sub-dom-1", "email": "perso@gmail.com"},
    )[0]
    assert res_gmail.status_code == 403
    assert res_gmail.data["error"]["code"] == "google_domaine_interdit"

    # Email @lemeridien.fr mais hd discordant -> refusé
    res_mismatch = _complete_google_login(
        csrf_client,
        monkeypatch,
        claims_override={"sub": "sub-dom-2", "email": "user@lemeridien.fr", "hd": "autre.org"},
    )[0]
    assert res_mismatch.status_code == 403

    # Email et hd conformes -> autorisé
    res_ok = _complete_google_login(
        csrf_client,
        monkeypatch,
        claims_override={"sub": "sub-dom-3", "email": "redac.lecteur@lemeridien.fr", "hd": "lemeridien.fr"},
    )[0]
    assert res_ok.status_code == 200
    assert res_ok.data["status"] == "authenticated"


# Règle 8 : Utilisateur Google sans mot de passe via « Mot de passe oublié » et création directe
def test_rule_08_google_user_without_password_can_set_password_via_reset_without_enumeration(
    csrf_client, monkeypatch, strong_password
):
    res, _, _ = _complete_google_login(
        csrf_client,
        monkeypatch,
        claims_override={"sub": "sub-nopwd", "email": "nopwd@example.com"},
    )
    assert res.status_code == 200
    user = User.objects.get(email="nopwd@example.com")
    assert user.has_usable_password() is False

    # Réponse identique pour un courriel inexistant vs existant (pas d'énumération)
    _get_csrf(csrf_client)
    unknown_req = csrf_client.post(
        "/api/v1/auth/password-reset/",
        {"email": "inconnu@example.com"},
        format="json",
    )
    known_req = csrf_client.post(
        "/api/v1/auth/password-reset/",
        {"email": "nopwd@example.com"},
        format="json",
    )
    assert unknown_req.status_code == 200
    assert known_req.status_code == 200
    assert unknown_req.data["message"] == known_req.data["message"]

    tok = PasswordResetToken.objects.get(user=user)
    # Mot de passe faible rejeté
    weak_res = csrf_client.post(
        "/api/v1/auth/password-reset/confirm/",
        {"token": tok.token, "new_password": "Password1"},
        format="json",
    )
    assert weak_res.status_code == 400

    # Mot de passe fort accepté et permet la connexion par mot de passe
    ok_reset = csrf_client.post(
        "/api/v1/auth/password-reset/confirm/",
        {"token": tok.token, "new_password": strong_password},
        format="json",
    )
    assert ok_reset.status_code == 200
    login_res = csrf_client.post(
        "/api/v1/auth/login/",
        {"email": "nopwd@example.com", "password": strong_password},
        format="json",
    )
    assert login_res.status_code == 200


# Règle 9 : Lier Google depuis le compte lecteur (re-authentification récente obligatoire)
def test_rule_09_link_google_requires_recent_reauth(csrf_client, user_factory, login_as, strong_password, monkeypatch):
    reader = user_factory("link.reader@lemeridien.demo", UserRole.LECTEUR, "Lecteur Liaison")
    login_as(reader)

    # Simule une ré-authentification expirée (> 10 minutes)
    reader.last_reauthenticated_at = timezone.now() - timedelta(minutes=20)
    reader.save(update_fields=["last_reauthenticated_at"])

    denied_start = _start_google(csrf_client, intent="link")
    assert denied_start.status_code == 403
    assert denied_start.data["error"]["code"] == "reauth_requise"

    # Ré-authentification par mot de passe actuel
    reauth_res = csrf_client.post(
        "/api/v1/auth/reauthenticate/",
        {"password": strong_password},
        format="json",
    )
    assert reauth_res.status_code == 200

    link_res, _, _ = _complete_google_login(
        csrf_client,
        monkeypatch,
        intent="link",
        claims_override={"sub": "sub-reader-linked", "email": "autre.gmail@gmail.com"},
    )
    assert link_res.status_code == 200
    assert ComptesSociaux.objects.filter(user=reader, provider_sub="sub-reader-linked").exists()
    reader.refresh_from_db()
    assert reader.email == "link.reader@lemeridien.demo"


# Règle 10 : Délier Google interdit si unique méthode, autorisé après création de mot de passe
def test_rule_10_unlink_google_blocked_when_sole_method_allowed_with_password(
    csrf_client, strong_password, monkeypatch
):
    res, _, _ = _complete_google_login(
        csrf_client,
        monkeypatch,
        claims_override={"sub": "sub-unlink-test", "email": "unlink@example.com"},
    )
    assert res.status_code == 200
    _get_csrf(csrf_client)

    # Refusé (400) tant qu'aucun mot de passe n'est défini
    blocked = csrf_client.post("/api/v1/auth/google/unlink/", format="json")
    assert blocked.status_code == 400
    assert blocked.data["error"]["code"] == "methode_connexion_unique"

    # Création du mot de passe via set-password
    set_pw = csrf_client.post(
        "/api/v1/auth/set-password/",
        {"new_password": strong_password},
        format="json",
    )
    assert set_pw.status_code == 200
    assert set_pw.data["user"]["has_password"] is True

    # Déliaison désormais autorisée
    ok_unlink = csrf_client.post("/api/v1/auth/google/unlink/", format="json")
    assert ok_unlink.status_code == 200
    assert ok_unlink.data["user"]["social_accounts"] == []


# Règle 11 : Changement d'email côté Google -> aucun impact (identification par sub, email local intact)
def test_rule_11_google_email_change_does_not_break_auth_or_overwrite_local_email(
    csrf_client, monkeypatch
):
    _complete_google_login(
        csrf_client,
        monkeypatch,
        claims_override={"sub": "sub-immutable", "email": "ancien@gmail.com"},
    )
    csrf_client.post("/api/v1/auth/logout/", format="json")

    res2, _, _ = _complete_google_login(
        csrf_client,
        monkeypatch,
        claims_override={"sub": "sub-immutable", "email": "nouveau.email@gmail.com"},
    )
    assert res2.status_code == 200
    assert res2.data["user"]["email"] == "ancien@gmail.com"
    assert User.objects.filter(email="ancien@gmail.com").count() == 1
    assert not User.objects.filter(email="nouveau.email@gmail.com").exists()


# Règle 12 : Suppression RGPD + Export RGPD (fournisseur sans jetons + révocation si possible)
def test_rule_12_gdpr_export_and_delete_revokes_token_and_removes_social_link(
    csrf_client, monkeypatch
):
    res, _, _ = _complete_google_login(
        csrf_client,
        monkeypatch,
        claims_override={"sub": "sub-rgpd", "email": "rgpd.google@example.com"},
    )
    assert res.status_code == 200
    _get_csrf(csrf_client)

    exp = csrf_client.get("/api/v1/reader/gdpr/export/")
    assert exp.status_code == 200
    assert len(exp.data["social_accounts"]) == 1
    assert exp.data["social_accounts"][0]["provider"] == "google"
    assert "token" not in str(exp.data["social_accounts"]).lower()

    revoke_calls = []

    def fake_revoke(url, params=None, headers=None, timeout=None):
        revoke_calls.append((url, params))
        r = MagicMock()
        r.status_code = 200
        return r

    monkeypatch.setattr("apps.accounts.social_google.requests.post", fake_revoke)
    del_res = csrf_client.delete("/api/v1/reader/gdpr/delete/")
    assert del_res.status_code == 200
    assert len(revoke_calls) == 1
    assert "oauth2.googleapis.com/revoke" in revoke_calls[0][0]
    assert not ComptesSociaux.objects.filter(provider_sub="sub-rgpd").exists()
    assert not User.objects.filter(email="rgpd.google@example.com").exists()


# Règle 13 : Annulation utilisateur ou erreur réseau Google
def test_rule_13_google_cancellation_and_network_error_handled_cleanly(csrf_client, monkeypatch):
    start_res = _start_google(csrf_client)
    state_str = start_res.data["state"]

    # Annulation côté Google
    cancel_res = csrf_client.post(
        "/api/v1/auth/google/callback/",
        {"error": "access_denied", "state": state_str, "redirect_uri": REDIRECT_URI},
        format="json",
    )
    assert cancel_res.status_code == 400
    assert cancel_res.data["error"]["code"] == "google_annule"

    # Erreur réseau lors de l'échange du code
    start_res2 = _start_google(csrf_client)
    state_str2 = start_res2.data["state"]

    def raise_network(*args, **kwargs):
        raise requests.ConnectionError("Secret internal upstream timeout 10.0.0.5")

    monkeypatch.setattr("apps.accounts.social_google.requests.post", raise_network)
    net_res = csrf_client.post(
        "/api/v1/auth/google/callback/",
        {"code": "code-123", "state": state_str2, "redirect_uri": REDIRECT_URI},
        format="json",
    )
    assert net_res.status_code == 502
    assert net_res.data["error"]["code"] == "google_reseau_indisponible"
    assert "10.0.0.5" not in net_res.data["error"]["message"]


# Règle 14 : Abonné premium conservé après connexion Google et après fusion
def test_rule_14_premium_subscription_preserved_after_merge_and_google_login(
    csrf_client, user_factory, strong_password, base_editorial, monkeypatch
):
    plan = SubscriptionPlan.objects.create(
        id="integral",
        name="Intégral",
        tagline="Tout Le Méridien",
        monthly_price=9.90,
        annual_price=99.00,
        features=[],
    )
    subscriber = user_factory("abonne.google@lemeridien.demo", UserRole.LECTEUR, "Abonnée")
    Subscription.objects.create(user=subscriber, plan=plan, is_active=True)

    merge_res, _, _ = _complete_google_login(
        csrf_client,
        monkeypatch,
        claims_override={"sub": "sub-premium", "email": subscriber.email},
    )
    assert merge_res.data["status"] == "merge_required"
    confirm_res = csrf_client.post(
        "/api/v1/auth/google/merge/confirm-password/",
        {"merge_token": merge_res.data["merge_token"], "password": strong_password},
        format="json",
    )
    assert confirm_res.status_code == 200
    assert confirm_res.data["user"]["subscription_plan_id"] == "integral"

    art_res = csrf_client.get(f"/api/v1/public/articles/{base_editorial['premium_art'].slug}/")
    assert art_res.status_code == 200
    assert art_res.data["is_paywalled"] is False
    assert len(art_res.data["blocks"]) == 4


# Tests d'attaques : redirect_uri non autorisée, state forgé/rejoué, nonce invalide, aud/iss/exp invalides
def test_google_attack_vectors_blocked(csrf_client, monkeypatch):
    # 1. Open redirect via redirect_uri hors liste blanche
    bad_redir = _start_google(csrf_client, redirect_uri="https://evil.attacker.example/cb")
    assert bad_redir.status_code == 400
    assert bad_redir.data["error"]["code"] == "redirect_uri_non_autorisee"

    # Vérifie que l'URL Google contient PKCE S256, state et nonce
    ok_start = _start_google(csrf_client)
    parsed = urlparse(ok_start.data["authorization_url"])
    qs = parse_qs(parsed.query)
    assert qs["code_challenge_method"] == ["S256"]
    assert qs["response_type"] == ["code"]
    assert qs["state"] == [ok_start.data["state"]]
    assert "nonce" in qs

    # 2. State forgé
    forged_state = csrf_client.post(
        "/api/v1/auth/google/callback/",
        {"code": "abc", "state": "forged-state", "redirect_uri": REDIRECT_URI},
        format="json",
    )
    assert forged_state.status_code == 400

    # 3. Nonce invalide
    res_bad_nonce, state_obj, _ = _complete_google_login(
        csrf_client,
        monkeypatch,
        claims_override={"nonce": "wrong-nonce", "sub": "sub-atk-1", "email": "atk1@example.com"},
    )
    assert res_bad_nonce.status_code == 400
    assert res_bad_nonce.data["error"]["code"] == "google_nonce_invalide"

    # 4. Rejeu du même state refusé
    replay_state = csrf_client.post(
        "/api/v1/auth/google/callback/",
        {"code": "abc", "state": state_obj.state, "redirect_uri": REDIRECT_URI},
        format="json",
    )
    assert replay_state.status_code == 400

    # 5. aud incorrect
    res_bad_aud, _, _ = _complete_google_login(
        csrf_client,
        monkeypatch,
        claims_override={"aud": "other-client.apps.googleusercontent.com"},
    )
    assert res_bad_aud.status_code == 401
    assert res_bad_aud.data["error"]["code"] == "google_aud_invalide"

    # 6. iss incorrect
    res_bad_iss, _, _ = _complete_google_login(
        csrf_client,
        monkeypatch,
        claims_override={"iss": "https://evil.example.com"},
    )
    assert res_bad_iss.status_code == 401
    assert res_bad_iss.data["error"]["code"] == "google_iss_invalide"

    # 7. exp expiré
    res_expired, _, _ = _complete_google_login(
        csrf_client,
        monkeypatch,
        claims_override={"exp": int(time.time()) - 60},
    )
    assert res_expired.status_code == 401
    assert res_expired.data["error"]["code"] == "google_jeton_expire"


# Tests transversaux : audit log avec IP + User-Agent et limitation de débit social_auth
def test_google_audit_logs_and_rate_limiting(csrf_client, monkeypatch):
    res, _, _ = _complete_google_login(
        csrf_client,
        monkeypatch,
        claims_override={"sub": "sub-audit", "email": "audit.google@example.com"},
    )
    assert res.status_code == 200
    log = ActivityLog.objects.filter(target="audit.google@example.com").first()
    assert log is not None
    assert log.ip_address == "198.51.100.10"
    assert "MeridienTestBrowser" in log.user_agent

    # Limitation de débit (20/min par défaut sur social_auth)
    statuses = []
    for _ in range(22):
        r = _start_google(csrf_client)
        statuses.append(r.status_code)
    assert 429 in statuses

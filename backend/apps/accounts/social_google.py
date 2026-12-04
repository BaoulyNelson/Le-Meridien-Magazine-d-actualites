"""Service OpenID Connect Google (Authorization Code + PKCE, vérification google-auth, domaines et révocation)."""
import base64
from dataclasses import dataclass
import hashlib
import logging
import secrets
import time
from urllib.parse import urlencode, urlparse

from django.conf import settings
from django.core.cache import cache
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
import requests

logger = logging.getLogger(__name__)

GOOGLE_AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token"
GOOGLE_REVOKE_ENDPOINT = "https://oauth2.googleapis.com/revoke"
GOOGLE_VALID_ISSUERS = ("accounts.google.com", "https://accounts.google.com")
GOOGLE_TOKEN_CACHE_PREFIX = "meridien:google_revoke:"


class SocialAuthError(Exception):
    """Erreur métier ou sécurité lors de l'authentification sociale."""

    def __init__(self, code: str, message: str, status_code: int = 400):
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code


@dataclass(frozen=True)
class VerifiedGoogleIdentity:
    sub: str
    email: str
    email_verified: bool
    full_name: str
    avatar_url: str
    hosted_domain: str


def is_google_configured() -> bool:
    return bool(
        getattr(settings, "GOOGLE_CLIENT_ID", "")
        and getattr(settings, "GOOGLE_CLIENT_SECRET", "")
    )


def build_pkce_pair() -> tuple[str, str]:
    """Génère (code_verifier, code_challenge) conformes RFC 7636 méthode S256."""
    code_verifier = secrets.token_urlsafe(64)
    digest = hashlib.sha256(code_verifier.encode("ascii")).digest()
    code_challenge = base64.urlsafe_b64encode(digest).rstrip(b"=").decode("ascii")
    return code_verifier, code_challenge


def is_redirect_uri_allowed(redirect_uri: str) -> bool:
    """Vérifie la correspondance exacte avec la liste blanche SOCIAL_REDIRECT_ALLOWLIST."""
    candidate = (redirect_uri or "").strip()
    if not candidate:
        return False
    parsed = urlparse(candidate)
    if parsed.scheme not in ("http", "https") or not parsed.netloc or parsed.fragment:
        return False
    allowlist = [u.strip() for u in getattr(settings, "SOCIAL_REDIRECT_ALLOWLIST", []) if u.strip()]
    return candidate in allowlist


def build_google_authorization_url(
    *,
    state: str,
    nonce: str,
    code_challenge: str,
    redirect_uri: str,
) -> str:
    if not is_google_configured():
        raise SocialAuthError(
            "google_non_configure",
            "La connexion avec Google n’est pas configurée sur ce serveur.",
            status_code=503,
        )
    params = {
        "client_id": settings.GOOGLE_CLIENT_ID,
        "redirect_uri": redirect_uri,
        "response_type": "code",
        "scope": "openid email profile",
        "state": state,
        "nonce": nonce,
        "code_challenge": code_challenge,
        "code_challenge_method": "S256",
        "access_type": "online",
        "prompt": "select_account",
    }
    return f"{GOOGLE_AUTH_ENDPOINT}?{urlencode(params)}"


def exchange_google_code(
    *,
    code: str,
    code_verifier: str,
    redirect_uri: str,
) -> dict:
    """Échange le code d'autorisation auprès de Google côté serveur (avec secret + PKCE verifier)."""
    if not is_google_configured():
        raise SocialAuthError(
            "google_non_configure",
            "La connexion avec Google n’est pas configurée sur ce serveur.",
            status_code=503,
        )
    try:
        resp = requests.post(
            GOOGLE_TOKEN_ENDPOINT,
            data={
                "code": code,
                "client_id": settings.GOOGLE_CLIENT_ID,
                "client_secret": settings.GOOGLE_CLIENT_SECRET,
                "redirect_uri": redirect_uri,
                "grant_type": "authorization_code",
                "code_verifier": code_verifier,
            },
            timeout=10,
        )
    except requests.RequestException as exc:
        logger.warning("Échec réseau lors de l'échange OAuth Google: %s", exc)
        raise SocialAuthError(
            "google_reseau_indisponible",
            "Impossible de joindre les services Google pour le moment. Veuillez réessayer.",
            status_code=502,
        ) from exc

    if resp.status_code != 200:
        logger.warning("Réponse non-200 du endpoint token Google: status=%s", resp.status_code)
        raise SocialAuthError(
            "google_echange_echoue",
            "La validation de votre session Google a échoué. Veuillez réessayer.",
            status_code=400,
        )

    try:
        payload = resp.json()
    except ValueError as exc:
        logger.warning("Réponse JSON invalide de Google token endpoint")
        raise SocialAuthError(
            "google_reponse_invalide",
            "Le service d’authentification Google a renvoyé une réponse inattendue.",
            status_code=502,
        ) from exc

    if not payload.get("id_token"):
        logger.warning("id_token absent dans la réponse OAuth Google")
        raise SocialAuthError(
            "google_id_token_absent",
            "Impossible de vérifier votre identité Google.",
            status_code=400,
        )
    return payload


def verify_google_id_token(raw_id_token: str, expected_nonce: str) -> VerifiedGoogleIdentity:
    """Valide signature, iss, aud, exp, nonce, email_verified et restriction GOOGLE_ALLOWED_DOMAINS."""
    if not is_google_configured():
        raise SocialAuthError(
            "google_non_configure",
            "La connexion avec Google n’est pas configurée sur ce serveur.",
            status_code=503,
        )
    try:
        idinfo = google_id_token.verify_oauth2_token(
            raw_id_token,
            google_requests.Request(),
            audience=settings.GOOGLE_CLIENT_ID,
        )
    except Exception as exc:
        logger.warning("Validation id_token Google refusée: %s", exc)
        raise SocialAuthError(
            "google_jeton_invalide",
            "Impossible de finaliser la connexion avec Google.",
            status_code=401,
        ) from exc

    issuer = str(idinfo.get("iss") or "")
    if issuer not in GOOGLE_VALID_ISSUERS:
        logger.warning("Émetteur OIDC Google inattendu: %s", issuer)
        raise SocialAuthError(
            "google_iss_invalide",
            "Impossible de finaliser la connexion avec Google.",
            status_code=401,
        )

    aud = idinfo.get("aud")
    if aud != settings.GOOGLE_CLIENT_ID:
        logger.warning("Audience Google invalide: %s", aud)
        raise SocialAuthError(
            "google_aud_invalide",
            "Impossible de finaliser la connexion avec Google.",
            status_code=401,
        )

    try:
        exp = int(idinfo.get("exp") or 0)
    except (TypeError, ValueError):
        exp = 0
    if exp <= int(time.time()):
        logger.warning("Jeton Google expiré (exp=%s)", exp)
        raise SocialAuthError(
            "google_jeton_expire",
            "Votre session Google a expiré. Veuillez réessayer.",
            status_code=401,
        )

    token_nonce = str(idinfo.get("nonce") or "")
    if not expected_nonce or not token_nonce or not secrets.compare_digest(token_nonce, expected_nonce):
        logger.warning("Nonce OIDC Google invalide")
        raise SocialAuthError(
            "google_nonce_invalide",
            "La vérification de sécurité de la connexion Google a échoué.",
            status_code=400,
        )

    sub = str(idinfo.get("sub") or "").strip()
    if not sub:
        raise SocialAuthError(
            "google_sub_absent",
            "Impossible de finaliser la connexion avec Google.",
            status_code=400,
        )

    email_verified = idinfo.get("email_verified") is True
    if not email_verified:
        logger.info("Connexion Google refusée : email_verified=False pour sub=%s", sub)
        raise SocialAuthError(
            "google_email_non_verifie",
            "Impossible de finaliser la connexion avec Google.",
            status_code=403,
        )

    email = str(idinfo.get("email") or "").strip().lower()
    if not email or "@" not in email:
        raise SocialAuthError(
            "google_email_absent",
            "Impossible de finaliser la connexion avec Google.",
            status_code=400,
        )

    hosted_domain = str(idinfo.get("hd") or "").strip().lower()
    allowed_domains = [d.lower() for d in getattr(settings, "GOOGLE_ALLOWED_DOMAINS", []) if d]
    if allowed_domains:
        email_domain = email.rsplit("@", 1)[-1].lower()
        if (
            email_domain not in allowed_domains
            or not hosted_domain
            or hosted_domain not in allowed_domains
            or hosted_domain != email_domain
        ):
            logger.info(
                "Connexion Google refusée par GOOGLE_ALLOWED_DOMAINS (email_domain=%s, hd=%s)",
                email_domain,
                hosted_domain,
            )
            raise SocialAuthError(
                "google_domaine_interdit",
                "Votre domaine Google n’est pas autorisé à accéder à ce service.",
                status_code=403,
            )

    raw_name = str(idinfo.get("name") or "").strip()
    if not raw_name:
        raw_name = email.split("@", 1)[0]
    full_name = raw_name[:150]

    raw_picture = str(idinfo.get("picture") or "").strip()
    parsed_pic = urlparse(raw_picture)
    avatar_url = (
        raw_picture[:500]
        if parsed_pic.scheme == "https" and parsed_pic.netloc
        else ""
    )

    return VerifiedGoogleIdentity(
        sub=sub,
        email=email,
        email_verified=True,
        full_name=full_name,
        avatar_url=avatar_url,
        hosted_domain=hosted_domain,
    )


def cache_google_revocation_token(user_id, access_token: str | None) -> None:
    """Conserve brièvement en mémoire cache le jeton d'accès pour révocation RGPD éventuelle (jamais en BDD)."""
    if not access_token:
        return
    cache.set(f"{GOOGLE_TOKEN_CACHE_PREFIX}{user_id}", access_token, timeout=3600)


def revoke_google_token_if_possible(user) -> bool:
    """Révoque auprès de Google le jeton éphémère mis en cache s'il existe encore, sans bloquer la suppression."""
    cache_key = f"{GOOGLE_TOKEN_CACHE_PREFIX}{user.pk}"
    token = cache.get(cache_key)
    cache.delete(cache_key)
    if not token:
        return False
    try:
        resp = requests.post(
            GOOGLE_REVOKE_ENDPOINT,
            params={"token": token},
            headers={"Content-Type": "application/x-www-form-urlencoded"},
            timeout=5,
        )
        return resp.status_code == 200
    except requests.RequestException as exc:
        logger.warning("Échec de révocation du jeton Google lors de la suppression RGPD: %s", exc)
        return False

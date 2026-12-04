"""Utilitaires d'audit pour tracer toute action sensible côté serveur avec IP et agent utilisateur."""
import ipaddress

from .models import ActivityLog


def extract_client_ip(request) -> str | None:
    if request is None:
        return None
    meta = getattr(request, "META", {}) or {}
    forwarded = meta.get("HTTP_X_FORWARDED_FOR", "")
    candidates = [part.strip() for part in forwarded.split(",") if part.strip()] if forwarded else []
    remote = meta.get("REMOTE_ADDR", "")
    if remote:
        candidates.append(str(remote).strip())
    for raw_ip in candidates:
        try:
            return str(ipaddress.ip_address(raw_ip))
        except ValueError:
            continue
    return None


def extract_user_agent(request) -> str:
    if request is None:
        return ""
    meta = getattr(request, "META", {}) or {}
    raw_ua = str(meta.get("HTTP_USER_AGENT", "") or "")
    return raw_ua.replace("\r", " ").replace("\n", " ").strip()[:300]


def log_activity(user, action: str, target: str, request=None) -> None:
    actor_name = getattr(user, "full_name", "") or "Système"
    actor_role = getattr(user, "role", "system")
    ActivityLog.objects.create(
        actor=user if getattr(user, "is_authenticated", False) else None,
        actor_name=actor_name[:150],
        actor_role=str(actor_role)[:32],
        action=action[:180],
        target=target[:280],
        ip_address=extract_client_ip(request),
        user_agent=extract_user_agent(request),
    )

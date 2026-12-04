"""Validation sécurisée des fichiers téléversés : MIME réel, taille maximale, renommage UUID."""
import uuid

from django.conf import settings
from rest_framework.exceptions import ValidationError

try:
    import magic
except ImportError:
    magic = None


MIME_EXTENSION_MAP = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "audio/mpeg": ".mp3",
    "audio/mp4": ".m4a",
    "audio/ogg": ".ogg",
    "video/mp4": ".mp4",
    "video/webm": ".webm",
    "application/pdf": ".pdf",
}


def detect_real_mime(uploaded_file) -> str:
    head = uploaded_file.read(2048)
    uploaded_file.seek(0)
    if magic is not None:
        try:
            return magic.from_buffer(head, mime=True)
        except Exception:
            pass
    # Repli par signatures magiques binaires
    if head.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if head.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return "image/webp"
    if head.startswith(b"%PDF-"):
        return "application/pdf"
    if head.startswith(b"ID3") or head[:2] in (b"\xff\xfb", b"\xff\xf3"):
        return "audio/mpeg"
    if head.startswith(b"OggS"):
        return "audio/ogg"
    if b"ftyp" in head[:16]:
        return "video/mp4"
    if head.startswith(b"\x1a\x45\xdf\xa3"):
        return "video/webm"
    return getattr(uploaded_file, "content_type", "") or "application/octet-stream"


def validate_and_rename_upload(uploaded_file, asset_type: str) -> tuple[str, str]:
    max_size = getattr(settings, "MAX_UPLOAD_SIZE_BYTES", 10 * 1024 * 1024)
    if uploaded_file.size > max_size:
        raise ValidationError("Le fichier dépasse la taille maximale autorisée (10 Mo).")

    real_mime = detect_real_mime(uploaded_file)

    allowed_by_type = {
        "image": settings.ALLOWED_IMAGE_MIME_TYPES,
        "audio": settings.ALLOWED_AUDIO_MIME_TYPES,
        "video": settings.ALLOWED_VIDEO_MIME_TYPES,
        "document": settings.ALLOWED_DOC_MIME_TYPES,
    }
    allowed = allowed_by_type.get(asset_type, set())
    if real_mime not in allowed:
        raise ValidationError(
            f"Type MIME réel non autorisé ({real_mime}) pour la catégorie {asset_type}."
        )

    # Vérification supplémentaire Pillow pour les images (bloque les fichiers falsifiés)
    if asset_type == "image":
        from PIL import Image

        try:
            img = Image.open(uploaded_file)
            img.verify()
            uploaded_file.seek(0)
        except Exception as exc:
            raise ValidationError("Le fichier image est corrompu ou invalide.") from exc

    ext = MIME_EXTENSION_MAP.get(real_mime, "")
    safe_name = f"{uuid.uuid4().hex}{ext}"
    uploaded_file.name = safe_name
    return safe_name, real_mime

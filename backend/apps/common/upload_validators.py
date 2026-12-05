"""Validation sécurisée universelle des fichiers téléversés : MIME réel, blocage actif, taille maximale, renommage UUID."""
import os
import re
import uuid

from django.conf import settings
from rest_framework.exceptions import ValidationError

try:
    import magic
except ImportError:
    magic = None


DANGEROUS_EXTENSIONS = {
    ".exe",
    ".dll",
    ".bat",
    ".cmd",
    ".sh",
    ".php",
    ".phtml",
    ".jsp",
    ".asp",
    ".aspx",
    ".js",
    ".mjs",
    ".cjs",
    ".html",
    ".htm",
    ".xhtml",
    ".svg",
    ".vbs",
    ".ps1",
    ".py",
    ".rb",
    ".pl",
    ".cgi",
}

DANGEROUS_MIME_TYPES = {
    "text/html",
    "application/xhtml+xml",
    "application/javascript",
    "text/javascript",
    "image/svg+xml",
    "application/x-msdownload",
    "application/x-dosexec",
    "application/x-executable",
    "application/x-httpd-php",
    "application/x-sh",
    "text/x-python",
}

MIME_EXTENSION_MAP = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
    "image/avif": ".avif",
    "audio/mpeg": ".mp3",
    "audio/mp4": ".m4a",
    "audio/ogg": ".ogg",
    "audio/wav": ".wav",
    "audio/x-wav": ".wav",
    "audio/webm": ".weba",
    "audio/aac": ".aac",
    "video/mp4": ".mp4",
    "video/webm": ".webm",
    "video/quicktime": ".mov",
    "application/pdf": ".pdf",
    "application/msword": ".doc",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
    "application/vnd.ms-excel": ".xls",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
    "application/vnd.ms-powerpoint": ".ppt",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation": ".pptx",
    "application/vnd.oasis.opendocument.text": ".odt",
    "application/vnd.oasis.opendocument.spreadsheet": ".ods",
    "application/vnd.oasis.opendocument.presentation": ".odp",
    "text/plain": ".txt",
    "text/csv": ".csv",
    "text/markdown": ".md",
    "application/json": ".json",
    "application/rtf": ".rtf",
    "text/rtf": ".rtf",
    "application/zip": ".zip",
    "application/x-zip-compressed": ".zip",
}

ZIP_OFFICE_EXT_MAP = {
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    ".odt": "application/vnd.oasis.opendocument.text",
    ".ods": "application/vnd.oasis.opendocument.spreadsheet",
    ".odp": "application/vnd.oasis.opendocument.presentation",
}

LEGACY_OFFICE_EXT_MAP = {
    ".doc": "application/msword",
    ".xls": "application/vnd.ms-excel",
    ".ppt": "application/vnd.ms-powerpoint",
}

TEXT_EXT_MAP = {
    ".csv": "text/csv",
    ".md": "text/markdown",
    ".markdown": "text/markdown",
    ".json": "application/json",
    ".txt": "text/plain",
}

_HTML_OR_SCRIPT_RE = re.compile(rb"^\s*(<!doctype\s+html|<html\b|<script\b|<svg\b)", re.IGNORECASE)


def _is_mostly_text(sample: bytes) -> bool:
    if not sample or b"\x00" in sample:
        return False
    try:
        sample.decode("utf-8")
        return True
    except UnicodeDecodeError:
        try:
            sample.decode("latin-1")
            control_bytes = sum(1 for b in sample if b < 32 and b not in (9, 10, 13))
            return (control_bytes / max(len(sample), 1)) < 0.05
        except Exception:
            return False


def detect_real_mime(uploaded_file, orig_ext: str = "") -> str:
    head = uploaded_file.read(4096)
    uploaded_file.seek(0)

    # Blocage immédiat des signatures exécutables / actives
    if head.startswith(b"MZ") or head.startswith(b"\x7fELF"):
        return "application/x-executable"
    if _HTML_OR_SCRIPT_RE.search(head):
        if b"<svg" in head[:512].lower():
            return "image/svg+xml"
        return "text/html"

    detected = ""
    if magic is not None:
        try:
            detected = magic.from_buffer(head, mime=True) or ""
        except Exception:
            detected = ""

    if not detected or detected == "application/octet-stream":
        if head.startswith(b"\xff\xd8\xff"):
            detected = "image/jpeg"
        elif head.startswith(b"\x89PNG\r\n\x1a\n"):
            detected = "image/png"
        elif head[:4] == b"RIFF" and head[8:12] == b"WEBP":
            detected = "image/webp"
        elif head.startswith((b"GIF87a", b"GIF89a")):
            detected = "image/gif"
        elif head.startswith(b"%PDF-"):
            detected = "application/pdf"
        elif head.startswith(b"{\\rtf"):
            detected = "application/rtf"
        elif head.startswith((b"PK\x03\x04", b"PK\x05\x06")):
            detected = "application/zip"
        elif head.startswith(b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1"):
            detected = LEGACY_OFFICE_EXT_MAP.get(orig_ext, "application/msword")
        elif head.startswith(b"ID3") or head[:2] in (b"\xff\xfb", b"\xff\xf3", b"\xff\xf2"):
            detected = "audio/mpeg"
        elif head.startswith(b"OggS"):
            detected = "audio/ogg"
        elif head[:4] == b"RIFF" and head[8:12] == b"WAVE":
            detected = "audio/wav"
        elif b"ftypavif" in head[:24]:
            detected = "image/avif"
        elif b"ftypqt" in head[:24] or orig_ext == ".mov" and b"ftyp" in head[:16]:
            detected = "video/quicktime"
        elif b"ftyp" in head[:16]:
            detected = "audio/mp4" if orig_ext in (".m4a", ".aac") else "video/mp4"
        elif head.startswith(b"\x1a\x45\xdf\xa3"):
            detected = "audio/webm" if orig_ext == ".weba" else "video/webm"
        elif _is_mostly_text(head):
            detected = "text/plain"
        else:
            detected = getattr(uploaded_file, "content_type", "") or "application/octet-stream"

    # Affinage pour les conteneurs ZIP (OOXML / OpenDocument) et fichiers texte structurés
    if detected in ("application/zip", "application/x-zip-compressed") and orig_ext in ZIP_OFFICE_EXT_MAP:
        return ZIP_OFFICE_EXT_MAP[orig_ext]
    if detected in ("application/CDFV2", "application/x-ole-storage") and orig_ext in LEGACY_OFFICE_EXT_MAP:
        return LEGACY_OFFICE_EXT_MAP[orig_ext]
    if detected in ("text/plain", "text/x-c", "application/csv") and orig_ext in TEXT_EXT_MAP:
        return TEXT_EXT_MAP[orig_ext]

    return detected


def validate_and_rename_upload(uploaded_file, asset_type: str = "auto") -> tuple[str, str, str, str, int]:
    max_size = getattr(settings, "MAX_UPLOAD_SIZE_BYTES", 25 * 1024 * 1024)
    file_size = int(getattr(uploaded_file, "size", 0) or 0)
    if file_size > max_size:
        max_mb = round(max_size / (1024 * 1024))
        raise ValidationError(f"Le fichier dépasse la taille maximale autorisée ({max_mb} Mo).")

    original_filename = os.path.basename(getattr(uploaded_file, "name", "") or "fichier")[:255]
    orig_ext = os.path.splitext(original_filename)[1].lower()
    if orig_ext in DANGEROUS_EXTENSIONS:
        raise ValidationError(
            f"Extension de fichier bloquée pour raisons de sécurité ({orig_ext})."
        )

    real_mime = detect_real_mime(uploaded_file, orig_ext)
    if real_mime in DANGEROUS_MIME_TYPES:
        raise ValidationError(
            f"Type de fichier bloqué pour raisons de sécurité ({real_mime})."
        )

    allowed_by_type = {
        "image": set(getattr(settings, "ALLOWED_IMAGE_MIME_TYPES", set())),
        "audio": set(getattr(settings, "ALLOWED_AUDIO_MIME_TYPES", set())),
        "video": set(getattr(settings, "ALLOWED_VIDEO_MIME_TYPES", set())),
        "document": set(getattr(settings, "ALLOWED_DOC_MIME_TYPES", set())),
    }

    normalized_type = (asset_type or "auto").strip().lower()
    resolved_type = ""
    if normalized_type in ("", "auto"):
        for candidate_type in ("image", "audio", "video", "document"):
            if real_mime in allowed_by_type[candidate_type]:
                resolved_type = candidate_type
                break
        if not resolved_type:
            raise ValidationError(
                f"Format de fichier non pris en charge ({real_mime})."
            )
    else:
        allowed = allowed_by_type.get(normalized_type, set())
        if real_mime not in allowed:
            raise ValidationError(
                f"Type MIME réel non autorisé ({real_mime}) pour la catégorie {normalized_type}."
            )
        resolved_type = normalized_type

    # Vérification supplémentaire Pillow pour les images (bloque les fichiers falsifiés)
    if resolved_type == "image" and real_mime != "image/avif":
        from PIL import Image

        try:
            img = Image.open(uploaded_file)
            img.verify()
            uploaded_file.seek(0)
        except Exception as exc:
            raise ValidationError("Le fichier image est corrompu ou invalide.") from exc

    ext = MIME_EXTENSION_MAP.get(real_mime, orig_ext if orig_ext and orig_ext not in DANGEROUS_EXTENSIONS else "")
    safe_name = f"{uuid.uuid4().hex}{ext}"
    uploaded_file.name = safe_name
    return safe_name, real_mime, resolved_type, original_filename, file_size

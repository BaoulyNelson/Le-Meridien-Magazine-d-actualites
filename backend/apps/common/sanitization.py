"""Assainissement du texte (nh3) et validation stricte des blocs JSON d'article."""
import math
import re
from urllib.parse import urlparse

from rest_framework import serializers

try:
    import nh3

    def sanitize_plain_text(value: str) -> str:
        if not isinstance(value, str):
            return ""
        # Aucune balise HTML autorisée dans les champs texte éditoriaux structurés
        return nh3.clean(value, tags=set()).strip()
except ImportError:
    import html

    _TAG_RE = re.compile(r"<[^>]+>")

    def sanitize_plain_text(value: str) -> str:
        if not isinstance(value, str):
            return ""
        return html.unescape(_TAG_RE.sub("", value)).strip()


ALLOWED_BLOCK_TYPES = {
    "paragraph",
    "subheading",
    "quote",
    "image",
    "gallery",
    "callout",
    "list",
    "table",
    "video",
    "chart",
    "readAlso",
}


def validate_safe_url(url: str) -> str:
    clean = (url or "").strip()
    if not clean:
        return ""
    if clean.startswith("//"):
        raise serializers.ValidationError(
            "Les URL relatives au protocole (//) ne sont pas autorisées."
        )
    if clean.startswith("/"):
        return clean
    parsed = urlparse(clean)
    if parsed.scheme.lower() not in {"http", "https"} or not parsed.netloc:
        raise serializers.ValidationError(
            "Seuls les liens relatifs, http:// ou https:// sont autorisés."
        )
    return clean


def _parse_finite_float(raw_value, field_label: str) -> float:
    if isinstance(raw_value, bool) or raw_value is None:
        raise serializers.ValidationError(
            f"La valeur « {field_label} » du graphique doit être un nombre valide."
        )
    try:
        parsed = float(raw_value)
    except (TypeError, ValueError) as exc:
        raise serializers.ValidationError(
            f"La valeur « {field_label} » du graphique doit être un nombre valide."
        ) from exc
    if not math.isfinite(parsed):
        raise serializers.ValidationError(
            f"La valeur « {field_label} » du graphique doit être un nombre fini."
        )
    return parsed


parse_finite_float = _parse_finite_float


def sanitize_and_validate_blocks(blocks: list) -> list:
    if not isinstance(blocks, list):
        raise serializers.ValidationError("Le corps de l'article doit être une liste de blocs.")
    if len(blocks) > 150:
        raise serializers.ValidationError("Le nombre maximal de blocs (150) est dépassé.")

    cleaned_blocks = []
    for idx, block in enumerate(blocks):
        if not isinstance(block, dict):
            raise serializers.ValidationError(f"Bloc #{idx + 1} invalide.")
        btype = block.get("type")
        if btype not in ALLOWED_BLOCK_TYPES:
            raise serializers.ValidationError(f"Type de bloc non autorisé : {btype}.")
        bid = sanitize_plain_text(str(block.get("id") or f"b-{idx + 1}"))[:64]

        if btype in {"paragraph", "subheading"}:
            text = sanitize_plain_text(str(block.get("text", "")))
            cleaned_blocks.append({"id": bid, "type": btype, "text": text})
        elif btype == "quote":
            cleaned_blocks.append(
                {
                    "id": bid,
                    "type": "quote",
                    "text": sanitize_plain_text(str(block.get("text", ""))),
                    "attribution": sanitize_plain_text(str(block.get("attribution", ""))),
                }
            )
        elif btype == "callout":
            cleaned_blocks.append(
                {
                    "id": bid,
                    "type": "callout",
                    "title": sanitize_plain_text(str(block.get("title", ""))),
                    "text": sanitize_plain_text(str(block.get("text", ""))),
                }
            )
        elif btype == "list":
            items = block.get("items") or []
            if not isinstance(items, list):
                raise serializers.ValidationError("Le bloc liste doit contenir un tableau d'éléments.")
            cleaned_blocks.append(
                {
                    "id": bid,
                    "type": "list",
                    "title": sanitize_plain_text(str(block.get("title", ""))) if block.get("title") else None,
                    "items": [sanitize_plain_text(str(it)) for it in items[:50]],
                }
            )
        elif btype == "table":
            headers = [sanitize_plain_text(str(h)) for h in (block.get("headers") or [])[:20]]
            rows = [
                [sanitize_plain_text(str(cell)) for cell in (row or [])[:20]]
                for row in (block.get("rows") or [])[:100]
            ]
            cleaned_blocks.append(
                {
                    "id": bid,
                    "type": "table",
                    "caption": sanitize_plain_text(str(block.get("caption", ""))),
                    "headers": headers,
                    "rows": rows,
                }
            )
        elif btype == "image":
            cleaned_blocks.append(
                {
                    "id": bid,
                    "type": "image",
                    "src": validate_safe_url(str(block.get("src", ""))),
                    "caption": sanitize_plain_text(str(block.get("caption", ""))),
                    "credit": sanitize_plain_text(str(block.get("credit", ""))),
                }
            )
        elif btype == "gallery":
            raw_images = block.get("images") or []
            if not isinstance(raw_images, list):
                raise serializers.ValidationError("La banque d'images doit contenir une liste de photos.")
            clean_images = []
            for img_idx, img in enumerate(raw_images[:30]):
                if not isinstance(img, dict):
                    continue
                src = validate_safe_url(str(img.get("src", "")))
                if not src:
                    continue
                img_id = sanitize_plain_text(str(img.get("id") or f"{bid}-img-{img_idx + 1}"))[:64]
                clean_images.append(
                    {
                        "id": img_id,
                        "src": src,
                        "caption": sanitize_plain_text(str(img.get("caption", ""))),
                        "credit": sanitize_plain_text(str(img.get("credit", ""))),
                    }
                )
            cleaned_blocks.append(
                {
                    "id": bid,
                    "type": "gallery",
                    "title": sanitize_plain_text(str(block.get("title", ""))),
                    "images": clean_images,
                }
            )
        elif btype == "video":
            cleaned_blocks.append(
                {
                    "id": bid,
                    "type": "video",
                    "title": sanitize_plain_text(str(block.get("title", ""))),
                    "duration": sanitize_plain_text(str(block.get("duration", ""))),
                    "thumbnail": validate_safe_url(str(block.get("thumbnail", ""))),
                }
            )
        elif btype == "chart":
            raw_data = block.get("data") or []
            if not isinstance(raw_data, list):
                raise serializers.ValidationError("Les données du graphique sont invalides.")
            clean_data = []
            for pt in raw_data[:30]:
                if not isinstance(pt, dict):
                    continue
                raw_val = 0 if "value" not in pt else pt.get("value")
                entry = {
                    "label": sanitize_plain_text(str(pt.get("label", ""))),
                    "value": _parse_finite_float(raw_val, "value"),
                }
                if pt.get("secondary") is not None:
                    entry["secondary"] = _parse_finite_float(pt.get("secondary"), "secondary")
                clean_data.append(entry)
            cleaned_blocks.append(
                {
                    "id": bid,
                    "type": "chart",
                    "title": sanitize_plain_text(str(block.get("title", ""))),
                    "subtitle": sanitize_plain_text(str(block.get("subtitle", ""))),
                    "unit": sanitize_plain_text(str(block.get("unit", ""))),
                    "data": clean_data,
                }
            )
        elif btype == "readAlso":
            cleaned_blocks.append(
                {
                    "id": bid,
                    "type": "readAlso",
                    "articleSlug": sanitize_plain_text(str(block.get("articleSlug", ""))),
                    "label": sanitize_plain_text(str(block.get("label", ""))) if block.get("label") else None,
                }
            )

    return cleaned_blocks

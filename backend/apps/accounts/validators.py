"""Validateurs de complexité de mot de passe en français."""
import re

from django.core.exceptions import ValidationError


class PasswordComplexityValidator:
    """Exige au moins une majuscule, une minuscule, un chiffre et un caractère spécial."""

    def validate(self, password: str, user=None) -> None:
        errors: list[str] = []
        if not re.search(r"[A-ZÀ-ÖØ-Þ]", password):
            errors.append("Le mot de passe doit contenir au moins une lettre majuscule.")
        if not re.search(r"[a-zà-öø-ÿ]", password):
            errors.append("Le mot de passe doit contenir au moins une lettre minuscule.")
        if not re.search(r"\d", password):
            errors.append("Le mot de passe doit contenir au moins un chiffre.")
        if not re.search(r"[^A-Za-zÀ-ÖØ-öø-ÿ0-9\s]", password):
            errors.append("Le mot de passe doit contenir au moins un caractère spécial.")

        if errors:
            raise ValidationError(errors, code="password_complexity")

    def get_help_text(self) -> str:
        return (
            "Votre mot de passe doit contenir au moins 8 caractères, dont une majuscule, "
            "une minuscule, un chiffre et un caractère spécial."
        )

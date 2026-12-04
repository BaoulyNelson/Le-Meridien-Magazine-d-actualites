"""Gestionnaire d'erreurs uniforme pour toute l'API /api/v1/."""
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import exception_handler


def uniform_exception_handler(exc, context):
    response = exception_handler(exc, context)
    if response is None:
        return Response(
            {
                "error": {
                    "code": "erreur_interne",
                    "message": "Une erreur interne est survenue sur le serveur.",
                    "details": None,
                    "status_code": status.HTTP_500_INTERNAL_SERVER_ERROR,
                }
            },
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    code = getattr(exc, "default_code", "erreur_requete")
    if isinstance(exc, ValidationError):
        message = "Les données transmises sont invalides."
        details = response.data
    elif isinstance(response.data, dict) and "detail" in response.data:
        message = str(response.data["detail"])
        details = {k: v for k, v in response.data.items() if k != "detail"} or None
    else:
        message = "La requête n'a pas pu être traitée."
        details = response.data

    response.data = {
        "error": {
            "code": str(code),
            "message": message,
            "details": details,
            "status_code": response.status_code,
        }
    }
    return response

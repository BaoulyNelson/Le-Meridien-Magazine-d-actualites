"""Middleware ajoutant les en-têtes de sécurité (CSP, X-Content-Type-Options, Referrer-Policy)."""


class SecurityHeadersMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        response.setdefault("X-Content-Type-Options", "nosniff")
        response.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.setdefault(
            "Permissions-Policy",
            "camera=(), microphone=(), geolocation=()",
        )
        # Politique CSP stricte pour l'API et les vues servies par Django
        if not response.get("Content-Security-Policy"):
            response["Content-Security-Policy"] = (
                "default-src 'self'; "
                "img-src 'self' data: blob: https://lh3.googleusercontent.com; "
                "script-src 'self'; "
                "style-src 'self' 'unsafe-inline'; "
                "connect-src 'self' https://accounts.google.com https://oauth2.googleapis.com; "
                "form-action 'self' https://accounts.google.com; "
                "frame-ancestors 'none'; "
                "base-uri 'self';"
            )
        return response

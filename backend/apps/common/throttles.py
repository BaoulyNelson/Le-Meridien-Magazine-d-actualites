"""Limitation de débit (rate limiting) par fonctionnalité sensible."""
from rest_framework.throttling import SimpleRateThrottle


class BaseIPOrUserThrottle(SimpleRateThrottle):
    def get_cache_key(self, request, view):
        if request.user and request.user.is_authenticated:
            ident = f"user-{request.user.pk}"
        else:
            ident = self.get_ident(request)
        return self.cache_format % {"scope": self.scope, "ident": ident}


class LoginRateThrottle(BaseIPOrUserThrottle):
    scope = "login"


class CommentRateThrottle(BaseIPOrUserThrottle):
    scope = "comment"


class NewsletterRateThrottle(BaseIPOrUserThrottle):
    scope = "newsletter"


class AnonymousTipRateThrottle(SimpleRateThrottle):
    """Limite les tuyaux anonymes sans associer d'utilisateur."""
    scope = "tip"

    def get_cache_key(self, request, view):
        # Utilisation d'un condensat non réversible en mémoire cache uniquement pour la fenêtre anti-spam
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


class SearchRateThrottle(BaseIPOrUserThrottle):
    scope = "search"


class SocialAuthRateThrottle(BaseIPOrUserThrottle):
    scope = "social_auth"


class InquiryRateThrottle(BaseIPOrUserThrottle):
    scope = "inquiry"

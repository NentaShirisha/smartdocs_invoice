from django.conf import settings
from django.test.runner import DiscoverRunner


class NoExternalCallsRunner(DiscoverRunner):
    """Blank the API key so no test can reach Gemini by accident."""

    def setup_test_environment(self, **kwargs):
        super().setup_test_environment(**kwargs)
        settings.GEMINI_API_KEY = ""

from datetime import timedelta

from django.contrib.auth.models import User
from django.core.cache import cache
from django.urls import reverse
from django.utils import timezone
from rest_framework.authtoken.models import Token
from rest_framework.test import APITestCase

from invoices.tests import make_invoice

PASSWORD = "Str0ng-pass-for-tests"


class AccountTests(APITestCase):

    def setUp(self):
        cache.clear()  # reset the sign-in rate limit

    def register(self, **overrides):
        data = {"name": "Asha", "email": "Asha@Example.com", "password": PASSWORD}
        data.update(overrides)
        return self.client.post(reverse("auth-register"), data)

    def login(self, email="asha@example.com", password=PASSWORD):
        return self.client.post(reverse("auth-login"), {"email": email, "password": password})

    def authorize(self, token):
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token}")

    def test_sign_up_stores_a_hashed_password_and_signs_in(self):
        response = self.register()

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["user"]["email"], "asha@example.com")
        self.assertNotIn("password", str(response.data["user"]))
        self.assertNotEqual(User.objects.get().password, PASSWORD)
        self.authorize(response.data["token"])
        self.assertEqual(self.client.get(reverse("auth-me")).data["name"], "Asha")

    def test_sign_up_cannot_grant_admin_rights(self):
        self.register(is_staff=True, is_superuser=True)

        self.assertFalse(User.objects.get().is_staff)

    def test_duplicate_email_and_weak_password_are_rejected(self):
        self.register()

        self.assertIn("email", self.register(email="asha@example.com").data)
        response = self.register(email="ravi@example.com", password="12345678")
        self.assertIn("password", response.data)
        self.assertEqual(User.objects.count(), 1)

    def test_login_failures_look_the_same(self):
        self.register()

        wrong = self.login(password="nope")
        unknown = self.login(email="nobody@example.com")

        self.assertEqual(wrong.status_code, 400)
        self.assertEqual(wrong.data, unknown.data)
        self.assertEqual(self.login(email=" ASHA@example.com ").status_code, 200)

    def test_logout_ends_the_session(self):
        self.authorize(self.register().data["token"])

        self.assertEqual(self.client.post(reverse("auth-logout")).status_code, 204)
        self.assertEqual(self.client.get(reverse("auth-me")).status_code, 401)

    def test_old_token_expires(self):
        token = self.register().data["token"]
        Token.objects.update(created=timezone.now() - timedelta(days=8))
        self.authorize(token)

        self.assertEqual(self.client.get(reverse("auth-me")).status_code, 401)

    def test_repeated_attempts_are_throttled(self):
        codes = [self.login(password="nope").status_code for _ in range(11)]

        self.assertEqual(codes[-1], 429)

    def test_invoice_endpoints_require_sign_in(self):
        invoice = make_invoice()

        for method, url in (
            ("get", reverse("invoice-list")),
            ("post", reverse("invoice-upload")),
            ("get", reverse("invoice-detail", args=[invoice.id])),
            ("patch", reverse("invoice-detail", args=[invoice.id])),
            ("post", reverse("invoice-review", args=[invoice.id])),
            ("post", reverse("invoice-retry", args=[invoice.id])),
            ("get", "/media/invoices/test.pdf"),
        ):
            with self.subTest(method=method, url=url):
                self.assertEqual(getattr(self.client, method)(url).status_code, 401)

    def test_users_cannot_reach_each_others_invoices(self):
        invoice = make_invoice()
        self.authorize(self.register().data["token"])

        self.assertEqual(self.client.get(reverse("invoice-list")).data, [])
        for method, url in (
            ("get", reverse("invoice-detail", args=[invoice.id])),
            ("patch", reverse("invoice-detail", args=[invoice.id])),
            ("post", reverse("invoice-review", args=[invoice.id])),
            ("post", reverse("invoice-retry", args=[invoice.id])),
            ("get", "/media/invoices/test.pdf"),
        ):
            with self.subTest(method=method, url=url):
                self.assertEqual(getattr(self.client, method)(url).status_code, 404)

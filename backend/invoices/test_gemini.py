"""Gemini tests. The client is always mocked: no real API calls are made."""

import json
import shutil
import tempfile
from decimal import Decimal
from unittest.mock import patch

import httpx
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.urls import reverse
from google.genai import errors

from .models import Invoice
from .tests import SignedInTestCase

MEDIA = tempfile.mkdtemp(prefix="smartdocs-gemini-test-")
CLIENT = "invoices.services.gemini_extractor.genai.Client"

TEXT = """Acme Office Supplies
Invoice AOS-1042   Date 02 Dec 2026   Due 01 Jan 2027
Paper 2 x 50.00 = 100.00
Subtotal INR 100.00  GST 18.00  Total 118.00"""


def payload(**overrides):
    data = {
        "vendor_name": "Acme Office Supplies",
        "invoice_number": "AOS-1042",
        "invoice_date": "2026-12-02",
        "due_date": "2027-01-01",
        "currency": "INR",
        "subtotal": "100.00",
        "tax_amount": "18.00",
        "total_amount": "118.00",
        "line_items": [
            {"description": "Paper", "quantity": "2", "unit_price": "50.00", "amount": "100.00"}
        ],
    }
    data.update(overrides)
    return data


@override_settings(MEDIA_ROOT=MEDIA, GEMINI_API_KEY="test-key")
class GeminiUploadTests(SignedInTestCase):

    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(MEDIA, ignore_errors=True)

    def setUp(self):
        super().setUp()
        client = patch(CLIENT)
        text = patch("invoices.views.extract_invoice_text", return_value=TEXT)
        self.client_class = client.start()
        self.extract_text = text.start()
        self.addCleanup(patch.stopall)
        self.generate = self.client_class.return_value.models.generate_content
        self.reply(payload())

    def reply(self, data):
        self.generate.return_value.text = data if isinstance(data, str) else json.dumps(data)

    def upload(self):
        file = SimpleUploadedFile("invoice.pdf", b"%PDF-1.4", content_type="application/pdf")
        response = self.client.post(
            reverse("invoice-upload"), {"invoice_file": file}, format="multipart"
        )
        self.assertEqual(response.status_code, 201)
        return response.data

    def assert_flagged(self, data, fragment):
        self.assertEqual(data["status"], "review")
        self.assertIn(fragment, " ".join(data["review_reasons"]))
        self.assertFalse(data["is_reviewed"])

    def test_valid_response_is_saved_but_not_approved(self):
        data = self.upload()

        self.assertEqual(data["status"], "safe")
        self.assertEqual(data["review_reasons"], [])
        self.assertFalse(data["is_reviewed"])
        self.assertEqual(data["invoice_date"], "2026-12-02")
        invoice = Invoice.objects.get()
        self.assertEqual(invoice.total_amount, Decimal("118.00"))
        self.assertEqual(invoice.line_items.get().description, "Paper")

    def test_request_uses_text_and_structured_output(self):
        self.upload()

        request = self.generate.call_args.kwargs
        self.assertIn("AOS-1042", request["contents"])
        self.assertNotIn("test-key", request["contents"])
        self.assertEqual(request["config"].response_mime_type, "application/json")
        self.assertIsNotNone(request["config"].response_json_schema)

    def test_null_values_stay_empty(self):
        self.reply(payload(invoice_number=None, subtotal="", due_date=None, line_items=[]))

        data = self.upload()

        self.assertEqual(data["invoice_number"], "")
        self.assertIsNone(data["subtotal"])
        self.assertIsNone(data["due_date"])
        self.assert_flagged(data, "Missing mandatory field: Invoice number.")

    def test_invalid_values_are_not_saved(self):
        self.reply(payload(
            invoice_date="02/12/2026", total_amount="NaN",
            subtotal="99999999999999", tax_amount="18.005",
        ))

        data = self.upload()

        for name in ("invoice_date", "total_amount", "subtotal", "tax_amount"):
            self.assertIsNone(data[name], name)
        self.assert_flagged(data, "invalid invoice date")

    def test_invalid_due_date_alone_is_flagged(self):
        self.reply(payload(due_date="soon"))

        self.assert_flagged(self.upload(), "invalid due date")

    def test_incomplete_line_item_is_flagged(self):
        self.reply(payload(line_items=[{"description": "Paper", "amount": "100.00"}]))

        data = self.upload()

        self.assertEqual(data["line_items"], [])
        self.assert_flagged(data, "Line item 1 is incomplete")

    def test_missing_currency_is_flagged(self):
        self.reply(payload(currency=None))

        self.assert_flagged(self.upload(), "Currency was not identified")

    def test_values_absent_from_the_document_are_flagged(self):
        self.reply(payload(
            invoice_number="INV-9999", subtotal="500.00",
            tax_amount="90.00", total_amount="590.00", line_items=[],
        ))

        data = self.upload()

        self.assert_flagged(data, "Invoice number was not found")
        self.assert_flagged(data, "Total amount was not found")

    def test_calculation_mismatches_are_flagged(self):
        self.reply(payload(
            tax_amount="50.00",
            line_items=[{"description": "Paper", "quantity": "3",
                         "unit_price": "50.00", "amount": "100.00"}],
        ))

        data = self.upload()

        self.assert_flagged(data, "does not equal total")
        self.assert_flagged(data, "does not equal 100.00")

    def test_second_upload_is_flagged_as_duplicate(self):
        self.upload()

        self.assert_flagged(self.upload(), "Possible duplicate")

    def test_unreadable_responses(self):
        for raw in ("not json", "[1, 2]", ""):
            with self.subTest(raw=raw):
                self.reply(raw)
                self.assert_flagged(self.upload(), "unreadable response")

        self.generate.return_value.text = None
        self.assert_flagged(self.upload(), "unreadable response")

    def test_api_failures_are_safe(self):
        def api_error(cls, code):
            return cls(code, {"error": {"message": "SECRET-DETAIL", "status": "X"}})

        cases = [
            (api_error(errors.ClientError, 429), "rate limited"),
            (api_error(errors.ClientError, 403), "AI extraction failed"),
            (api_error(errors.ServerError, 503), "AI extraction failed"),
            (api_error(errors.ServerError, 504), "timed out"),
            (httpx.ReadTimeout("SECRET-DETAIL"), "timed out"),
            (RuntimeError("SECRET-DETAIL"), "AI extraction failed"),
        ]
        for error, expected in cases:
            with self.subTest(expected=expected, error=type(error).__name__):
                self.generate.side_effect = error
                data = self.upload()
                self.assert_flagged(data, expected)
                self.assertNotIn("SECRET-DETAIL", str(data))

    def test_save_failure_leaves_no_partial_data(self):
        with patch(
            "invoices.services.gemini_extractor.InvoiceLineItem.objects.bulk_create",
            side_effect=RuntimeError("boom"),
        ):
            data = self.upload()

        self.assertEqual(data["vendor_name"], "")
        self.assert_flagged(data, "AI extraction failed")

    @override_settings(GEMINI_API_KEY="")
    def test_missing_key_makes_no_request(self):
        data = self.upload()

        self.client_class.assert_not_called()
        self.assert_flagged(data, "not configured")

    def test_damaged_file_makes_no_request(self):
        self.extract_text.side_effect = ValueError("broken file")

        data = self.upload()

        self.client_class.assert_not_called()
        self.assert_flagged(data, "Text could not be extracted")

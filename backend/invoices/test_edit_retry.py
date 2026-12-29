"""Correction and retry tests. Text and AI extraction are mocked."""

from unittest.mock import patch

from django.urls import reverse

from .models import Invoice
from .services.gemini_extractor import GeminiExtractionError
from .services.validation import validate_invoice
from .tests import SignedInTestCase, make_invoice, test_user


class CorrectionTests(SignedInTestCase):

    def patch_invoice(self, invoice, data):
        return self.client.patch(
            reverse("invoice-detail", args=[invoice.id]), data, format="json"
        )

    def test_correction_revalidates_and_clears_review(self):
        invoice = make_invoice(total_amount="999.00")
        self.client.post(reverse("invoice-review", args=[invoice.id]))

        response = self.patch_invoice(invoice, {"total_amount": "118.00"})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["status"], "safe")
        self.assertFalse(response.data["is_reviewed"])
        self.assertIsNotNone(response.data["corrected_at"])

    def test_line_items_are_replaced(self):
        invoice = make_invoice()
        item = {"description": "Paper", "quantity": "2", "unit_price": "50", "amount": "100"}

        response = self.patch_invoice(invoice, {"line_items": [item]})

        self.assertEqual(len(response.data["line_items"]), 1)
        response = self.patch_invoice(invoice, {"line_items": []})
        self.assertEqual(response.data["line_items"], [])

    def test_status_and_review_cannot_be_written(self):
        invoice = make_invoice(total_amount="999.00")

        response = self.patch_invoice(
            invoice,
            {"vendor_name": "Acme", "status": "safe", "reviewed_at": "2026-01-01T00:00:00Z"},
        )

        self.assertEqual(response.data["status"], "review")
        self.assertIsNone(response.data["reviewed_at"])

    def test_invalid_input_changes_nothing(self):
        invoice = make_invoice()

        for data in (
            {},
            {"total_amount": "abc"},
            {"currency": "rupees"},
            {"line_items": [{"description": "Paper"}]},
        ):
            with self.subTest(data=data):
                self.assertEqual(self.patch_invoice(invoice, data).status_code, 400)

        invoice.refresh_from_db()
        self.assertIsNone(invoice.corrected_at)

    def test_correcting_the_original_clears_the_duplicate_flag(self):
        first = make_invoice()
        second = make_invoice()
        self.assertEqual(second.status, "review")

        self.patch_invoice(first, {"invoice_number": "OTHER-1"})

        second.refresh_from_db()
        self.assertEqual(second.status, "safe")

    def test_processing_invoice_cannot_be_edited(self):
        invoice = Invoice.objects.create(
            invoice_file="invoices/test.pdf", uploaded_by=test_user()
        )

        self.assertEqual(self.patch_invoice(invoice, {"vendor_name": "A"}).status_code, 409)


class RetryTests(SignedInTestCase):

    def failed_invoice(self, **overrides):
        values = {
            "invoice_file": "invoices/test.pdf",
            "uploaded_by": test_user(),
            "extracted_text": "Invoice text",
            "extraction_error": "AI extraction timed out. Review this invoice manually.",
        }
        values.update(overrides)
        return validate_invoice(Invoice.objects.create(**values))

    def retry(self, invoice):
        return self.client.post(reverse("invoice-retry", args=[invoice.id]))

    def test_retry_fills_fields(self):
        def succeed(invoice):
            invoice.vendor_name = "Acme"
            invoice.save()

        invoice = self.failed_invoice()
        self.assertTrue(invoice.can_retry_extraction)

        with patch("invoices.views.extract_into", side_effect=succeed):
            response = self.retry(invoice)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["vendor_name"], "Acme")
        self.assertFalse(response.data["can_retry"])

    def test_failed_retry_can_be_retried_again(self):
        error = GeminiExtractionError("AI extraction failed. Review this invoice manually.")

        with patch("invoices.views.extract_into", side_effect=error):
            response = self.retry(self.failed_invoice())

        self.assertEqual(response.data["status"], "review")
        self.assertTrue(response.data["can_retry"])

    def test_retry_reads_text_again_when_reading_failed(self):
        invoice = self.failed_invoice(extracted_text="", extraction_error="OCR missing")

        with patch("invoices.views.extract_invoice_text", return_value="Text") as read, \
                patch("invoices.views.extract_into"):
            self.retry(invoice)

        read.assert_called_once()

    def test_successful_or_corrected_invoices_cannot_be_retried(self):
        corrected = self.failed_invoice(corrected_at="2026-12-29T00:00:00Z")

        with patch("invoices.views.extract_into") as extract:
            for invoice in (make_invoice(), corrected):
                self.assertEqual(self.retry(invoice).status_code, 409)

        extract.assert_not_called()

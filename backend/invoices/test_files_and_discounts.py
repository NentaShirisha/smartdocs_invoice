"""Scans, images and discounted invoices. Gemini is always mocked."""

import io
import os
import shutil
import tempfile
from decimal import Decimal
from unittest.mock import patch

import fitz
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.urls import reverse
from PIL import Image

from .models import Invoice, InvoiceLineItem
from .services.validation import validate_invoice
from .tests import SignedInTestCase, make_invoice, pdf_bytes

MEDIA = tempfile.mkdtemp(prefix="smartdocs-files-test-")
REPLY = (
    '{"vendor_name": "Acme", "invoice_number": "A-1", "invoice_date": "2026-12-02",'
    ' "currency": "INR", "subtotal": "100", "tax_amount": "18", "total_amount": "118"}'
)


def png_bytes():
    buffer = io.BytesIO()
    Image.new("RGB", (20, 20), "white").save(buffer, "PNG")
    return buffer.getvalue()


def blank_pdf():
    document = fitz.open()
    document.new_page()
    return document.tobytes()


@override_settings(MEDIA_ROOT=MEDIA, GEMINI_API_KEY="test-key")
class FileReadingTests(SignedInTestCase):

    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(MEDIA, ignore_errors=True)

    def setUp(self):
        super().setUp()
        client = patch("invoices.services.gemini_extractor.genai.Client")
        self.generate = client.start().return_value.models.generate_content
        self.generate.return_value.text = REPLY
        self.addCleanup(patch.stopall)

    def upload(self, name, content, content_type):
        file = SimpleUploadedFile(name, content, content_type=content_type)
        return self.client.post(
            reverse("invoice-upload"), {"invoice_file": file}, format="multipart"
        ).data

    def test_images_and_scans_are_sent_as_files(self):
        for name, content, content_type in (
            ("a.png", png_bytes(), "image/png"),
            ("b.pdf", blank_pdf(), "application/pdf"),
        ):
            with self.subTest(name=name):
                data = self.upload(name, content, content_type)
                part = self.generate.call_args.kwargs["contents"][0]
                self.assertEqual(part.inline_data.mime_type, content_type)
                self.assertEqual(data["vendor_name"], "Acme")

    def test_text_pdf_is_still_sent_as_text(self):
        self.upload("a.pdf", pdf_bytes("A-1 118"), "application/pdf")

        self.assertIsInstance(self.generate.call_args.kwargs["contents"], str)

    def test_damaged_file_is_not_sent(self):
        data = self.upload("a.png", b"not an image", "image/png")

        self.generate.assert_not_called()
        self.assertIn("Text could not be extracted from the file.", data["review_reasons"])

    def test_ai_failure_on_an_image_can_be_retried(self):
        self.generate.side_effect = RuntimeError("boom")

        data = self.upload("a.png", png_bytes(), "image/png")

        self.assertTrue(data["can_retry"])
        self.assertIn("AI extraction failed", " ".join(data["review_reasons"]))


class DiscountTests(SignedInTestCase):

    def retail(self, **overrides):
        """Discounted bill: prices 1795, discount 50, paid 1745."""
        values = {
            "subtotal": Decimal("1711.88"), "tax_amount": Decimal("83.12"),
            "total_amount": Decimal("1745.00"), "discount_amount": Decimal("50.00"),
        }
        values.update(overrides)
        invoice = make_invoice(**values)
        InvoiceLineItem.objects.create(
            invoice=invoice, description="Tops", quantity=1,
            unit_price=Decimal("1795.00"), amount=Decimal("1745.00"),
        )
        return validate_invoice(invoice)

    def test_stated_discount_reconciles(self):
        self.assertEqual(self.retail().status, "safe")

    def test_same_bill_without_the_discount_is_flagged(self):
        self.assertEqual(self.retail(discount_amount=None).status, "review")

    def test_tax_inclusive_must_be_stated(self):
        values = {"total_amount": Decimal("100.00")}

        self.assertEqual(make_invoice(**values).status, "review")
        self.assertEqual(
            make_invoice(invoice_number="B-2", tax_inclusive=True, **values).status, "safe"
        )

    def test_small_round_off_only(self):
        ok = make_invoice(total_amount=Decimal("118.40"), round_off=Decimal("0.40"))
        bad = make_invoice(
            invoice_number="B-3", total_amount=Decimal("168.00"), round_off=Decimal("50")
        )

        self.assertEqual(ok.status, "safe")
        self.assertEqual(bad.status, "review")


@override_settings(MEDIA_ROOT=MEDIA, GEMINI_API_KEY="")
class WipedDiskTests(SignedInTestCase):

    def test_file_is_restored_from_the_database(self):
        content = pdf_bytes("Invoice A-1")
        file = SimpleUploadedFile("a.pdf", content, content_type="application/pdf")
        data = self.client.post(
            reverse("invoice-upload"), {"invoice_file": file}, format="multipart"
        ).data
        invoice = Invoice.objects.get(pk=data["id"])
        os.remove(invoice.invoice_file.path)

        response = self.client.get(f"/media/{invoice.invoice_file.name}")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(b"".join(response.streaming_content), content)

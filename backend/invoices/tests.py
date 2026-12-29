import shutil
import tempfile
from decimal import Decimal
from unittest.mock import patch

import fitz
from django.contrib.auth.models import User
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Invoice, InvoiceLineItem
from .services.validation import validate_invoice

MEDIA = tempfile.mkdtemp(prefix="smartdocs-test-")


def pdf_bytes(text="Invoice AOS-1042"):
    document = fitz.open()
    document.new_page().insert_text((72, 72), text)
    data = document.tobytes()
    document.close()
    return data


def test_user():
    return User.objects.get_or_create(username="owner@example.com")[0]


class SignedInTestCase(APITestCase):
    def setUp(self):
        super().setUp()
        self.client.force_authenticate(test_user())


def make_invoice(**overrides):
    """A complete, correct invoice that has been validated."""
    values = {
        "vendor_name": "Acme Office Supplies",
        "invoice_number": "AOS-1042",
        "invoice_date": "2026-12-02",
        "subtotal": Decimal("100.00"),
        "tax_amount": Decimal("18.00"),
        "total_amount": Decimal("118.00"),
        "invoice_file": "invoices/test.pdf",
        "uploaded_by": test_user(),
    }
    values.update(overrides)
    return validate_invoice(Invoice.objects.create(**values))


@override_settings(MEDIA_ROOT=MEDIA)
class UploadTests(SignedInTestCase):

    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(MEDIA, ignore_errors=True)

    def upload(self, name="invoice.pdf", content=None, content_type="application/pdf"):
        file = SimpleUploadedFile(name, content or pdf_bytes(), content_type=content_type)
        return self.client.post(
            reverse("invoice-upload"), {"invoice_file": file}, format="multipart"
        )

    @patch("invoices.views.extract_into")  # AI step is covered in test_gemini.py
    def test_successful_upload_saves_text_and_is_not_approved(self, _extract_into):
        response = self.upload()

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        invoice = Invoice.objects.get(pk=response.data["id"])
        self.assertIn("AOS-1042", invoice.extracted_text)
        self.assertEqual(invoice.extraction_error, "")
        # Fields are not extracted yet, so a person has to look at it.
        self.assertEqual(response.data["status"], "review")
        self.assertFalse(response.data["is_reviewed"])
        self.assertEqual(response.data["line_items"], [])
        self.assertTrue(response.data["invoice_file"].startswith("http://"))

    def test_extraction_failure_is_saved_without_leaking_details(self):
        with patch(
            "invoices.views.extract_invoice_text",
            side_effect=RuntimeError("C:/secret/path failed"),
        ):
            response = self.upload()

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIn("secret", Invoice.objects.get().extraction_error)
        self.assertNotIn("secret", str(response.data))
        self.assertIn(
            "Text could not be extracted from the file.", response.data["review_reasons"]
        )

    def test_unsupported_type_is_rejected(self):
        response = self.upload("notes.txt", b"hello", "text/plain")

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("invoice_file", response.data)
        self.assertEqual(Invoice.objects.count(), 0)

    def test_oversized_file_is_rejected(self):
        response = self.upload(content=b"0" * (10 * 1024 * 1024 + 1))

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(Invoice.objects.count(), 0)

    def test_missing_file_is_rejected(self):
        response = self.client.post(reverse("invoice-upload"), {}, format="multipart")

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)


class ValidationTests(APITestCase):

    def reasons(self, invoice):
        return " ".join(invoice.review_reasons)

    def test_complete_invoice_passes_but_is_not_reviewed(self):
        invoice = make_invoice()

        self.assertEqual(invoice.status, "safe")
        self.assertEqual(invoice.review_reasons, [])
        self.assertIsNone(invoice.reviewed_at)

    def test_duplicate_ignores_case_and_spacing(self):
        first = make_invoice()
        second = make_invoice(
            vendor_name="  acme   office SUPPLIES ", invoice_number="aos-1042 "
        )

        self.assertEqual(second.status, "review")
        self.assertIn(f"duplicate of invoice #{first.id}", self.reasons(second))
        # The original stays unflagged when validated again.
        self.assertEqual(validate_invoice(first).status, "safe")

    def test_same_number_from_another_vendor_is_not_a_duplicate(self):
        make_invoice()

        self.assertEqual(make_invoice(vendor_name="Northwind").status, "safe")

    def test_total_mismatch(self):
        invoice = make_invoice(total_amount=Decimal("120.00"))

        self.assertEqual(invoice.status, "review")
        self.assertIn("Calculation mismatch", self.reasons(invoice))

    def test_line_item_mismatch(self):
        invoice = make_invoice()
        InvoiceLineItem.objects.create(
            invoice=invoice, description="Paper",
            quantity=1, unit_price=90, amount=90,
        )

        self.assertIn("line items add up to", self.reasons(validate_invoice(invoice)))

    def test_missing_fields(self):
        invoice = make_invoice(invoice_number="   ", invoice_date=None, tax_amount=None)

        self.assertEqual(invoice.status, "review")
        for label in ("Invoice number", "Invoice date", "Tax amount"):
            self.assertIn(f"Missing mandatory field: {label}.", invoice.review_reasons)

    def test_zero_tax_is_not_missing(self):
        invoice = make_invoice(tax_amount=Decimal("0"), total_amount=Decimal("100"))

        self.assertEqual(invoice.status, "safe")


class ReadAndReviewTests(SignedInTestCase):

    def test_list_is_newest_first_with_line_items(self):
        first = make_invoice()
        second = make_invoice(invoice_number="AOS-1043")

        response = self.client.get(reverse("invoice-list"))

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual([i["id"] for i in response.data], [second.id, first.id])
        self.assertIn("line_items", response.data[0])

    def test_detail_includes_line_items(self):
        invoice = make_invoice()
        InvoiceLineItem.objects.create(
            invoice=invoice, description="Paper",
            quantity=2, unit_price=50, amount=100,
        )

        response = self.client.get(reverse("invoice-detail", args=[invoice.id]))

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["line_items"][0]["amount"], "100.00")
        self.assertNotIn("extracted_text", response.data)

    def test_unknown_invoice_returns_404(self):
        for url in (
            reverse("invoice-detail", args=[999]),
            reverse("invoice-review", args=[999]),
        ):
            method = self.client.post if url.endswith("review/") else self.client.get
            self.assertEqual(method(url).status_code, status.HTTP_404_NOT_FOUND)

    def test_review_records_time_without_changing_findings(self):
        invoice = make_invoice(total_amount=Decimal("999.00"))
        url = reverse("invoice-review", args=[invoice.id])

        response = self.client.post(url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data["is_reviewed"])
        self.assertIsNotNone(response.data["reviewed_at"])
        self.assertEqual(response.data["status"], "review")
        self.assertEqual(response.data["review_reasons"], invoice.review_reasons)
        # A second review keeps the first timestamp.
        self.assertEqual(
            self.client.post(url).data["reviewed_at"], response.data["reviewed_at"]
        )

    def test_cannot_review_while_processing(self):
        invoice = Invoice.objects.create(
            invoice_file="invoices/test.pdf", uploaded_by=test_user()
        )

        response = self.client.post(reverse("invoice-review", args=[invoice.id]))

        self.assertEqual(response.status_code, status.HTTP_409_CONFLICT)
        invoice.refresh_from_db()
        self.assertIsNone(invoice.reviewed_at)

    def test_review_requires_post(self):
        invoice = make_invoice()

        response = self.client.get(reverse("invoice-review", args=[invoice.id]))

        self.assertEqual(response.status_code, status.HTTP_405_METHOD_NOT_ALLOWED)

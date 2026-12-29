
from django.conf import settings
from django.db import models


class Invoice(models.Model):

    STATUS_CHOICES = [
        ("processing", "Processing"),
        ("safe", "Safe to Approve"),
        ("review", "Needs Human Review"),
    ]

    vendor_name = models.CharField(max_length=255, blank=True)
    invoice_number = models.CharField(max_length=100, blank=True)

    invoice_date = models.DateField(null=True, blank=True)
    due_date = models.DateField(null=True, blank=True)

    subtotal = models.DecimalField(
        max_digits=12, decimal_places=2,
        null=True, blank=True
    )

    tax_amount = models.DecimalField(
        max_digits=12, decimal_places=2,
        null=True, blank=True
    )

    total_amount = models.DecimalField(
        max_digits=12, decimal_places=2,
        null=True, blank=True
    )

    discount_amount = models.DecimalField(
        max_digits=12, decimal_places=2,
        null=True, blank=True
    )

    round_off = models.DecimalField(
        max_digits=12, decimal_places=2,
        null=True, blank=True
    )

    # True only when the invoice says its prices already include tax.
    tax_inclusive = models.BooleanField(default=False)

    currency = models.CharField(max_length=10, default="INR")

    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="invoices",
    )

    invoice_file = models.FileField(
        upload_to="invoices/"
    )

    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default="processing"
    )

    review_reasons = models.JSONField(default=list, blank=True)

    extracted_text = models.TextField(blank=True)
    extraction_error = models.TextField(blank=True)
    # The AI read the scan or image itself, so there is no extracted text.
    read_from_file = models.BooleanField(default=False)

    # Set only by the human review action. It does not approve payment.
    reviewed_at = models.DateTimeField(null=True, blank=True)

    # Set when a person edits the extracted values.
    corrected_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    @property
    def can_retry_extraction(self):
        """True when text or AI extraction failed and nobody has corrected it."""
        if self.status == "processing" or self.corrected_at or not self.extraction_error:
            return False
        if self.extracted_text or self.read_from_file:
            return self.extraction_error.startswith("AI extraction")
        return True

    def __str__(self):
        return f"{self.vendor_name} - {self.invoice_number}"


class InvoiceLineItem(models.Model):

    invoice = models.ForeignKey(
        Invoice,
        on_delete=models.CASCADE,
        related_name="line_items"
    )

    description = models.CharField(max_length=500)
    quantity = models.DecimalField(max_digits=10, decimal_places=2)
    unit_price = models.DecimalField(max_digits=12, decimal_places=2)
    amount = models.DecimalField(max_digits=12, decimal_places=2)

    def __str__(self):
        return self.description


class InvoiceFile(models.Model):
    """A copy of the upload, because free hosting wipes the disk on redeploy."""

    invoice = models.OneToOneField(
        Invoice, on_delete=models.CASCADE, related_name="stored_file"
    )
    content = models.BinaryField()

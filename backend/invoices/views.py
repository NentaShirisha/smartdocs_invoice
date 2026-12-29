import logging

from django.db import transaction
from django.db.models import Q
from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Invoice
from .serializers import (
    InvoiceCorrectionSerializer,
    InvoiceSerializer,
    InvoiceUploadSerializer,
)
from .services.file_storage import ensure_file, store_file
from .services.gemini_extractor import GeminiExtractionError, extract_into
from .services.text_extractor import extract_invoice_text
from .services.validation import validate_invoice


logger = logging.getLogger(__name__)


def run_extraction(invoice):
    """Read the file, extract fields with AI, then validate. Never raises for bad files."""
    readable = True
    ensure_file(invoice)
    if not invoice.extracted_text:
        try:
            # PostgreSQL text columns cannot hold NUL characters.
            invoice.extracted_text = extract_invoice_text(
                invoice.invoice_file.path
            ).replace("\x00", "").strip()
            invoice.read_from_file = not invoice.extracted_text
        except Exception as error:
            readable = False
            invoice.extraction_error = str(error)

        invoice.save()

    if readable:
        try:
            extract_into(invoice)
        except GeminiExtractionError as error:
            invoice.extraction_error = str(error)
            invoice.save()
        except Exception as error:
            logger.error("Saving extracted data failed: %s", type(error).__name__)
            invoice.refresh_from_db()
            invoice.extraction_error = "AI extraction failed. Review this invoice manually."
            invoice.save()

    validate_invoice(invoice)


def revalidate_later_matches(invoice, keys):
    """A correction can create or clear duplicates among later invoices."""
    query = Q()
    for vendor, number in keys:
        if vendor and number:
            query |= Q(vendor_name__iexact=vendor, invoice_number__iexact=number)
    if not query:
        return
    later = Invoice.objects.filter(
        query, id__gt=invoice.id, uploaded_by_id=invoice.uploaded_by_id
    ).exclude(status="processing")
    for other in later.order_by("id"):
        validate_invoice(other)


def invoice_response(pk, request):
    invoice = invoice_queryset(request.user).get(pk=pk)
    return Response(InvoiceSerializer(invoice, context={"request": request}).data)


def invoice_queryset(user):
    """Only the signed-in user's invoices."""
    return (
        Invoice.objects.filter(uploaded_by=user)
        .prefetch_related("line_items")
        .order_by("-created_at", "-id")
    )


class InvoiceFileView(APIView):
    def get(self, request, path):
        invoice = Invoice.objects.filter(uploaded_by=request.user, invoice_file=path).first()
        if invoice is None or not ensure_file(invoice):
            raise Http404
        try:
            return FileResponse(invoice.invoice_file.open("rb"))
        except FileNotFoundError:
            raise Http404


class InvoiceListView(generics.ListAPIView):
    serializer_class = InvoiceSerializer

    def get_queryset(self):
        return invoice_queryset(self.request.user)


class InvoiceDetailView(generics.RetrieveAPIView):
    """GET returns an invoice. PATCH saves a person's corrections."""

    serializer_class = InvoiceSerializer
    def get_queryset(self):
        return invoice_queryset(self.request.user)

    def patch(self, request, pk):
        with transaction.atomic():
            invoice = get_object_or_404(
                Invoice.objects.select_for_update(), pk=pk, uploaded_by=request.user
            )

            if invoice.status == "processing":
                return Response(
                    {"detail": "This invoice is still processing and cannot be edited yet."},
                    status=status.HTTP_409_CONFLICT,
                )

            old_key = (invoice.vendor_name, invoice.invoice_number)
            serializer = InvoiceCorrectionSerializer(invoice, data=request.data, partial=True)
            serializer.is_valid(raise_exception=True)
            serializer.save()

            # A person has checked the values, and any earlier review is out of date.
            invoice.extraction_error = ""
            invoice.corrected_at = timezone.now()
            invoice.reviewed_at = None
            invoice.save(update_fields=["extraction_error", "corrected_at", "reviewed_at"])

            validate_invoice(invoice)
            revalidate_later_matches(
                invoice, [old_key, (invoice.vendor_name, invoice.invoice_number)]
            )

        return invoice_response(pk, request)


class InvoiceRetryView(APIView):
    """Run extraction again for an invoice whose extraction failed."""

    def post(self, request, pk):
        # Claim the invoice first so two clicks cannot run two extractions.
        with transaction.atomic():
            invoice = get_object_or_404(
                Invoice.objects.select_for_update(), pk=pk, uploaded_by=request.user
            )

            if not invoice.can_retry_extraction:
                return Response(
                    {"detail": "This invoice has no failed extraction to retry."},
                    status=status.HTTP_409_CONFLICT,
                )

            invoice.status = "processing"
            invoice.extraction_error = ""
            invoice.reviewed_at = None
            invoice.save(update_fields=["status", "extraction_error", "reviewed_at"])

        run_extraction(invoice)
        revalidate_later_matches(invoice, [(invoice.vendor_name, invoice.invoice_number)])
        return invoice_response(pk, request)


class InvoiceReviewView(APIView):
    """Record that a person checked the invoice. This does not approve payment."""

    def post(self, request, pk):
        with transaction.atomic():
            invoice = get_object_or_404(
                Invoice.objects.select_for_update(), pk=pk, uploaded_by=request.user
            )

            if invoice.status == "processing":
                return Response(
                    {"detail": "This invoice is still processing and cannot be reviewed yet."},
                    status=status.HTTP_409_CONFLICT,
                )

            # Repeating the action keeps the first review time.
            if invoice.reviewed_at is None:
                invoice.reviewed_at = timezone.now()
                invoice.save(update_fields=["reviewed_at"])

        return Response(InvoiceSerializer(invoice, context={"request": request}).data)


class InvoiceUploadView(generics.CreateAPIView):

    serializer_class = InvoiceUploadSerializer

    parser_classes = [MultiPartParser, FormParser]

    def perform_create(self, serializer):
        invoice = serializer.save(status="processing", uploaded_by=self.request.user)
        store_file(invoice)

        run_extraction(invoice)


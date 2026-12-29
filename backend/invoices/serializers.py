from rest_framework import serializers

from .models import Invoice, InvoiceLineItem


class InvoiceLineItemSerializer(serializers.ModelSerializer):

    class Meta:
        model = InvoiceLineItem
        fields = ["id", "description", "quantity", "unit_price", "amount"]


class InvoiceSerializer(serializers.ModelSerializer):
    """The one invoice shape returned by every endpoint."""

    line_items = InvoiceLineItemSerializer(many=True, read_only=True)
    is_reviewed = serializers.SerializerMethodField()
    can_retry = serializers.BooleanField(source="can_retry_extraction", read_only=True)

    class Meta:
        model = Invoice
        fields = [
            "id",
            "vendor_name",
            "invoice_number",
            "invoice_date",
            "due_date",
            "subtotal",
            "tax_amount",
            "total_amount",
            "discount_amount",
            "round_off",
            "tax_inclusive",
            "currency",
            "invoice_file",
            "status",
            "review_reasons",
            "created_at",
            "is_reviewed",
            "reviewed_at",
            "corrected_at",
            "can_retry",
            "line_items",
        ]
        read_only_fields = [
            field for field in fields
            if field not in (
                "currency", "invoice_file", "line_items", "is_reviewed", "can_retry",
            )
        ]

    def get_is_reviewed(self, invoice):
        return invoice.reviewed_at is not None


class InvoiceUploadSerializer(InvoiceSerializer):

    def validate_invoice_file(self, file):
        allowed_types = [
            "application/pdf",
            "image/jpeg",
            "image/png",
        ]

        if file.content_type not in allowed_types:
            raise serializers.ValidationError(
                "Only PDF, JPG and PNG files are allowed."
            )

        if file.size > 10 * 1024 * 1024:
            raise serializers.ValidationError(
                "File size must be less than 10 MB."
            )

        return file


class InvoiceCorrectionSerializer(serializers.ModelSerializer):
    """Values a person may correct. Status and review are never writable."""

    line_items = InvoiceLineItemSerializer(many=True, required=False)

    class Meta:
        model = Invoice
        fields = [
            "vendor_name",
            "invoice_number",
            "invoice_date",
            "due_date",
            "currency",
            "subtotal",
            "tax_amount",
            "total_amount",
            "discount_amount",
            "round_off",
            "tax_inclusive",
            "line_items",
        ]

    def validate_currency(self, value):
        value = value.strip().upper()
        if len(value) != 3 or not value.isalpha():
            raise serializers.ValidationError("Use a three-letter code such as INR.")
        return value

    def validate_line_items(self, items):
        # A partial update would otherwise let incomplete rows through.
        required = ("description", "quantity", "unit_price", "amount")
        for position, item in enumerate(items, start=1):
            if any(name not in item for name in required):
                raise serializers.ValidationError(
                    f"Line {position} needs a description, quantity, unit price and amount."
                )
        return items

    def validate(self, attrs):
        if not attrs:
            raise serializers.ValidationError("No changes were provided.")
        return attrs

    def update(self, invoice, validated_data):
        items = validated_data.pop("line_items", None)
        for name, value in validated_data.items():
            setattr(invoice, name, value)
        invoice.save()

        if items is not None:
            invoice.line_items.all().delete()
            InvoiceLineItem.objects.bulk_create(
                InvoiceLineItem(invoice=invoice, **item) for item in items
            )
        return invoice

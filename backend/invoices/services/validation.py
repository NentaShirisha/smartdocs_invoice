"""Server-side invoice checks.

Passing these checks never approves an invoice for payment, and they never
change `reviewed_at`. Human review is a separate action.
"""

from decimal import Decimal

from ..models import Invoice

MANDATORY_FIELDS = {
    "vendor_name": "Vendor name",
    "invoice_number": "Invoice number",
    "invoice_date": "Invoice date",
    "subtotal": "Subtotal",
    "tax_amount": "Tax amount",
    "total_amount": "Total amount",
}

DUPLICATE_PREFIX = "Possible duplicate"


def normalize(value):
    """Trim and collapse repeated whitespace."""
    return " ".join((value or "").split())


def find_missing_fields(invoice):
    # Zero is a valid amount, so only None and "" count as missing.
    return [
        label
        for field, label in MANDATORY_FIELDS.items()
        if getattr(invoice, field) in (None, "")
    ]


def find_calculation_errors(invoice):
    errors = []
    subtotal = invoice.subtotal
    tax = invoice.tax_amount
    total = invoice.total_amount
    discount = invoice.discount_amount or 0
    round_off = invoice.round_off or 0

    if abs(round_off) > 1:
        errors.append(f"Calculation mismatch: round off {round_off} is more than 1.")

    if None not in (subtotal, tax, total):
        # The subtotal may be shown before or after the discount.
        expected = {subtotal + tax, subtotal + tax - discount}
        if invoice.tax_inclusive:
            expected |= {subtotal, subtotal - discount}
        if total not in {value + round_off for value in expected}:
            details = f"subtotal {subtotal} plus tax {tax}"
            if discount:
                details += f" minus discount {discount}"
            errors.append(f"Calculation mismatch: {details} does not equal total {total}.")

    items = invoice.line_items.all()
    for item in items:
        difference = item.quantity * item.unit_price - item.amount
        # With a stated discount, a line may cost less than quantity x price.
        if abs(difference) > Decimal("0.01") and not (discount and difference > 0):
            errors.append(
                f"Calculation mismatch: {item.quantity} x {item.unit_price} "
                f"does not equal {item.amount} for '{item.description}'."
            )

    amounts = [item.amount for item in items]
    if amounts and subtotal is not None:
        allowed = {subtotal}
        if total is not None and (discount or invoice.tax_inclusive):
            allowed.add(total - round_off)
        if discount:
            allowed.add(subtotal - discount)
            if tax is not None:
                allowed.add(subtotal + tax)
        if sum(amounts) not in allowed:
            errors.append(
                f"Calculation mismatch: line items add up to {sum(amounts)}, "
                f"but the subtotal is {subtotal}."
            )

    return errors


def find_original(invoice):
    """Return the earliest previous invoice with the same vendor and number."""
    vendor = normalize(invoice.vendor_name)
    number = normalize(invoice.invoice_number)

    if not vendor or not number:
        return None

    return (
        Invoice.objects.filter(
            uploaded_by_id=invoice.uploaded_by_id,
            id__lt=invoice.id,
            vendor_name__iexact=vendor,
            invoice_number__iexact=number,
        )
        .order_by("id")
        .first()
    )


def validate_invoice(invoice):
    """Run every check, then save the status and review reasons.

    Call this after the invoice fields and line items have been saved,
    including after data extraction.
    """
    invoice.vendor_name = normalize(invoice.vendor_name)
    invoice.invoice_number = normalize(invoice.invoice_number)

    reasons = []

    if invoice.extraction_error:
        if invoice.extracted_text or invoice.read_from_file:
            # Safe messages written by the AI extraction step.
            reasons += invoice.extraction_error.splitlines()
        else:
            # May hold raw exception text, so it is not shown.
            reasons.append("Text could not be extracted from the file.")

    reasons += [
        f"Missing mandatory field: {label}."
        for label in find_missing_fields(invoice)
    ]
    reasons += find_calculation_errors(invoice)

    original = find_original(invoice)
    if original:
        reasons.append(
            f"{DUPLICATE_PREFIX} of invoice #{original.id} "
            "(same vendor and invoice number)."
        )

    invoice.review_reasons = reasons
    invoice.status = "review" if reasons else "safe"
    invoice.save(
        update_fields=[
            "vendor_name",
            "invoice_number",
            "review_reasons",
            "status",
        ]
    )
    return invoice

import os

from ..models import InvoiceFile


def store_file(invoice):
    with invoice.invoice_file.open("rb") as handle:
        InvoiceFile.objects.create(invoice=invoice, content=handle.read())


def ensure_file(invoice):
    """Put the file back on disk if it has been wiped. False if it is gone."""
    path = invoice.invoice_file.path
    if os.path.exists(path):
        return True
    stored = InvoiceFile.objects.filter(invoice=invoice).first()
    if stored is None:
        return False
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as handle:
        handle.write(bytes(stored.content))
    return True

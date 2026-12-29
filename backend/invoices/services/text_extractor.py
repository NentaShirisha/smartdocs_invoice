import os

import fitz
from PIL import Image


def extract_text_from_pdf(file_path):
    """Return the text layer, or "" if any page is a scan."""
    with fitz.open(file_path) as document:
        pages = [page.get_text().strip() for page in document]

    # Scanned pages are left to the AI, which reads the file itself.
    return "\n".join(pages) if all(pages) else ""


def extract_invoice_text(file_path):
    """Text from a digital PDF. "" means the AI should read the file instead.

    Raises if the file is damaged or not a supported type.
    """
    extension = os.path.splitext(file_path)[1].lower()

    if extension == ".pdf":
        return extract_text_from_pdf(file_path)

    if extension in [".jpg", ".jpeg", ".png"]:
        with Image.open(file_path) as image:
            image.verify()
        return ""

    raise ValueError("Unsupported invoice file format")

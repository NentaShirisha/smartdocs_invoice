
import os
import fitz
import pytesseract

from PIL import Image


# Windows Tesseract executable location
pytesseract.pytesseract.tesseract_cmd = (
    r"C:\Program Files\Tesseract-OCR\tesseract.exe"
)


def extract_text_from_image(file_path):
    image = Image.open(file_path)
    return pytesseract.image_to_string(image)


def extract_text_from_pdf(file_path):
    document = fitz.open(file_path)

    extracted_text = []

    for page in document:
        page_text = page.get_text().strip()

        if page_text:
            extracted_text.append(page_text)
        else:
            # Scanned page: use OCR
            pixmap = page.get_pixmap(dpi=200)

            image = Image.frombytes(
                "RGB",
                [pixmap.width, pixmap.height],
                pixmap.samples
            )

            ocr_text = pytesseract.image_to_string(image)
            extracted_text.append(ocr_text)

    document.close()

    return "\n".join(extracted_text).strip()


def extract_invoice_text(file_path):
    extension = os.path.splitext(file_path)[1].lower()

    if extension == ".pdf":
        return extract_text_from_pdf(file_path)

    if extension in [".jpg", ".jpeg", ".png"]:
        return extract_text_from_image(file_path)

    raise ValueError("Unsupported invoice file format")

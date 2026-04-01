import pytesseract
from pdf2image import convert_from_path
from PIL import Image
import os

pytesseract.pytesseract.tesseract_cmd = r'C:\Program Files\Tesseract-OCR\tesseract.exe'

POPPLER_PATH = r'C:\Program Files\poppler-25.12.0\Library\bin'

def extract_text(file_path: str) -> str:
    try:
        _, ext = os.path.splitext(file_path)
        ext = ext.lower()

        text = ""

        if ext == '.pdf':
            try:
                images = convert_from_path(file_path, dpi=150, poppler_path=POPPLER_PATH)
                if images:
                    text = "\n".join([pytesseract.image_to_string(img) for img in images])
            except Exception as e:
                 return f"Error processing PDF: {str(e)}."

        elif ext in ['.png', '.jpg', '.jpeg', '.tiff', '.bmp']:
            try:
                image = Image.open(file_path)
                text = pytesseract.image_to_string(image)
            except Exception as e:
                return f"Error processing Image: {str(e)}."
        
        else:
            return "Unsupported file format for OCR."

        return text.strip()

    except Exception as e:
        return f"OCR Engine Error: {str(e)}"

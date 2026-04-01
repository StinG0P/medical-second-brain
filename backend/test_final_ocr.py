import sys
import os

# Add backend to path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

import ocr_engine

def test_final_ocr():
    # Path to test file in parent directory
    pdf_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "test_upload.pdf")
    
    if not os.path.exists(pdf_path):
        print(f"Error: Test file not found at {pdf_path}")
        return

    print(f"Testing Final OCR on: {pdf_path}")
    print(f"Poppler Path: {ocr_engine.POPPLER_PATH}")
    print(f"Tesseract CMD: {ocr_engine.pytesseract.pytesseract.tesseract_cmd}")
    
    # Test Image OCR as well
    image_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "test_ocr.png")
    if os.path.exists(image_path):
        print(f"\nTesting Final OCR on Image: {image_path}")
        try:
            text = ocr_engine.extract_text(image_path)
            print("--- Image OCR Result ---")
            print(text)
            print("------------------------")
        except Exception as e:
            print(f"Image OCR Exception: {e}")

    try:
        text = ocr_engine.extract_text(pdf_path)
        print("\n--- PDF OCR Result ---")
        if len(text) > 500:
            print(text[:500] + "\n... [truncated]")
        else:
            print(text)
        print("------------------")
        
        if "Error" in text and "OCR Engine Error" in text:
            print("OCR Failed!")
            sys.exit(1)
        else:
            print("OCR executed successfully (check output for correctness).")
            
    except Exception as e:
        print(f"Exception during OCR: {e}")
        sys.exit(1)

if __name__ == "__main__":
    test_final_ocr()

import sys
import os

# Add backend to path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

import ocr_engine

def test_ocr():
    # Path to test file in parent directory
    pdf_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "test_upload.pdf")
    
    if not os.path.exists(pdf_path):
        print(f"Error: Test file not found at {pdf_path}")
        return

    print(f"Testing OCR on: {pdf_path}")
    try:
        text = ocr_engine.extract_text(pdf_path)
        print("--- OCR Result ---")
        print(text[:500] + "..." if len(text) > 500 else text)
        print("------------------")
        
        if "Error" in text:
            print("OCR Failed!")
            sys.exit(1)
        else:
            print("OCR Success!")
            
    except Exception as e:
        print(f"Exception during OCR: {e}")
        sys.exit(1)

if __name__ == "__main__":
    test_ocr()

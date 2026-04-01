from PIL import Image, ImageDraw, ImageFont
import os

def create_test_pdf():
    # Create a white image
    img = Image.new('RGB', (600, 200), color=(255, 255, 255))
    
    # Get a drawing context
    d = ImageDraw.Draw(img)
    
    # Draw text
    try:
        # Try to load a default font
        font = ImageFont.load_default()
    except IOError:
        font = None
        
    d.text((10, 40), "Hello World PDF OCR Test", fill=(0, 0, 0), font=font)
    
    # Save image as PDF
    output_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "test_upload.pdf")
    img.save(output_path, "PDF", resolution=100.0)
    print(f"Created test PDF at: {output_path}")

if __name__ == "__main__":
    create_test_pdf()

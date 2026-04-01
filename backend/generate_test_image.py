from PIL import Image, ImageDraw, ImageFont
import os

def create_test_image():
    # Create a white image
    img = Image.new('RGB', (400, 100), color=(255, 255, 255))
    
    # Get a drawing context
    d = ImageDraw.Draw(img)
    
    # Draw text
    try:
        # Try to load a default font
        font = ImageFont.load_default()
    except IOError:
        font = None
        
    d.text((10, 40), "Hello World OCR Test", fill=(0, 0, 0), font=font)
    
    # Save image
    output_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "test_ocr.png")
    img.save(output_path)
    print(f"Created test image at: {output_path}")

if __name__ == "__main__":
    create_test_image()

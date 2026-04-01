import requests
import os

url = "http://localhost:8000/analyze"
file_path = "c:\\Users\\ankit\\OneDrive\\Desktop\\medical-second-brain\\test_upload.pdf"

if not os.path.exists(file_path):
    print(f"File not found: {file_path}")
    exit(1)

print(f"Uploading {file_path} to {url}...")

with open(file_path, "rb") as f:
    files = {"file": (os.path.basename(file_path), f, "application/pdf")}
    response = requests.post(url, files=files)

print(f"Status Code: {response.status_code}")
try:
    print(response.json())
except Exception as e:
    print("Could not parse JSON response:", response.text)

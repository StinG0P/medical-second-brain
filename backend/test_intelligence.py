import sys
import os
import json

# Add backend to path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

import intelligence

def test_intelligence():
    print("Testing Gemini API Integration...")
    
    sample_text = """
    Medical Report
    Patient: John Doe (ID: 12345)
    Age: 45
    
    Lab Results:
    HbA1c: 6.5 % (High)
    Fastglukos: 7.0 mmol/L
    
    Diagnosis: Type 2 Diabetes
    
    Medications:
    Metformin 500mg twice daily
    """
    
    print(f"Sending sample text ({len(sample_text)} chars)...")
    
    result = intelligence.analyze_medical_text(sample_text)
    
    print("\n--- Analysis Result ---")
    print(json.dumps(result, indent=2))
    print("-----------------------")
    
    if "error" in result:
        print("Test FAILED: API Error")
        sys.exit(1)
        
    if result.get("patient_info", {}).get("name") == "John Doe":
        print("Test PASSED: Patient Name extracted correctly.")
    else:
        print("Test WARNING: Analyze output might be unexpected.")

if __name__ == "__main__":
    test_intelligence()

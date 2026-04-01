import google.generativeai as genai
import os
import json
import chromadb
from dotenv import load_dotenv

load_dotenv()

chroma_client = chromadb.PersistentClient(path="./chroma_db")
try:
    collection = chroma_client.get_or_create_collection(name="patient_history")
except Exception as e:
    print(f"ChromaDB Init Error: {e}")

API_KEY = os.getenv("GEMINI_API_KEY")

if API_KEY:
    genai.configure(api_key=API_KEY)
else:
    print("Warning: GEMINI_API_KEY not found in environment variables.")

FALLBACK_RESULT = {"events": [], "error": "Analysis completed, but data formatting failed."}

def analyze_medical_text(text: str, patient_name_override: str = None) -> dict:
    if not API_KEY:
        return {"error": "Gemini API Key missing"}

    if not text or len(text.strip()) < 10:
        return {"error": "Text too short for analysis"}

    max_retries = 3
    base_delay = 5

    for attempt in range(max_retries):
        try:
            model = genai.GenerativeModel('gemini-flash-latest')

            prompt = f"""You are a medical AI assistant. Read the entire medical text and extract all findings into a structured JSON array of events.

Text to analyze:
{text}

Output strictly this JSON schema and nothing else:
{{
  "name": "Extracted Patient Name",
  "events": [
    {{
      "date": "YYYY-MM-DD",
      "clinical_summary": "A 2-3 sentence overview of the key findings from this visit.",
      "vitals": [
        {{"name": "Hemoglobin", "value": "14.2", "unit": "g/dL", "status": "Normal"}},
        {{"name": "White Blood Cell (WBC)", "value": "8.4", "unit": "10^3/uL", "status": "Normal"}},
        {{"name": "Fasting Glucose", "value": "126", "unit": "mg/dL", "status": "High"}},
        {{"name": "HbA1c", "value": "6.8", "unit": "%", "status": "High"}}
      ],
      "conditions": ["Hepatomegaly", "Grade II Fatty Liver (Steatosis)", "Diabetes Mellitus"]
    }}
  ]
}}

Rules:
- If the report covers one visit, the events array has one item.
- If multiple visits are present, include one item per visit.
- status must be exactly one of: "Normal", "High", "Low".
- Return ONLY the JSON object. No markdown, no code fences, no extra text."""

            response = model.generate_content(prompt)

            cleaned_text = response.text.replace("```json", "").replace("```", "").strip()
            try:
                result_json = json.loads(cleaned_text)
            except Exception:
                return {**FALLBACK_RESULT, "name": patient_name_override or "Unknown Patient"}

            if not isinstance(result_json, dict):
                result_json = {"name": patient_name_override or "Unknown Patient", "events": []}

            patient_name = patient_name_override if patient_name_override else result_json.get("name", "Unknown Patient")
            result_json["name"] = patient_name

            for event in result_json.get("events", []):
                try:
                    event_date = event.get("date", "Unknown Date")
                    record_id = f"{patient_name.replace(' ', '_')}_{event_date}"
                    collection.upsert(
                        documents=[json.dumps(event)],
                        metadatas=[{"date": event_date, "patient_name": patient_name}],
                        ids=[record_id]
                    )
                except Exception:
                    pass

            return result_json

        except Exception as e:
            if "429" in str(e) and attempt < max_retries - 1:
                import time
                time.sleep(base_delay * (2 ** attempt))
                continue
            return {**FALLBACK_RESULT, "name": patient_name_override or "Unknown Patient", "error": str(e)}

def generate_opd_summary(patient_name: str = None) -> str:
    if not API_KEY:
        return "Error: Gemini API Key missing"

    try:
        if patient_name:
            results = collection.get(where={"patient_name": patient_name}, limit=100)
        else:
            results = collection.get(limit=100)

        if not results or not results['documents']:
            return "No patient history found in database."

        context = "\n---\n".join(results['documents'])

        model = genai.GenerativeModel('gemini-flash-latest')
        prompt = f"""You are a highly skilled clinical assistant. Based on the following chronological medical history, generate a concise, professional OPD (Outpatient Department) Doctor Summary.

Format the summary exactly with these three headings:
1. Active Conditions
2. Current Medications
3. Critical Lab Trends

Patient History Context:
{context}

Keep it strictly factual, brief, and bulleted."""
        response = model.generate_content(prompt)
        return response.text
    except Exception as e:
        return f"Error generating summary: {str(e)}"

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
            model = genai.GenerativeModel('gemini-1.5-flash')

            prompt = f"""You are a medical AI assistant. Read the entire medical text and extract all findings into a structured JSON.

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
- status must be exactly one of: "Normal", "High", "Low"."""

            response = model.generate_content(
                prompt,
                generation_config=genai.GenerationConfig(
                    response_mime_type="application/json",
                )
            )

            try:
                result_json = json.loads(response.text)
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

        model = genai.GenerativeModel('gemini-1.5-flash')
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

def evaluate_patient_risk(patient_name: str = None) -> dict:
    if not API_KEY:
        return {"risk_level": "Unknown", "message": "API Key missing", "model_version": "N/A"}

    try:
        if patient_name:
            results = collection.get(where={"patient_name": patient_name}, limit=100)
        else:
            return {"risk_level": "Unknown", "message": "Patient name required for risk check.", "model_version": "gemini-1.5-flash"}

        if not results or not results['documents']:
            return {"risk_level": "Unknown", "message": "No patient history found to evaluate risk.", "model_version": "gemini-1.5-flash"}

        context = "\n---\n".join(results['documents'])

        model = genai.GenerativeModel('gemini-1.5-flash')
        prompt = f"""You are a specialized oncology and general health risk assessment AI.
Analyze the following patient history and determine the risk level based on the vitals, conditions, and summaries.

Patient History Context:
{context}

Output your analysis strictly in this JSON format:
{{
  "risk_level": "Low" | "Moderate" | "High",
  "message": "A concise 2-sentence explanation of the risk factors identified and recommendations."
}}"""
        response = model.generate_content(
            prompt,
            generation_config=genai.GenerationConfig(
                response_mime_type="application/json",
            )
        )
        
        try:
            result = json.loads(response.text)
            result["model_version"] = "gemini-1.5-flash"
            return result
        except json.JSONDecodeError:
            return {"risk_level": "Unknown", "message": "Failed to parse AI response.", "model_version": "gemini-1.5-flash"}

    except Exception as e:
        return {"risk_level": "Error", "message": str(e), "model_version": "gemini-1.5-flash"}

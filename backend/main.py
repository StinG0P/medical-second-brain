from fastapi import FastAPI, File, UploadFile, Form, HTTPException
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware
from datetime import datetime
import download_intelligence
import intelligence
import database
import ocr_engine
import shutil
import os

app = FastAPI()

jobs = {}

database.init_db()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DOWNLOADS_PATH = os.path.join(os.path.expanduser("~"), "Downloads")

@app.get("/")
async def root():
    return {"message": "Medical Brain Active"}

@app.get("/health")
async def health():
    return {"status": "ok"}


@app.get("/large-files")
async def large_files_endpoint(path: str = None, threshold_mb: int = 100):
    target_path = path if path else DOWNLOADS_PATH
    return download_intelligence.detect_large_files(target_path, threshold_mb)

@app.get("/duplicates")
async def duplicates_endpoint(path: str = None):
    target_path = path if path else DOWNLOADS_PATH
    return download_intelligence.detect_duplicate_files(target_path)

UPLOAD_DIR = "uploads"



@app.post("/analyze")
async def analyze_file(file: UploadFile = File(...), patient_name: str = Form(None)):
    if not os.path.exists(UPLOAD_DIR):
        os.makedirs(UPLOAD_DIR)
    
    file_location = os.path.join(UPLOAD_DIR, file.filename)
    with open(file_location, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
        
    try:
        preview_text = ocr_engine.extract_text(file_location)
        analysis_result = intelligence.analyze_medical_text(preview_text, patient_name)
        
        is_error = isinstance(analysis_result, dict) and "error" in analysis_result
        if not is_error:
            database.add_report(analysis_result, patient_name)
        
        return {
            "status": "completed",
            "preview": preview_text[:500] + "..." if len(preview_text) > 500 else preview_text,
            "analysis": analysis_result
        }
    except Exception as e:
        return {
            "status": "failed",
            "error": str(e)
        }

@app.get("/job/{job_id}")
async def get_job_status(job_id: str):
    return jobs.get(job_id, {"status": "not_found"})

@app.get("/patients")
async def get_patients():
    return database.get_all_patients()

@app.get("/timeline")
async def get_timeline(patient_name: str = None):
    if not patient_name:
        raise HTTPException(status_code=400, detail="patient_name is required")
    timeline = database.get_patient_timeline(patient_name)

    def parse_date(item):
        date_str = item.get("report_date", "Unknown")
        if date_str == "Unknown" or date_str == "no time specified in the report":
            return datetime.min
        try:
            return datetime.strptime(date_str, "%d-%b-%Y %I:%M %p")
        except ValueError:
            try:
                return datetime.strptime(date_str, "%Y-%m-%d")
            except ValueError:
                return datetime.min

    timeline.sort(key=parse_date)
    return timeline

@app.post("/risk-check")
async def run_risk_check():
    return {
        "risk_level": "Low",
        "message": "Based on current markers, no immediate oncology risk detected. Routine screening advised.",
        "model_version": "v1.0 (Placeholder)"
    }

class AskRequest(BaseModel):
    query: str

@app.post("/ask")
async def ask_question(request: AskRequest):
    try:
        results = intelligence.collection.query(
            query_texts=[request.query],
            n_results=3
        )
        context = ""
        if results and results['documents'] and results['documents'][0]:
            context = "\n".join(results['documents'][0])
            
        import google.generativeai as genai
        model = genai.GenerativeModel('gemini-flash-latest')
        prompt = f"Context from medical records:\n{context}\n\nQuestion: {request.query}\nAnswer based on the context."
        response = model.generate_content(prompt)
        
        return {"answer": response.text}
    except Exception as e:
        return {"error": str(e)}

@app.get("/summary")
async def get_opd_summary(patient_name: str = None):
    try:
        summary_text = intelligence.generate_opd_summary(patient_name)
        return {"summary": summary_text}
    except Exception as e:
        return {"error": str(e)}

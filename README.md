# MediBrain: Medical Second Brain

MediBrain is an intelligent medical record analysis, history timeline visualizer, and risk-assessment platform. Built with a FastAPI backend and a Next.js frontend, it leverages Gemini 1.5 Flash to parse unstructured medical reports, extract key patient metrics/vitals, map health trends, and provide an interactive AI chat assistant for patient records.

## Key Features

- **Document Analysis & Entity Extraction**: Automatically extracts patient details, medical findings, conditions, and vitals from uploaded medical reports (PDF, JPG, PNG) using OCR and Gemini 1.5 Flash.
- **Interactive Patient Timeline**: Renders a chronological history of a patient's medical records.
- **Crucial Health Trends**: Visualizes vital metrics (e.g. Bilirubin, Creatinine, Hemoglobin) over time in dynamic graphs.
- **AI OPD Doctor Summary**: Generates a clinical summary of the patient's entire record history, ideal for OPD consultations.
- **AI Risk Check**: Computes patient health risk (Low/Moderate/High) with corresponding clinical recommendations.
- **Clinical Chat Assistant**: Answer any questions based on the context of the patient's medical records.
- **Dark Mode**: Fully supports modern light and dark modes.

---

## Tech Stack

### Backend
- **Core**: FastAPI
- **Database**: SQLite (metadata and report events)
- **Vector Database**: ChromaDB (semantic search context for AI Chat)
- **AI Integration**: Google Generative AI (`gemini-1.5-flash`)
- **OCR Engine**: Pytesseract & pdf2image

### Frontend
- **Framework**: Next.js 16 (App Router, Tailwind CSS, TypeScript)
- **Visualization**: Recharts (for health trends charts)
- **Icons**: Lucide React

---

## Getting Started

### Prerequisites
- Python 3.10+
- Node.js 18+
- Tesseract OCR (required for pytesseract)

### Backend Setup

1. Navigate to the `backend` folder:
   ```bash
   cd backend
   ```
2. Install Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Create a `.env` file in the `backend` directory and add your Gemini API key:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ```
4. Start the backend server:
   ```bash
   python -m uvicorn main:app --reload --port 8000
   ```

### Frontend Setup

1. Navigate to the `frontend` folder:
   ```bash
   cd frontend
   ```
2. Install Node dependencies:
   ```bash
   npm install
   ```
3. Start the Next.js development server:
   ```bash
   npm run dev
   ```
4. Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Technical Bug Fixes (Latest Commit)

- **Resolved Report Vanishing**: Corrected mapping mismatch between Gemini JSON output (`name` key) and backend database lookup (`patient_name`). Reports are now correctly linked to the patient instead of default "Unknown Patient".
- **Chronological Sorting with Insertion Fallback**: Timeline events now fall back on `created_at` timestamp if the report has no explicit/parseable date. This ensures newly analyzed reports are sorted correctly and displayed immediately rather than getting hidden at the bottom of the timeline.

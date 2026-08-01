import sqlite3
import json
import os
from datetime import datetime

DB_NAME = "medical_brain.db"

def init_db():
    conn = sqlite3.connect(DB_NAME)
    cursor = conn.cursor()

    cursor.execute("PRAGMA table_info(reports)")
    columns = [row[1] for row in cursor.fetchall()]

    if columns and "record_id" not in columns:
        cursor.execute("ALTER TABLE reports RENAME TO reports_old")
        cursor.execute("""
            CREATE TABLE reports (
                record_id TEXT PRIMARY KEY,
                patient_name TEXT NOT NULL,
                report_date TEXT,
                full_analysis JSON,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        cursor.execute("SELECT patient_name, report_date, full_analysis, created_at FROM reports_old")
        for row in cursor.fetchall():
            patient, date, analysis, created = row
            safe_patient = str(patient or 'Unknown').replace(' ', '_').replace('/', '_')
            safe_date = str(date or 'Unknown').replace(' ', '_').replace('/', '_')
            rid = f"{safe_patient}_{safe_date}"
            cursor.execute(
                "INSERT OR IGNORE INTO reports (record_id, patient_name, report_date, full_analysis, created_at) VALUES (?, ?, ?, ?, ?)",
                (rid, patient, date, analysis, created)
            )
        cursor.execute("DROP TABLE reports_old")
    else:
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS reports (
                record_id TEXT PRIMARY KEY,
                patient_name TEXT NOT NULL,
                report_date TEXT,
                full_analysis JSON,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

    conn.commit()
    conn.close()

def add_report(analysis_data, frontend_patient_name: str = None):
    conn = sqlite3.connect(DB_NAME)
    cursor = conn.cursor()

    extracted_patient = "Unknown Patient"
    if isinstance(analysis_data, dict):
        extracted_patient = analysis_data.get("name") or analysis_data.get("patient_name") or "Unknown Patient"
    patient_name = frontend_patient_name if frontend_patient_name else extracted_patient

    events = analysis_data.get("events", [analysis_data]) if isinstance(analysis_data, dict) else analysis_data

    for event in events:
        report_date = event.get("date", "Unknown Date")
        safe_patient = str(patient_name).replace(' ', '_').replace('/', '_')
        safe_date = str(report_date).replace(' ', '_').replace('/', '_')
        record_id = f"{safe_patient}_{safe_date}"
        cursor.execute(
            "INSERT OR REPLACE INTO reports (record_id, patient_name, report_date, full_analysis) VALUES (?, ?, ?, ?)",
            (record_id, patient_name, report_date, json.dumps(event))
        )

    conn.commit()
    conn.close()

def get_all_patients():
    conn = sqlite3.connect(DB_NAME)
    cursor = conn.cursor()
    cursor.execute("SELECT DISTINCT patient_name FROM reports WHERE patient_name IS NOT NULL AND patient_name != 'Unknown'")
    rows = cursor.fetchall()
    conn.close()
    return [row[0] for row in rows]

def get_patient_timeline(patient_name: str = None):
    if not patient_name:
        return []
    conn = sqlite3.connect(DB_NAME)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM reports WHERE patient_name = ?", (patient_name,))
    rows = cursor.fetchall()
    timeline = []
    for row in rows:
        timeline.append({
            "id": row["record_id"],
            "patient_name": row["patient_name"],
            "report_date": row["report_date"],
            "analysis": json.loads(row["full_analysis"]),
            "created_at": row["created_at"]
        })
    conn.close()
    return timeline

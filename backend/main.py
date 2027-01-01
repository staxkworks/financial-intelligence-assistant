"""
FastAPI backend for the Financial Intelligence & Research Assistant.

Provides simple REST endpoints for:
- Uploading any annual report PDF (`/api/upload`)
- Listing / deleting uploaded PDFs (`/api/documents`)
- Asking questions about an uploaded PDF or the default corpus (`/api/chat`)
- Fetching multi-year comparison tables and YoY trends (`/api/comparison`, `/api/trends`)
"""

import sys
from pathlib import Path
from typing import Optional, List
from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

# Ensure the project root directory is on sys.path for local imports
root_dir = Path(__file__).resolve().parent.parent
if str(root_dir) not in sys.path:
    sys.path.insert(0, str(root_dir))

from backend.assistant import generate_financial_answer
from backend.doc_store import add_uploaded_pdf, list_uploaded_docs, delete_uploaded_doc
from financial_calculations.multi_year_comparison import (
    load_financial_data,
    extract_financial_metrics,
    build_comparison_table,
    calculate_yoy_and_trends,
)

# Initialize FastAPI application
app = FastAPI(
    title="Financial Eval API",
    description="Simple FastAPI backend for uploading annual reports and asking financial questions",
    version="1.1.0",
)

# Allow the Vite React frontend (localhost:5173) to call this API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Request schema for `/api/chat`
class ChatRequest(BaseModel):
    question: str
    doc_id: Optional[str] = None  # ID of uploaded PDF; if None, uses default corpus
    financial_year: Optional[str] = None
    financial_years: Optional[List[str]] = None


@app.get("/")
def read_root():
    """Simple health-check endpoint."""
    return {"status": "success", "message": "Financial Eval FastAPI backend is running!"}


@app.post("/api/upload")
async def upload_report(file: UploadFile = File(...)):
    """
    Upload any annual report PDF from the React chat box.
    Reads the PDF bytes, extracts text page-by-page, and returns a `doc_id`.
    """
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Please upload a valid .pdf annual report file.")

    try:
        file_bytes = await file.read()
        if not file_bytes:
            raise HTTPException(status_code=400, detail="The uploaded PDF file is empty.")

        # Parse and store the PDF in memory
        doc_info = add_uploaded_pdf(filename=file.filename, file_bytes=file_bytes)
        if doc_info["num_chunks"] == 0:
            raise HTTPException(
                status_code=400,
                detail="No readable text found in this PDF (it may be a scanned image PDF).",
            )

        return doc_info
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to process PDF: {str(e)}")


@app.get("/api/documents")
def get_documents():
    """List all uploaded annual reports currently stored in memory."""
    return {"documents": list_uploaded_docs()}


@app.delete("/api/documents/{doc_id}")
def remove_document(doc_id: str):
    """Remove an uploaded annual report from memory."""
    removed = delete_uploaded_doc(doc_id)
    if not removed:
        raise HTTPException(status_code=404, detail="Document not found.")
    return {"status": "deleted", "doc_id": doc_id}


@app.post("/api/chat")
def chat_endpoint(req: ChatRequest):
    """Answer a user question using either an uploaded PDF (`doc_id`) or the default corpus."""
    try:
        answer, citations = generate_financial_answer(
            user_question=req.question,
            doc_id=req.doc_id,
            financial_year=req.financial_year,
            financial_years=req.financial_years,
        )
        return {
            "answer": answer,
            "citations": citations,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/comparison")
def get_comparison():
    """Return multi-year financial comparison pivot table data."""
    try:
        raw_data = load_financial_data()
        metrics_data = extract_financial_metrics(raw_data)
        pivot_df, _ = build_comparison_table(metrics_data)

        if pivot_df.empty:
            return {"pivot_table": [], "columns": [], "categories": []}

        return {
            "pivot_table": pivot_df.to_dict(orient="records"),
            "columns": pivot_df.columns.tolist(),
            "categories": pivot_df["Category"].unique().tolist(),
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/trends")
def get_trends():
    """Return year-over-year (YoY) growth trends and chart series data."""
    try:
        raw_data = load_financial_data()
        metrics_data = extract_financial_metrics(raw_data)
        _, long_df = build_comparison_table(metrics_data)

        if long_df.empty:
            return {"trends": [], "chart_data": [], "categories": []}

        return {
            "trends": calculate_yoy_and_trends(long_df),
            "chart_data": long_df.to_dict(orient="records"),
            "categories": long_df["Category"].unique().tolist(),
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.main:app", host="0.0.0.0", port=8000, reload=True)

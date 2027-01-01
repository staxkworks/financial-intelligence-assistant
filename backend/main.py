"""
Simple FastAPI backend for the domain-agnostic PDF Research Assistant.

Endpoints:
- GET    /                              Health check
- POST   /api/upload                    Upload & process any PDF into an isolated store
- GET    /api/documents                 List all uploaded documents with derived metadata
- GET    /api/documents/{doc_id}        Get details, sections, and per-page stats for one PDF
- GET    /api/documents/{doc_id}/tables Get extracted tables for one PDF
- DELETE /api/documents/{doc_id}        Delete a document and its isolated index
- POST   /api/chat                      Ask a question scoped strictly to one `doc_id`
"""

import sys
from pathlib import Path
from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

# Ensure project root is on sys.path for `config`, `src`, and `backend` imports
root_dir = Path(__file__).resolve().parent.parent
if str(root_dir) not in sys.path:
    sys.path.insert(0, str(root_dir))

from backend.assistant import answer_question
from backend.doc_store import (
    add_uploaded_pdf,
    get_document,
    list_uploaded_docs,
    delete_uploaded_doc,
)

app = FastAPI(
    title="Document Intelligence API",
    description="Domain-agnostic FastAPI backend for uploading any PDF and asking grounded questions",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ChatRequest(BaseModel):
    doc_id: str
    question: str


@app.get("/")
def health_check():
    """Health check endpoint."""
    return {"status": "ok", "message": "Document Intelligence API is running."}


@app.post("/api/upload")
async def upload_pdf(file: UploadFile = File(...)):
    """Upload any PDF, validate edge cases, parse text & tables, and isolate its index."""
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Please upload a valid .pdf file.")

    try:
        file_bytes = await file.read()
        return add_uploaded_pdf(filename=file.filename, file_bytes=file_bytes)
    except ValueError as exc:
        # Clear validation errors (empty, encrypted, scanned, oversized, zero pages)
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to process PDF: {exc}")


@app.get("/api/documents")
def get_documents():
    """List all uploaded documents."""
    return {"documents": list_uploaded_docs()}


@app.get("/api/documents/{doc_id}")
def get_document_overview(doc_id: str):
    """Return metadata, detected sections, and per-page stats for one document."""
    record = get_document(doc_id)
    if not record:
        raise HTTPException(status_code=404, detail="Document not found.")
    return {
        "doc_id": record["doc_id"],
        "filename": record["filename"],
        "title": record["title"],
        "entity": record["entity"],
        "num_pages": record["num_pages"],
        "word_count": record["word_count"],
        "table_count": record["table_count"],
        "chunk_count": len(record.get("chunks", [])),
        "sections": record.get("sections", []),
        "page_stats": record.get("page_stats", []),
        "vector_indexed": record.get("vector_indexed", False),
    }


@app.get("/api/documents/{doc_id}/tables")
def get_document_tables(doc_id: str):
    """Return all tables extracted from one uploaded PDF."""
    record = get_document(doc_id)
    if not record:
        raise HTTPException(status_code=404, detail="Document not found.")
    return {
        "doc_id": record["doc_id"],
        "title": record["title"],
        "tables": record.get("tables", []),
    }


@app.delete("/api/documents/{doc_id}")
def remove_document(doc_id: str):
    """Delete a document's stored data and isolated vector index."""
    if not delete_uploaded_doc(doc_id):
        raise HTTPException(status_code=404, detail="Document not found.")
    return {"status": "deleted", "doc_id": doc_id}


@app.post("/api/chat")
def chat(req: ChatRequest):
    """Answer a question using ONLY the selected document (`doc_id`)."""
    if not req.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty.")
    try:
        answer, citations = answer_question(doc_id=req.doc_id, question=req.question.strip())
        return {"answer": answer, "citations": citations}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.main:app", host="0.0.0.0", port=8000, reload=True)

"""
Simple in-memory document store for user-uploaded annual report PDFs.

How it works:
1. When a user uploads a PDF in the React chat box, we extract text page-by-page
   using PyMuPDF (`pymupdf`).
2. Each page is split into small overlapping text chunks so we can find the most
   relevant sections for any question without exceeding LLM token limits.
3. All chunks are stored in memory in `UPLOADED_DOCS` keyed by a short `doc_id`.
"""

import re
import uuid
from typing import Dict, List, Any
import pymupdf  # PyMuPDF library for fast PDF text extraction


# In-memory dictionary holding all uploaded reports for the current server session.
# Structure: { doc_id: { "doc_id": str, "filename": str, "num_pages": int, "chunks": list } }
UPLOADED_DOCS: Dict[str, Dict[str, Any]] = {}

# Common English stop words ignored when scoring keyword relevance
STOP_WORDS = {
    "the", "a", "an", "is", "are", "was", "were", "in", "on", "at", "to", "for",
    "of", "and", "or", "by", "with", "from", "as", "what", "which", "how", "did",
    "does", "do", "this", "that", "these", "those", "be", "been", "has", "have",
    "had", "it", "its", "their", "about", "tell", "me", "give", "show", "please",
}


def chunk_text(text: str, chunk_size: int = 1200, overlap: int = 200) -> List[str]:
    """Split a long page string into overlapping character chunks."""
    cleaned = " ".join(text.split())  # Normalize extra spaces and newlines
    if not cleaned:
        return []
    if len(cleaned) <= chunk_size:
        return [cleaned]

    chunks = []
    start = 0
    while start < len(cleaned):
        end = start + chunk_size
        chunks.append(cleaned[start:end])
        if end >= len(cleaned):
            break
        start += chunk_size - overlap  # Step forward while keeping overlap
    return chunks


def add_uploaded_pdf(filename: str, file_bytes: bytes) -> Dict[str, Any]:
    """
    Parse an uploaded PDF from raw bytes, chunk its pages, and save it in memory.
    Returns a summary dictionary with `doc_id`, `filename`, `num_pages`, and `num_chunks`.
    """
    # Open the PDF directly from memory bytes (no temporary file needed on disk)
    pdf_doc = pymupdf.open(stream=file_bytes, filetype="pdf")
    num_pages = len(pdf_doc)
    chunks: List[Dict[str, Any]] = []

    for page_index in range(num_pages):
        page = pdf_doc[page_index]
        page_text = page.get_text("text") or ""
        page_chunks = chunk_text(page_text)

        for chunk in page_chunks:
            chunks.append({
                "text": chunk,
                "page_number": page_index + 1,  # 1-based page number for citations
                "source": filename,
                "financial_year": "Uploaded PDF",
            })

    pdf_doc.close()

    # Generate a short unique ID for this uploaded report
    doc_id = str(uuid.uuid4())[:8]
    UPLOADED_DOCS[doc_id] = {
        "doc_id": doc_id,
        "filename": filename,
        "num_pages": num_pages,
        "chunks": chunks,
    }

    return {
        "doc_id": doc_id,
        "filename": filename,
        "num_pages": num_pages,
        "num_chunks": len(chunks),
    }


def search_uploaded_doc(doc_id: str, query: str, top_k: int = 8) -> List[Dict[str, Any]]:
    """
    Find the top-k most relevant chunks from a specific uploaded PDF using
    simple keyword matching (plus a bonus if the exact query phrase appears).
    """
    doc = UPLOADED_DOCS.get(doc_id)
    if not doc:
        return []

    chunks = doc["chunks"]
    if not chunks:
        return []

    # Extract meaningful lowercase query tokens
    raw_tokens = re.findall(r"[a-z0-9]+", query.lower())
    keywords = [t for t in raw_tokens if t not in STOP_WORDS and len(t) > 1]
    query_lower = query.lower().strip()

    # If the user asked something very generic (e.g., "summarize this report"),
    # return the opening pages + a few evenly spaced chunks across the report.
    if not keywords:
        return chunks[:top_k]

    scored = []
    for idx, chunk in enumerate(chunks):
        text_lower = chunk["text"].lower()
        # Count how many unique keywords appear and their total frequency
        unique_hits = sum(1 for kw in set(keywords) if kw in text_lower)
        total_hits = sum(text_lower.count(kw) for kw in keywords)
        phrase_bonus = 5 if query_lower in text_lower else 0
        score = (unique_hits * 3) + total_hits + phrase_bonus
        scored.append((score, idx, chunk))

    # Sort highest score first; tie-break by earlier page order
    scored.sort(key=lambda item: (-item[0], item[1]))

    # Take top_k chunks (if everything scored 0, still return the first few pages)
    top_chunks = [item[2] for item in scored[:top_k]]
    return top_chunks


def list_uploaded_docs() -> List[Dict[str, Any]]:
    """Return metadata for all currently uploaded PDFs."""
    return [
        {
            "doc_id": d["doc_id"],
            "filename": d["filename"],
            "num_pages": d["num_pages"],
            "num_chunks": len(d["chunks"]),
        }
        for d in UPLOADED_DOCS.values()
    ]


def delete_uploaded_doc(doc_id: str) -> bool:
    """Remove an uploaded PDF from memory. Returns True if it existed."""
    return UPLOADED_DOCS.pop(doc_id, None) is not None

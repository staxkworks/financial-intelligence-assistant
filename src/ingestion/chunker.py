"""
Domain-agnostic text chunker.
Splits extracted pages into overlapping chunks tagged with document ID,
source filename, title, page number, and detected section.
"""

from typing import List, Dict, Any, Optional
from config import CHUNK_SIZE, CHUNK_OVERLAP


def _section_for_page(page_num: int, sections: Optional[List[Dict[str, Any]]]) -> str:
    """Find the most recent section heading on or before `page_num`."""
    if not sections:
        return "General"
    current = "General"
    for sec in sections:
        if sec.get("page_number", 0) <= page_num:
            current = sec.get("title", current)
        else:
            break
    return current


def create_chunks(
    pages: List[Dict[str, Any]],
    doc_id: str,
    title: str = "",
    sections: Optional[List[Dict[str, Any]]] = None,
    chunk_size: int = CHUNK_SIZE,
    overlap: int = CHUNK_OVERLAP,
) -> List[Dict[str, Any]]:
    """Split each page's text into overlapping chunks with clean generic metadata."""
    all_chunks: List[Dict[str, Any]] = []
    step = max(chunk_size - overlap, 100)

    for page in pages:
        text = " ".join((page.get("text") or "").split())
        if not text:
            continue

        page_num = int(page.get("page_number", 1))
        source_name = page.get("source", "document.pdf")
        section = _section_for_page(page_num, sections)

        start = 0
        while start < len(text):
            end = start + chunk_size
            chunk_text = text[start:end]
            all_chunks.append({
                "text": chunk_text,
                "metadata": {
                    "doc_id": doc_id,
                    "title": title or source_name,
                    "source": source_name,
                    "page_number": page_num,
                    "section": section,
                },
            })
            if end >= len(text):
                break
            start += step

    return all_chunks

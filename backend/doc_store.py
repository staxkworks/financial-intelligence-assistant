"""
Per-document isolated storage manager built directly on top of `src/`.

Each uploaded PDF is saved in its own folder:
    <STORAGE_DIR>/<doc_id>/data.json
And indexed in its own isolated ChromaDB collection:
    doc_<doc_id>
So data and search results from different documents NEVER mix.
"""

import json
import shutil
import uuid
from pathlib import Path
from typing import Dict, Any, List, Optional

from config import STORAGE_DIR
from src.ingestion.pdf_parser import extract_pdf_data
from src.ingestion.chunker import create_chunks
from src.retrieval.vector_store import index_document_chunks, delete_doc_collection


def _doc_path(doc_id: str) -> Path:
    """Return the path to a document's isolated JSON file."""
    return STORAGE_DIR / doc_id / "data.json"


def _summary(record: Dict[str, Any]) -> Dict[str, Any]:
    """Return lightweight document metadata for lists and headers."""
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
        "vector_indexed": record.get("vector_indexed", False),
    }


def add_uploaded_pdf(filename: str, file_bytes: bytes) -> Dict[str, Any]:
    """
    Validate, parse, chunk, store, and index a single uploaded PDF in isolation.
    Uses the existing `src/ingestion` and `src/retrieval` modules.
    """
    # 1. Extract text, tables, and auto-derived metadata via src/ingestion/pdf_parser.py
    parsed = extract_pdf_data(file_bytes=file_bytes, filename=filename)

    # 2. Generate a unique isolated document ID
    doc_id = str(uuid.uuid4())[:8]

    # 3. Chunk text with generic metadata via src/ingestion/chunker.py
    chunks = create_chunks(
        pages=parsed["pages"],
        doc_id=doc_id,
        title=parsed["title"],
        sections=parsed["sections"],
    )

    # 4. Index chunks in an isolated ChromaDB collection (optional; falls back cleanly)
    vector_indexed = index_document_chunks(doc_id=doc_id, chunks=chunks)

    # 5. Save per-document JSON to disk so results stay isolated & survive restarts
    record = {
        "doc_id": doc_id,
        "filename": parsed["filename"],
        "title": parsed["title"],
        "entity": parsed["entity"],
        "num_pages": parsed["num_pages"],
        "word_count": parsed["word_count"],
        "table_count": parsed["table_count"],
        "sections": parsed["sections"],
        "page_stats": [
            {
                "page_number": p["page_number"],
                "word_count": p["word_count"],
                "table_count": p["table_count"],
            }
            for p in parsed["pages"]
        ],
        "tables": parsed["tables"],
        "chunks": chunks,
        "vector_indexed": vector_indexed,
    }

    out_file = _doc_path(doc_id)
    out_file.parent.mkdir(parents=True, exist_ok=True)
    out_file.write_text(json.dumps(record, ensure_ascii=False), encoding="utf-8")

    return _summary(record)


def get_document(doc_id: str) -> Optional[Dict[str, Any]]:
    """Load a single document's full stored record, or None if not found."""
    path = _doc_path(doc_id)
    if not path.exists():
        return None
    return json.loads(path.read_text(encoding="utf-8"))


def list_uploaded_docs() -> List[Dict[str, Any]]:
    """List metadata summaries for all uploaded documents."""
    if not STORAGE_DIR.exists():
        return []
    docs = []
    for folder in sorted(STORAGE_DIR.iterdir()):
        data_file = folder / "data.json"
        if data_file.is_file():
            try:
                record = json.loads(data_file.read_text(encoding="utf-8"))
                docs.append(_summary(record))
            except Exception:
                continue
    return docs


def delete_uploaded_doc(doc_id: str) -> bool:
    """Remove a document's folder and its isolated ChromaDB collection."""
    folder = STORAGE_DIR / doc_id
    if not folder.exists():
        return False
    shutil.rmtree(folder, ignore_errors=True)
    delete_doc_collection(doc_id)
    return True

"""
Thin assistant wrapper connecting the FastAPI backend to `src/retrieval/search.py`
and `src/rag/llm.py`. Always scopes answers strictly to ONE selected document.
"""

from typing import Tuple, List, Dict, Any
from config import DEFAULT_TOP_K
from backend.doc_store import get_document
from src.retrieval.search import search_document
from src.rag.llm import generate_answer_from_chunks


def answer_question(doc_id: str, question: str, top_k: int = DEFAULT_TOP_K) -> Tuple[str, List[Dict[str, Any]]]:
    """Retrieve chunks strictly from `doc_id` and generate a grounded answer."""
    record = get_document(doc_id)
    if not record:
        return "Document not found. Please upload a PDF first.", []

    results = search_document(
        doc_id=doc_id,
        query=question,
        chunks=record.get("chunks", []),
        top_k=top_k,
    )
    docs = results.get("documents", [[]])[0]
    metadatas = results.get("metadatas", [[]])[0]

    return generate_answer_from_chunks(
        question=question,
        docs=docs,
        metadatas=metadatas,
        doc_title=record.get("title", record.get("filename", "Uploaded Document")),
    )

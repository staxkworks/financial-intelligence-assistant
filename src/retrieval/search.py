"""
Per-document hybrid search (vector similarity + BM25/keyword ranking).

Always searches strictly inside ONE document's chunks/index (`doc_id`),
so results from unrelated PDFs never mix.
"""

import re
from typing import List, Dict, Any
from config import DEFAULT_TOP_K
from .vector_store import get_doc_collection

# Minimal generic stop-words list for keyword scoring fallback
_STOP_WORDS = {
    "the", "a", "an", "is", "are", "was", "were", "in", "on", "at", "to", "for",
    "of", "and", "or", "by", "with", "from", "as", "what", "which", "how", "did",
    "does", "do", "this", "that", "these", "those", "be", "been", "has", "have",
    "had", "it", "its", "their", "about", "tell", "me", "give", "show", "please",
}


def _keyword_search(query: str, chunks: List[Dict[str, Any]], top_k: int) -> List[Dict[str, Any]]:
    """Simple, fast keyword + exact-phrase scorer over a document's chunks."""
    if not chunks:
        return []

    tokens = [t for t in re.findall(r"\w+", query.lower()) if t not in _STOP_WORDS and len(t) > 1]
    query_lower = query.lower().strip()

    if not tokens:
        return chunks[:top_k]

    scored = []
    for idx, chunk in enumerate(chunks):
        text_lower = chunk["text"].lower()
        unique_hits = sum(1 for kw in set(tokens) if kw in text_lower)
        total_hits = sum(text_lower.count(kw) for kw in tokens)
        phrase_bonus = 5 if query_lower in text_lower else 0
        score = (unique_hits * 3) + total_hits + phrase_bonus
        scored.append((score, idx, chunk))

    scored.sort(key=lambda item: (-item[0], item[1]))
    return [item[2] for item in scored[:top_k]]


def search_document(
    doc_id: str,
    query: str,
    chunks: List[Dict[str, Any]],
    top_k: int = DEFAULT_TOP_K,
) -> Dict[str, Any]:
    """
    Search a single document using:
    1. Its isolated ChromaDB collection (if indexed), combined with
    2. Simple keyword ranking over its chunks using Reciprocal Rank Fusion (RRF).
    """
    kw_results = _keyword_search(query, chunks, top_k=max(top_k * 2, 10))

    dense_results: List[Dict[str, Any]] = []
    collection = get_doc_collection(doc_id)
    if collection is not None:
        try:
            res = collection.query(
                query_texts=[query],
                n_results=min(max(top_k * 2, 10), max(len(chunks), 1)),
                include=["documents", "metadatas"],
            )
            docs = res.get("documents", [[]])[0]
            metas = res.get("metadatas", [[]])[0]
            dense_results = [{"text": d, "metadata": m} for d, m in zip(docs, metas)]
        except Exception:
            dense_results = []

    # Fuse rankings with simple RRF so both exact keywords and semantic matches win
    rrf_k = 60
    scores: Dict[str, float] = {}
    lookup: Dict[str, Dict[str, Any]] = {}

    for rank, item in enumerate(kw_results):
        key = item["text"]
        scores[key] = scores.get(key, 0.0) + 1.0 / (rrf_k + rank + 1)
        lookup[key] = item

    for rank, item in enumerate(dense_results):
        key = item["text"]
        scores[key] = scores.get(key, 0.0) + 1.0 / (rrf_k + rank + 1)
        lookup[key] = item

    ranked = sorted(scores.items(), key=lambda pair: -pair[1])
    top_items = [lookup[k] for k, _ in ranked[:top_k]]

    return {
        "documents": [[item["text"] for item in top_items]],
        "metadatas": [[item["metadata"] for item in top_items]],
    }

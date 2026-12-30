import re
import os
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field

try:
    from .embeddings import model
    from .vector_store import collection
except ImportError:
    from embeddings import model
    from vector_store import collection

from rank_bm25 import BM25Okapi
from sentence_transformers import CrossEncoder

class SearchQuery(BaseModel):
    user_query: str = Field(min_length=3)
    top_k: int = Field(default=5, gt=0, le=20)
    financial_year: Optional[str] = None
    financial_years: Optional[List[str]] = Field(default=None, min_length=1)

_cross_encoder = None
def get_cross_encoder():
    global _cross_encoder
    if _cross_encoder is None:
        try:
            _cross_encoder = CrossEncoder("cross-encoder/ms-marco-MiniLM-L-6-v2")
        except Exception:
            _cross_encoder = None
    return _cross_encoder

_bm25_index = None
_bm25_corpus_texts = []
_bm25_corpus_metadatas = []

def initialize_bm25():
    global _bm25_index, _bm25_corpus_texts, _bm25_corpus_metadatas
    if _bm25_index is not None:
        return
    try:
        data = collection.get(include=["documents", "metadatas"])
        _bm25_corpus_texts = data.get("documents", [])
        _bm25_corpus_metadatas = data.get("metadatas", [])
        if _bm25_corpus_texts:
            tokenized_corpus = [doc.lower().split() for doc in _bm25_corpus_texts]
            _bm25_index = BM25Okapi(tokenized_corpus)
    except Exception as e:
        print(f"Warning: BM25 init error: {e}")
        _bm25_index = None

initialize_bm25()


def extract_year_from_query(query: str) -> Optional[str]:
    query_upper = query.upper()
    match_fy = re.search(r'FY\s*(20\d{2}|\d{2})', query_upper)
    if match_fy:
        val = match_fy.group(1)
        if len(val) == 2:
            return f"FY20{val}"
        return f"FY{val}"
    match_year = re.search(r'\b(202[4-6])\b', query)
    if match_year:
        return f"FY{match_year.group(1)}"
    return None

def hybrid_search(user_query: str, top_k: int = 5, financial_year: Optional[str] = None, financial_years: Optional[List[str]] = None) -> Dict[str, Any]:
    query_fy = extract_year_from_query(user_query)
    # Prioritize query year if explicitly mentioned in user query over sidebar filters
    detected_fy = query_fy or financial_year
    
    where_filter = None
    if financial_years:
        if query_fy and query_fy in financial_years:
            where_filter = {"financial_year": query_fy}
        elif query_fy:
            where_filter = {"financial_year": query_fy}
        else:
            where_filter = {"financial_year": {"$in": financial_years}}
    elif detected_fy:
        where_filter = {"financial_year": detected_fy}

    dense_n = max(top_k * 3, 15)
    query_params = {
        "query_texts": [user_query],
        "n_results": dense_n,
        "include": ["documents", "metadatas", "distances"]
    }
    if where_filter:
        query_params["where"] = where_filter

    dense_results = collection.query(**query_params)
    dense_docs = dense_results.get("documents", [[]])[0]
    dense_metas = dense_results.get("metadatas", [[]])[0]
    dense_rank_map = {doc: i for i, doc in enumerate(dense_docs)}

    sparse_docs = []
    sparse_metas = []
    if _bm25_index and _bm25_corpus_texts:
        tokenized_query = user_query.lower().split()
        bm25_scores = _bm25_index.get_scores(tokenized_query)
        sorted_indices = sorted(range(len(bm25_scores)), key=lambda i: bm25_scores[i], reverse=True)
        count = 0
        for idx in sorted_indices:
            if count >= dense_n:
                break
            meta = _bm25_corpus_metadatas[idx]
            fy_meta = meta.get("financial_year")
            if financial_years and fy_meta not in financial_years and (not query_fy or fy_meta != query_fy):
                continue
            if detected_fy and fy_meta != detected_fy and not financial_years:
                continue
            sparse_docs.append(_bm25_corpus_texts[idx])
            sparse_metas.append(meta)
            count += 1

    sparse_rank_map = {doc: i for i, doc in enumerate(sparse_docs)}
    rrf_k = 60
    combined_scores = {}
    doc_meta_map = {}
    all_candidate_docs = list(set(dense_docs + sparse_docs))

    for doc in all_candidate_docs:
        score = 0.0
        if doc in dense_rank_map:
            score += 1.0 / (rrf_k + dense_rank_map[doc] + 1)
            idx = dense_docs.index(doc)
            doc_meta_map[doc] = dense_metas[idx]
        if doc in sparse_rank_map:
            score += 1.0 / (rrf_k + sparse_rank_map[doc] + 1)
            if doc not in doc_meta_map:
                idx = sparse_docs.index(doc)
                doc_meta_map[doc] = sparse_metas[idx]
        combined_scores[doc] = score

    sorted_candidates = sorted(all_candidate_docs, key=lambda d: combined_scores[d], reverse=True)
    rerank_pool = sorted_candidates[:max(top_k * 2, 10)]

    ce = get_cross_encoder()
    if ce and rerank_pool:
        pairs = [[user_query, doc] for doc in rerank_pool]
        try:
            ce_scores = ce.predict(pairs)
            scored_pool = sorted(zip(rerank_pool, ce_scores), key=lambda x: x[1], reverse=True)
            final_docs = [item[0] for item in scored_pool[:top_k]]
        except Exception:
            final_docs = rerank_pool[:top_k]
    else:
        final_docs = rerank_pool[:top_k]

    unique_docs = []
    unique_metas = []
    seen = set()
    for doc in final_docs:
        snippet = doc.strip()
        if snippet not in seen:
            seen.add(snippet)
            meta = doc_meta_map.get(doc, {})
            formatted_meta = {
                "source": meta.get("source", "Infosys Annual Report"),
                "financial_year": meta.get("financial_year", "Unknown"),
                "page_number": meta.get("page_number", "Unknown")
            }
            unique_docs.append(doc)
            unique_metas.append(formatted_meta)

    if not unique_docs:
        return {"documents": [[]], "metadatas": [[]], "distances": [[]], "unanswerable": True}

    return {
        "documents": [unique_docs[:top_k]],
        "metadatas": [unique_metas[:top_k]],
        "distances": [[0.0] * min(len(unique_docs), top_k)],
        "unanswerable": False
    }

def retrieve_all(user_query: str, top_k: int = 5) -> Dict[str, Any]:
    return hybrid_search(user_query, top_k=top_k)

def retrieve_by_year(user_query: str, financial_year: str, top_k: int = 5) -> Dict[str, Any]:
    return hybrid_search(user_query, top_k=top_k, financial_year=financial_year)

def retrieve_multiple_years(user_query: str, financial_years: List[str], top_k: int = 5) -> Dict[str, Any]:
    return hybrid_search(user_query, top_k=top_k, financial_years=financial_years)

def search_documents(user_query: str, top_k: int = 5) -> Dict[str, Any]:
    return hybrid_search(user_query, top_k=top_k)


"""
Per-document isolated ChromaDB vector store.

Each uploaded PDF gets its OWN ChromaDB collection named `doc_<doc_id>`,
so results from different documents can NEVER mix.
"""

from typing import List, Dict, Any
from config import CHROMA_DB_PATH
from .embeddings import get_embedding_model

_client = None


def _get_client():
    """Lazily initialize the persistent ChromaDB client."""
    global _client
    if _client is None:
        import chromadb
        _client = chromadb.PersistentClient(path=CHROMA_DB_PATH)
    return _client


def _collection_name(doc_id: str) -> str:
    """Build a valid, isolated ChromaDB collection name for a single document."""
    safe = "".join(ch if ch.isalnum() or ch in "_-" else "_" for ch in doc_id)
    return f"doc_{safe}"


def index_document_chunks(doc_id: str, chunks: List[Dict[str, Any]]) -> bool:
    """
    Embed and store chunks in an isolated collection for `doc_id`.
    Returns True if ChromaDB indexing succeeded, False if it fell back cleanly.
    """
    if not chunks:
        return False
    try:
        client = _get_client()
        col_name = _collection_name(doc_id)

        # Recreate collection cleanly if the same doc_id is re-indexed
        try:
            client.delete_collection(col_name)
        except Exception:
            pass

        collection = client.get_or_create_collection(name=col_name)
        texts = [c["text"] for c in chunks]
        metadatas = [c["metadata"] for c in chunks]
        ids = [f"{doc_id}_chunk_{i}" for i in range(len(chunks))]

        model = get_embedding_model()
        embeddings = model.encode(texts).tolist()

        collection.add(
            ids=ids,
            documents=texts,
            embeddings=embeddings,
            metadatas=metadatas,
        )
        return True
    except Exception as exc:
        print(f"Warning: vector indexing skipped for {doc_id} ({exc})")
        return False


def get_doc_collection(doc_id: str):
    """Return the ChromaDB collection for `doc_id`, or None if unavailable."""
    try:
        client = _get_client()
        return client.get_collection(name=_collection_name(doc_id))
    except Exception:
        return None


def delete_doc_collection(doc_id: str) -> None:
    """Delete the isolated ChromaDB collection for `doc_id` if it exists."""
    try:
        client = _get_client()
        client.delete_collection(name=_collection_name(doc_id))
    except Exception:
        pass

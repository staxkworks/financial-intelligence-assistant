"""
Lazy embedding model loader.
Uses the model configured in `config.py` without loading weights at import time.
"""

from config import EMBEDDING_MODEL

_model = None


def get_embedding_model():
    """Load the sentence-transformer embedding model on first use."""
    global _model
    if _model is None:
        from sentence_transformers import SentenceTransformer
        _model = SentenceTransformer(EMBEDDING_MODEL)
    return _model

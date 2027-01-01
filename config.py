"""
Centralized configuration for the domain-agnostic PDF Research Assistant.
All models, chunking parameters, upload limits, and storage paths live here.
"""

import os
from pathlib import Path
from dotenv import load_dotenv

# Load environment variables from .env if present
load_dotenv(override=True)

# API configuration (Google Gemini via OpenAI-compatible endpoint)
GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY")
GOOGLE_BASE_URL = os.getenv(
    "GOOGLE_BASE_URL",
    "https://generativelanguage.googleapis.com/v1beta/openai/",
)

# LLM models tried in fallback order
DEFAULT_MODELS = [
    "gemini-2.5-flash",
    "gemini-2.0-flash",
    "gemini-1.5-flash",
]

# Embedding and optional reranker models
EMBEDDING_MODEL = os.getenv("EMBEDDING_MODEL", "all-MiniLM-L6-v2")
CROSS_ENCODER_MODEL = os.getenv(
    "CROSS_ENCODER_MODEL",
    "cross-encoder/ms-marco-MiniLM-L-6-v2",
)

# Text chunking parameters
CHUNK_SIZE = int(os.getenv("CHUNK_SIZE", "1200"))
CHUNK_OVERLAP = int(os.getenv("CHUNK_OVERLAP", "200"))

# Retrieval parameters
DEFAULT_TOP_K = int(os.getenv("DEFAULT_TOP_K", "6"))

# Upload validation limits
MAX_UPLOAD_MB = int(os.getenv("MAX_UPLOAD_MB", "50"))
MAX_PAGES = int(os.getenv("MAX_PAGES", "500"))
MIN_TEXT_CHARS = int(os.getenv("MIN_TEXT_CHARS", "20"))

# Per-document storage paths (each PDF gets its own isolated folder & index)
STORAGE_DIR = Path(os.getenv("STORAGE_DIR", "./data/documents"))
CHROMA_DB_PATH = os.getenv("CHROMA_DB_PATH", "./chroma_db")

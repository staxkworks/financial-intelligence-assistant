"""
Centralized Configuration Module for Financial Intelligence & Research Assistant.
Stores environment variables, API endpoints, model definitions, and database paths.
"""

import os
from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv(override=True)

# Google Gemini API key configuration (via OpenAI-compatible endpoint)
GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY")
GOOGLE_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai/"

# ChromaDB vector store path
CHROMA_DB_PATH = "./chroma_db"

# Supported LLM models in fallback order
DEFAULT_MODELS = [
    "gemini-3.5-flash-lite",
    "gemini-2.5-flash",
    "gemini-1.5-flash"
]

# Default retrieval parameters
DEFAULT_TOP_K = 8

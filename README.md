# Document Intelligence — Domain-Agnostic PDF Research Assistant

Upload **any PDF** (research papers, legal contracts, product manuals, financial reports, etc.) and ask grounded questions with exact page citations, extracted tables, and document structure analytics.

## Key Features

- **Any-PDF Runtime Upload:** Upload or drag-and-drop any `.pdf` right inside the React chat box.
- **Per-Document Isolation:** Every PDF gets its own folder (`data/documents/<doc_id>/`) and its own ChromaDB collection (`doc_<doc_id>`), so results never mix.
- **Automatic Metadata Extraction:** Derives document title, author/entity, table of contents/sections, page stats, and tables directly from the PDF.
- **Edge-Case Handling:** Validates empty, encrypted/password-protected, corrupted, oversized, and scanned (image-only) PDFs with clear error messages.
- **Strict Grounding:** Answers strictly from the selected document's context with page citations; says *"I could not find this information in the uploaded document."* when missing.
- **Extracted Tables & Document Overview:** Inspect/filter/export extracted PDF tables as CSV and visualize word density per page.

## Project Structure

- `config.py` — Centralized settings (API keys, models, chunk size, overlap, limits, storage paths)
- `src/ingestion/pdf_parser.py` — PDF validation, text + table extraction, metadata/section detection
- `src/ingestion/chunker.py` — Overlapping text chunking with page/section metadata
- `src/retrieval/embeddings.py` — Lazy sentence-transformer embedding loader
- `src/retrieval/vector_store.py` — Per-document isolated ChromaDB collections
- `src/retrieval/search.py` — Per-document hybrid search (vector + keyword via RRF)
- `src/rag/llm.py` — Grounded Gemini answer generation with page citations
- `backend/doc_store.py` — Per-document storage manager calling `src/`
- `backend/assistant.py` — Thin Q&A wrapper calling `src/retrieval` and `src/rag`
- `backend/main.py` — FastAPI REST API (`/api/upload`, `/api/documents`, `/api/chat`, etc.)
- `frontend/` — React + Vite + Tailwind web interface
- `tests/test_document_pipeline.py` — Unit tests across unrelated PDFs and edge cases

## Quick Start

1. Set `GOOGLE_API_KEY` in `.env` in the repository root.
2. Start the FastAPI backend:
   ```powershell
   .venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
   ```
3. Start the React frontend:
   ```powershell
   cd frontend
   npm run dev
   ```
4. Open `http://localhost:5173`, upload any PDF, and start asking questions.

## Run Tests

```powershell
.venv\Scripts\python.exe -m unittest tests/test_document_pipeline.py
```

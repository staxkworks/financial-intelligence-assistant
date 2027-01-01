# Document Intelligence — Domain-Agnostic PDF RAG Assistant

Upload **any PDF** (research papers, legal contracts, product manuals, financial reports, etc.) and ask grounded questions with exact page and section citations, extracted tables, and document structure analytics.

## Key Features

- **Any-PDF Runtime Upload:** Upload or drag-and-drop any `.pdf` directly inside the chat interface.
- **Per-Document Isolation:** Every PDF is stored in its own folder (`data/documents/<doc_id>/data.json`) and indexed in its own ChromaDB collection (`doc_<doc_id>`), preventing cross-document leakage.
- **Automatic Metadata & Table Extraction:** Uses PyMuPDF to derive title, author/entity, table of contents/sections, word counts, and bordered tables (converted to Markdown for search and exportable as CSV).
- **Hybrid Retrieval (RRF):** Combines dense vector search (`all-MiniLM-L6-v2` via ChromaDB) with keyword ranking fused via Reciprocal Rank Fusion.
- **Strict Grounding:** Answers strictly from the selected document's context with page/section citations; explicitly declines when information is absent.
- **Edge-Case Validation:** Rejects empty, corrupted, encrypted/password-protected, oversized, zero-page, and scanned (image-only) PDFs with clear error messages.

## Project Structure

```text
├── config.py                     # Centralized settings (API, models, chunking, limits, paths)
├── src/
│   ├── ingestion/
│   │   ├── pdf_parser.py         # Validation, text/table extraction, metadata & TOC detection
│   │   └── chunker.py            # Overlapping chunking with page/section metadata
│   ├── retrieval/
│   │   ├── embeddings.py         # Lazy sentence-transformer loader
│   │   ├── vector_store.py       # Isolated per-document ChromaDB collections
│   │   └── search.py             # Hybrid search (vector + keyword via RRF)
│   ├── rag/
│   │   └── llm.py                # Grounded Gemini answer generation with citations
│   └── evaluation/
│       └── evaluation_question.py# Generic evaluation question templates
├── backend/
│   ├── doc_store.py              # Per-document storage manager calling src/
│   ├── assistant.py              # Q&A wrapper scoped strictly to one doc_id
│   └── main.py                   # FastAPI REST API
├── frontend/                     # React + Vite + Tailwind UI
├── tests/
│   └── test_document_pipeline.py # Multi-PDF, isolation, and edge-case tests
├── CHANGES_MADE.txt              # Summary of the domain-agnostic refactor
└── requirements.txt              # Python dependencies
```

## Quick Start

### 1. Environment Setup

Create a virtual environment and install dependencies:

```powershell
py -3.11 -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

Create a `.env` file in the repository root:

```env
GOOGLE_API_KEY=your_google_api_key
```

### 2. Run the Backend (FastAPI)

```powershell
.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

### 3. Run the Frontend (React + Vite)

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`, upload any `.pdf`, and start asking questions.

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/` | Health check |
| `POST` | `/api/upload` | Upload, validate, parse, and index a PDF |
| `GET` | `/api/documents` | List uploaded documents and derived metadata |
| `GET` | `/api/documents/{doc_id}` | Document overview, sections, and page stats |
| `GET` | `/api/documents/{doc_id}/tables` | Extracted tables for a document |
| `DELETE` | `/api/documents/{doc_id}` | Delete a document and its isolated index |
| `POST` | `/api/chat` | Ask a question scoped strictly to `doc_id` |

## Configuration (`config.py`)

All tunables can be overridden via environment variables or edited directly in `config.py`:

- `GOOGLE_API_KEY`, `GOOGLE_BASE_URL`
- `EMBEDDING_MODEL` (default: `all-MiniLM-L6-v2`)
- `CHUNK_SIZE` (default: `1200`), `CHUNK_OVERLAP` (default: `200`)
- `DEFAULT_TOP_K` (default: `6`)
- `MAX_UPLOAD_MB` (default: `50`), `MAX_PAGES` (default: `500`), `MIN_TEXT_CHARS` (default: `20`)
- `STORAGE_DIR` (default: `./data/documents`), `CHROMA_DB_PATH` (default: `./chroma_db`)

## Testing & Evaluation

Run the automated test suite:

```powershell
.venv\Scripts\python.exe -m unittest tests/test_document_pipeline.py -v
```

### Latest Evaluation Results *(Synthetic Benchmark: 3 unrelated 6-page PDFs, 15 queries)*

| Metric | Value |
|---|---|
| Edge-case PDF validation | **100.0%** (4/4: empty, corrupted, encrypted, scanned) |
| Cross-document isolation | **100.0%** (3/3) |
| FastAPI endpoint smoke tests | **100.0%** (8/8) |
| Precision@1 / Recall@1 | **100.0%** / **96.7%** |
| Precision@2 / Recall@2 | **53.3%** / **100.0%** |
| Precision@3 / Recall@3 | **35.6%** / **100.0%** |
| MRR@3 | **1.000** |
| Avg search latency (`top_k=3`) | **232.22 ms** (min 172.31 ms, max 256.62 ms) |

> *Note: Retrieval metrics above were measured on clean 6-page synthetic PDFs with distinct page topics (14 single-page queries and 1 two-page query). Real-world 50–300+ page PDFs with overlapping vocabulary typically score lower.*

## Limitations

- Scanned/image-only PDFs are detected and rejected with a clear message (OCR is not bundled).
- Borderless or deeply nested multi-page tables may not be captured by PyMuPDF's `find_tables()`.
- Keyword fallback scoring uses an English stop-word list (dense vector search still handles broader semantic queries).
- Local `data/documents/` and `chroma_db/` storage are intended for a persistent server rather than stateless serverless platforms.

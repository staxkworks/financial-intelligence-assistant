# Financial Intelligence & Research Assistant

## Overview

An AI-powered financial research assistant that uses Retrieval-Augmented
Generation (RAG) to analyze corporate annual reports. It answers financial
questions with supporting evidence, precise page citations, and year-over-year
comparison tables.

## Business Problem

Financial analysts spend considerable time manually searching lengthy annual
reports, financial statements, and management commentary to understand company
performance.

This project simplifies financial research through intelligent document
retrieval, LLM-powered analysis, and Python-based financial calculations.

## Initial Dataset

- Infosys FY2023–24 Annual Report (infosys-ar-24.pdf)
- Infosys FY2024–25 Annual Report (infosys-ar-25.pdf)
- Infosys FY2025–26 Annual Report (infosys-ar-26.pdf)

Place source PDFs in `data/raw/` before running the ingestion scripts.

## Key Features

- **Multi-document financial research:** Hybrid search combining BM25, dense
  vector embeddings, ChromaDB, and cross-encoder reranking.
- **Evidence-backed answers:** Responses cite the annual report, financial
  year, and page number.
- **Structured financial metrics:** Automated extraction, profit-margin
  calculations, and year-over-year growth analysis.
- **Streamlit web dashboard:** Interactive chat, comparison tables, and
  financial charts.

---

## Quick Start

Python 3.11 is used by the project CI workflow.

### 1. Clone the repository

```bash
git clone https://github.com/staxkworks/financial-intelligence-assistant.git
cd financial-intelligence-assistant
```

### 2. Create a virtual environment and install dependencies

**Windows (PowerShell):**

```powershell
py -3.11 -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

**macOS/Linux:**

```bash
python3.11 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

### 3. Configure the API key

Create a `.env` file in the repository root:

```env
GOOGLE_API_KEY=your_google_api_key
```

Alternatively, set `GOOGLE_API_KEY` in your terminal:

**Windows (PowerShell):**

```powershell
$env:GOOGLE_API_KEY="your_google_api_key"
```

**macOS/Linux:**

```bash
export GOOGLE_API_KEY="your_google_api_key"
```

### 4. Run the dashboard

```bash
streamlit run app/main.py
```

Open the local URL displayed by Streamlit in your browser.

### 5. Run tests

Run the evaluation suite:

```bash
python -m unittest tests/run_evaluation.py
```

Run the multi-year comparison tests:

```bash
python -m unittest tests/test_multi_year_comparison.py
```

---

## Architecture & Project Structure

- `app/main.py` - Streamlit web application interface
- `src/` - RAG ingestion, embeddings, vector store, retrieval, and evaluation
  support
- `financial_analysis/` - Annual-report table extraction and cleaning scripts
- `financial_calculations/` - Financial metrics extraction and year-over-year
  calculations
- `tests/` - Unit and evaluation tests
- `config.py` - Environment variables, API settings, model names, and database
  paths
- `chroma_db/` - Persistent ChromaDB vector index
- `data/extracted_financials/` - Generated financial metrics and comparison
  reports
- `evaluation_report.md` - Generated performance metrics report

## Troubleshooting

- If Streamlit reports that `GOOGLE_API_KEY` is missing, verify that the `.env`
  file exists in the repository root or that the environment variable is set
  in the active terminal.
- If imports fail, confirm that the virtual environment is active and that
  dependencies were installed with
  `python -m pip install -r requirements.txt`.

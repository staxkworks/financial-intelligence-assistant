# Financial Intelligence & Research Assistant

## Overview
An AI-powered financial research assistant that uses Retrieval-Augmented Generation (RAG) to analyze corporate annual reports and answer financial questions with supporting evidence, precise page citations, and year-over-year comparison tables.

## Business Problem
Financial analysts spend considerable time manually searching through lengthy annual reports, financial statements and management commentary to understand company performance. 

This project simplifies financial research through intelligent document retrieval, LLM-powered analysis, and Python-based financial calculations.

## Initial Dataset
- Infosys FY2023–24 Annual Report (infosys-ar-24.pdf)
- Infosys FY2024–25 Annual Report (infosys-ar-25.pdf)
- Infosys FY2025–26 Annual Report (infosys-ar-26.pdf)

## Key Features
- **Multi-Document Financial Research:** Hybrid search combining BM25, dense vector embeddings (ChromaDB), and Cross-Encoder reranking.
- **Evidence-Backed Answers:** Direct answers citing exact annual report years and page numbers.
- **Structured Financial Metrics & Calculations:** Automated extraction, profit margin calculations, and YoY growth analysis with 100% calculation accuracy.
- **Streamlit Web Dashboard:** Interactive UI featuring a chat assistant, comparison tables, and visual charts.

---

## 🚀 Quickstart Guide

### 1. Installation
Clone the repository and install dependencies:
`ash
pip install -r requirements.txt
`

### 2. Environment Setup
Create a .env file in the root directory and add your Google Gemini API key:
`env
GOOGLE_API_KEY=your_google_api_key_here
`

### 3. Run the Streamlit Dashboard
Launch the interactive web application:
`ash
streamlit run app/main.py
`

### 4. Run the Evaluation Test Suite
Run the automated test suite and generate evaluation reports:
`ash
python -m unittest tests/run_evaluation.py
`

---

## Architecture & Project Structure
- pp/ — Streamlit web application interface (main.py)
- src/ — Core RAG ingestion, embeddings, vector store, and search logic
- inancial_analysis/ — Table extraction and cleaning scripts
- inancial_calculations/ — Financial metrics extraction and YoY calculations
- 	ests/ — Automated test suite and evaluation runner (
un_evaluation.py)
- config.py — Centralized configuration management
- evaluation_report.md — Detailed performance metrics report

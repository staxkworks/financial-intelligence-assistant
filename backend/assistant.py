"""
LLM answer generation for both:
1. Any user-uploaded annual report PDF (via `doc_id` in `backend/doc_store.py`)
2. The default pre-indexed Infosys annual reports (via `src.retrieval.search.hybrid_search`)
"""

import os
from openai import OpenAI
from backend.doc_store import search_uploaded_doc, UPLOADED_DOCS


def _get_hybrid_search():
    """
    Lazily import `hybrid_search` only when querying the default corpus.
    Keeping this lazy avoids slow ChromaDB/model startup when the user
    simply wants to upload and chat with their own PDF.
    """
    try:
        from src.retrieval.search import hybrid_search
        return hybrid_search
    except Exception:
        return None


def generate_financial_answer(
    user_question: str,
    doc_id: str = None,
    financial_year: str = None,
    financial_years: list = None,
    top_k: int = 8,
):
    """
    Retrieve relevant context chunks and ask Gemini (via OpenAI-compatible API)
    to answer the user's question with page citations.
    """
    api_key = os.getenv("GOOGLE_API_KEY")
    base_url = "https://generativelanguage.googleapis.com/v1beta/openai/"

    if not api_key:
        return "Error: GOOGLE_API_KEY environment variable is not set.", []

    client = OpenAI(api_key=api_key, base_url=base_url, max_retries=3, timeout=60.0)

    # General financial analyst prompt that works for ANY company's annual report
    system_prompt = """
    You are a helpful financial research assistant analyzing corporate annual reports.
    Answer the user's question accurately using ONLY the provided context.
    Always cite the source file name and page numbers when referencing numbers or facts.
    If the exact answer is not in the provided context, share the closest relevant details
    found and clearly state what is missing. Never invent financial figures.
    """

    docs = []
    metadatas = []

    # Path A: User uploaded a custom annual report PDF in the chat box
    if doc_id:
        if doc_id not in UPLOADED_DOCS:
            return (
                "The selected uploaded report was not found in memory (the server may have restarted). "
                "Please re-upload the PDF in the chat box.",
                [],
            )
        matched_chunks = search_uploaded_doc(doc_id=doc_id, query=user_question, top_k=top_k)
        docs = [c["text"] for c in matched_chunks]
        metadatas = [
            {
                "source": c["source"],
                "financial_year": c["financial_year"],
                "page_number": c["page_number"],
            }
            for c in matched_chunks
        ]

    # Path B: Default pre-indexed Infosys corpus (when no PDF is uploaded)
    else:
        hybrid_search = _get_hybrid_search()
        if hybrid_search is not None:
            search_res = hybrid_search(
                user_query=user_question,
                top_k=top_k,
                financial_year=financial_year,
                financial_years=financial_years,
            )
            docs = search_res.get("documents", [[]])[0]
            metadatas = search_res.get("metadatas", [[]])[0]

            # Fallback to unfiltered search if year filter returned nothing
            if not docs and (financial_year or financial_years):
                search_res = hybrid_search(
                    user_query=user_question,
                    top_k=top_k,
                    financial_year=None,
                    financial_years=None,
                )
                docs = search_res.get("documents", [[]])[0]
                metadatas = search_res.get("metadatas", [[]])[0]

    # If no text chunks were found at all, return a friendly message
    if not docs:
        return (
            "I could not find relevant text for your question. "
            "Try uploading an annual report PDF in the chat box or asking a more specific financial question.",
            [],
        )

    # Combine retrieved chunks into a single context block with source/page labels
    context_text = "\n\n".join(
        [
            f"[Source: {m.get('source', 'Annual Report')}, Year: {m.get('financial_year', 'N/A')}, Page: {m.get('page_number', 'N/A')}]\n{doc}"
            for doc, m in zip(docs, metadatas)
        ]
    )

    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": f"Context:\n{context_text}\n\nQuestion: {user_question}"},
    ]

    # Try available Gemini models in order until one succeeds
    models_to_try = ["gemini-3.5-flash-lite", "gemini-2.5-flash", "gemini-1.5-flash"]
    last_error = None

    for model in models_to_try:
        try:
            response = client.chat.completions.create(model=model, messages=messages)
            return response.choices[0].message.content, metadatas
        except Exception as e:
            last_error = e
            continue

    return f"Error generating response from LLM: {str(last_error)}", metadatas

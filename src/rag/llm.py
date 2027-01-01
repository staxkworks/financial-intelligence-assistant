"""
Domain-agnostic RAG answer generator using Google Gemini (OpenAI-compatible API).
Strictly grounds every answer in the uploaded document's context and refuses
to guess when the answer is not present.
"""

from typing import List, Dict, Any, Tuple
from openai import OpenAI
from config import GOOGLE_API_KEY, GOOGLE_BASE_URL, DEFAULT_MODELS

SYSTEM_PROMPT = """
You are a helpful document research assistant.
Answer the user's question accurately using ONLY the provided document context.
Always cite the page number (and section name if provided) for key facts.
If the answer is not present in the provided context, explicitly say:
"I could not find this information in the uploaded document."
Do NOT guess, extrapolate, or invent details that are not in the context.
"""


def generate_answer_from_chunks(
    question: str,
    docs: List[str],
    metadatas: List[Dict[str, Any]],
    doc_title: str = "Uploaded Document",
) -> Tuple[str, List[Dict[str, Any]]]:
    """Send retrieved chunks and the user's question to the configured LLM."""
    if not GOOGLE_API_KEY:
        return "Error: GOOGLE_API_KEY is not set in .env.", []

    if not docs:
        return "I could not find this information in the uploaded document.", []

    context_blocks = [
        f"[Document: {doc_title} | Page: {m.get('page_number', 'N/A')} | Section: {m.get('section', 'General')}]\n{doc}"
        for doc, m in zip(docs, metadatas)
    ]
    context_text = "\n\n".join(context_blocks)

    client = OpenAI(
        api_key=GOOGLE_API_KEY,
        base_url=GOOGLE_BASE_URL,
        max_retries=2,
        timeout=60.0,
    )

    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": f"Context:\n{context_text}\n\nQuestion: {question}"},
    ]

    last_error = None
    for model in DEFAULT_MODELS:
        try:
            response = client.chat.completions.create(model=model, messages=messages)
            return response.choices[0].message.content, metadatas
        except Exception as exc:
            last_error = exc
            continue

    return f"Error generating response from LLM: {last_error}", metadatas

"""
RAG LLM module for generating evidence-backed financial answers
using Google Gemini (via OpenAI-compatible client) and hybrid document retrieval.
"""

import os
from openai import OpenAI
from src.retrieval.search import search_documents
from config import GOOGLE_API_KEY, GOOGLE_BASE_URL, DEFAULT_MODELS

# Initialize OpenAI client with Google Gemini endpoint and retry settings
client = OpenAI(
    api_key=GOOGLE_API_KEY,
    base_url=GOOGLE_BASE_URL,
    max_retries=3,
    timeout=60.0
)

# System prompt enforcing strict grounding, source citation, and unanswerable handling
SYSTEM_PROMPT = """
You are an expert financial research assistant analyzing corporate annual reports.
Answer questions accurately using only the provided context.
Include the sources of information correctly and mention them, including page numbers and financial years.
If exact figures are not explicitly mentioned but related financial details are present, synthesize the best possible answer based on context.
If the answer is not fully available in the context, provide the closest relevant financial details found and state what is missing.
Do not invent financial figures or facts.
"""

def get_retrieved_context(user_question: str) -> str:
    """
    Retrieve relevant document chunks using hybrid search (BM25 + Dense + Cross-Encoder)
    and format them into a unified context string.
    """
    result = search_documents(user_question)
    documents = result.get("documents", [[]])
    if documents and documents[0]:
        return "\n\n".join(documents[0])
    return "No relevant financial context found."

def generate_answer(user_question: str) -> str:
    """
    Main function to construct the prompt with retrieved context and query the Gemini LLM.
    """
    if not GOOGLE_API_KEY:
        return "Error: GOOGLE_API_KEY environment variable is not set in .env."

    context_str = get_retrieved_context(user_question)

    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": f"Context:\n{context_str}\n\nQuestion: {user_question}"}
    ]

    last_error = None
    for model in DEFAULT_MODELS:
        try:
            response = client.chat.completions.create(
                model=model,
                messages=messages
            )
            return response.choices[0].message.content
        except Exception as e:
            last_error = e
            continue

    return f"Error generating response from LLM: {str(last_error)}"

if __name__ == "__main__":
    # Interactive CLI prompt testing
    query = input("Enter the financial question: ")
    print("\nGenerating answer...")
    print(generate_answer(query))

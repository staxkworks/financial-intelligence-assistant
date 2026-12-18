import os
from dotenv import load_dotenv
from openai import OpenAI
from src.retrieval.search import search_documents
from src.evaluation.evaluation_question import evaluation_cases

load_dotenv(override=True)

api_key = os.getenv("GOOGLE_API_KEY")
base_url = "https://generativelanguage.googleapis.com/v1beta/openai/"

client = OpenAI(
    api_key=api_key,
    base_url=base_url,
    max_retries=3,
    timeout=60.0,
)

SYSTEM_PROMPT = """You are a financial research assistant.

Answer questions using only the provided context and include the sources of the information correctly and mention them.

If the answer is not available in the context, clearly state that you don't have enough information.

Do not invent financial figures or facts."""


def get_context(user_question: str) -> str:
    """Retrieve search results and format them into context string."""
    result = search_documents(user_question)
    if not result or "documents" not in result or not result["documents"]:
        return ""
    return "\n\n".join(result["documents"][0])


def generate_answer(user_question: str, model: str = "gemini-3.5-flash-lite  ") -> str:
    """Generate answer for a given user question using RAG."""
    context = get_context(user_question)
    
    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {
            "role": "user",
            "content": f"Context:\n{context}\n\nUser Question:\n{user_question}"
        }
    ]
    
    response = client.chat.completions.create(
        model=model,
        messages=messages
    )
    return response.choices[0].message.content


if __name__ == "__main__":
    for i, ques in enumerate(evaluation_cases):
        user_question = ques["question"]
        output = generate_answer(user_question)
        print(f"Output to question {i+1}: {user_question}\n")
        print(output)
        print("\n" + "="*40 + "\n")

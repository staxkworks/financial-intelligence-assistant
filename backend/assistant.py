import os
from pathlib import Path
from openai import OpenAI

try:
    from src.retrieval.search import hybrid_search
except ImportError:
    hybrid_search = None

def generate_financial_answer(user_question, financial_year=None, financial_years=None, top_k=8):
    api_key = os.getenv("GOOGLE_API_KEY")
    base_url = "https://generativelanguage.googleapis.com/v1beta/openai/"
    
    if not api_key:
        return "Error: GOOGLE_API_KEY environment variable is not set.", []
    
    client = OpenAI(api_key=api_key, base_url=base_url, max_retries=3, timeout=60.0)
    
    system_prompt = """
    You are an expert financial research assistant analyzing Infosys annual reports.
    Answer questions accurately using the provided context.
    Include the sources of information correctly and mention them, including page numbers and financial years.
    If exact figures are not explicitly mentioned but related financial details are present, synthesize the best possible answer based on context.
    If the answer is not fully available in the context, provide the closest relevant financial details found and state what is missing.
    Do not invent financial figures or facts.
    """
    
    if hybrid_search is not None:
        search_res = hybrid_search(user_query=user_question, top_k=top_k, financial_year=financial_year, financial_years=financial_years)
        docs = search_res.get("documents", [[]])[0]
        metadatas = search_res.get("metadatas", [[]])[0]
        
        if not docs and (financial_year or financial_years):
            search_res = hybrid_search(user_query=user_question, top_k=top_k, financial_year=None, financial_years=None)
            docs = search_res.get("documents", [[]])[0]
            metadatas = search_res.get("metadatas", [[]])[0]
    else:
        docs, metadatas = [], []

    if not docs:
        return "I could not find relevant financial information in the annual reports for your query. Please try asking a more specific question about revenue, net profit, cash flows, employees, or ESG metrics across Infosys annual reports.", []
    
    context_text = "\n\n".join([
        f"[Source: {m.get('source', 'Infosys Annual Report')}, Year: {m.get('financial_year', 'N/A')}, Page: {m.get('page_number', 'N/A')}]\n{doc}" 
        for doc, m in zip(docs, metadatas)
    ])
    
    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": f"Context:\n{context_text}\n\nQuestion: {user_question}"}
    ]
    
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

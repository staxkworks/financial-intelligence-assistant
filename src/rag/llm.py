import os
from dotenv import load_dotenv
from openai import OpenAI
from src.retrieval.search import search_documents

load_dotenv(override=True)

api_key=os.getenv("GOOGLE_API_KEY")
base_url="https://generativelanguage.googleapis.com/v1beta/openai/"
client=OpenAI(api_key=api_key,base_url=base_url,
              max_retries=3,
              timeout=60.0)

system_prompt="""
You are a financial research assistant.

Answer questions using only the provided context.
and include the sources of the information correctly and mention them.

If the answer is not available in the context,
clearly state that you don't have enough information.

Do not invent financial figures or facts.
"""

user_question=input("enter your question: ")
def finalcontext(user_question):
    result=search_documents(user_question)
    context="\n\n".join(result["documents"][0])
    return context

def chat(system_prompt,user_question):
    message=[{"role":"system","content":system_prompt},
             {"role":"user","content":f"""context :{finalcontext(user_question)},
             user_question: {user_question}"""}]
    
    model="gemini-3.5-flash-lite"
    response=client.chat.completions.create(model=model,messages=message)
    output = response.choices[0].message.content
    return output

print(chat(system_prompt,user_question))
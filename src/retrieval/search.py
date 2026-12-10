from .embeddings import model
from .vector_store import collection

def search_documents(user_query,top_k=5):
    user_question=model.encode(user_query)

    results=collection.query(
        query_texts=user_query,
        n_results=top_k,
        include=['documents','metadatas','distances']
    )

    return results


# if __name__ == "__main__":
#     user_query="tell me about the revenue and profit of infosys in 2024"
#     answer=search_documents(user_query)
#     for i in range(len(answer['documents'][0])):
#         print(f"\n--->results {i+1}<---\n")
#         print(f"{answer['documents'][0][i]}")
#         print(f"{answer['metadatas'][0][i]}")
#         print(f"{answer['distances'][0][i]}")
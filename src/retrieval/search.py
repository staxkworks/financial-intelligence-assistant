from .embeddings import model
from .vector_store import collection


def search_documents(query, n_results=3):

    # Convert the user's question into an embedding
    query_embedding = model.encode(query).tolist()

    # Search ChromaDB
    for k in [1,3,5,10]:
        results = collection.query(
            query_embeddings=[query_embedding],
            n_results=k,
            where={
                "financial_year":"FY2024"
            },
            include=["documents","metadatas","distances"]
        )
        print(f"\nTop K = {k}")
        for i,distances in enumerate(results['distances'][0]):
            print(f"Results{i+1}: Distance= {distances:.4f}")

search_documents("what is the revenue of infosys in 2024?")
# for i in range(len(answer["documents"][0])):
#     print(f"\n ---Result {i+1}---")
#     print(f"{answer['documents'][0][i]}")
#     print(f"{answer['metadatas'][0][i]}")
#     print(f"{answer['distances'][0][i]}")
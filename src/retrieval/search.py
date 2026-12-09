from .embeddings import model
from .vector_store import collection


def search_documents(query, n_results=3):

    # Convert the user's question into an embedding
    query_embedding = model.encode(query).tolist()

    # Search ChromaDB
    results = collection.query(
        query_embeddings=[query_embedding],
        n_results=n_results
    )

    return results

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

try:
    from .embeddings import model
    from .vector_store import collection
except ImportError:
    from src.retrieval.embeddings import model
    from src.retrieval.vector_store import collection


def search_documents(query, n_results=3):
    query_embedding = model.encode(query).tolist()

    basic = collection.query(
        query_embeddings=[query_embedding],
        n_results=n_results,
        include=["documents", "metadatas", "distances"]
    )

    expanded = collection.query(
        query_embeddings=[query_embedding],
        n_results=10,
        include=["documents", "metadatas", "distances"]
    )

    filtered = collection.query(
        query_embeddings=[query_embedding],
        n_results=5,
        where={"financial_year": "FY2024"},
        include=["documents", "metadatas", "distances"]
    )

    return [basic, expanded, filtered]


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")

    query = "what is the revenue of infosys in 2024?"
    experiments = search_documents(query)
    names = ["Experiment A: Basic retrieval",
             "Experiment B: More chunks",
             "Experiment C: Metadata-filtered retrieval"]

    for name, results in zip(names, experiments):
        print(f"\n{name}")
        for i, (document, metadata, distance) in enumerate(zip(
            results["documents"][0],
            results["metadatas"][0],
            results["distances"][0]
        ), start=1):
            print(f"\n--- Result {i} ---")
            print(document)
            print(metadata)
            print(distance)
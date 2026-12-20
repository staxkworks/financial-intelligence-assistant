try:
    from .embeddings import model
    from .vector_store import collection
except ImportError:
    from embeddings import model
    from vector_store import collection

def retrieve_all(user_query, top_k=5):
    """
    Search all available financial years.
    """
    results = collection.query(
        query_texts=[user_query],
        n_results=top_k,
        include=['documents', 'metadatas', 'distances']
    )
    return results

def retrieve_by_year(user_query, financial_year, top_k=5):
    """
    Search a particular financial year (e.g., 'FY2024', 'FY2025', 'FY2026').
    """
    results = collection.query(
        query_texts=[user_query],
        n_results=top_k,
        where={"financial_year": financial_year},
        include=['documents', 'metadatas', 'distances']
    )
    return results

def retrieve_multiple_years(user_query, financial_years, top_k=5):
    """
    Search selected financial years (e.g., ['FY2024', 'FY2025']).
    """
    results = collection.query(
        query_texts=[user_query],
        n_results=top_k,
        where={"financial_year": {"$in": financial_years}},
        include=['documents', 'metadatas', 'distances']
    )
    return results


if __name__ == "__main__":
    user_query = "tell me about the revenue and profit of infosys in 2024"
    
    print("=== Testing retrieve_all ===")
    answer = retrieve_all(user_query, top_k=2)
    for i in range(len(answer['documents'][0])):
        print(f"\n---> Result {i+1} <---")
        print(f"Document: {answer['documents'][0][i][:150]}...")
        print(f"Metadata: {answer['metadatas'][0][i]}")
        print(f"Distance: {answer['distances'][0][i]}")

    print("\n=== Testing retrieve_by_year (FY2024) ===")
    answer_year = retrieve_by_year(user_query, "FY2024", top_k=2)
    for i in range(len(answer_year['documents'][0])):
        print(f"\n---> Result {i+1} <---")
        print(f"Document: {answer_year['documents'][0][i][:150]}...")
        print(f"Metadata: {answer_year['metadatas'][0][i]}")

    print("\n=== Testing retrieve_multiple_years (FY2024, FY2025) ===")
    answer_multi = retrieve_multiple_years(user_query, ["FY2024", "FY2025"], top_k=2)
    for i in range(len(answer_multi['documents'][0])):
        print(f"\n---> Result {i+1} <---")
        print(f"Document: {answer_multi['documents'][0][i][:150]}...")
        print(f"Metadata: {answer_multi['metadatas'][0][i]}")

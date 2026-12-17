
import json
import chromadb

from .embeddings import model


# 1. Connect to ChromaDB
client = chromadb.PersistentClient(
    path="./chroma_db"
)

collection = client.get_or_create_collection(
    name="infosys_financial_reports"
)


# 2. Load our chunks
with open(
    "data/processed/infosys-ar-24-chunks.json",
    "r",
    encoding="utf-8"
) as file:
    chunks = json.load(file)


# 3. Extract text
texts = [chunk["text"] for chunk in chunks]


# 4. Generate embeddings in a batch
embeddings = model.encode(texts).tolist()


# 5. Generate unique IDs
ids = [f"chunk_{i}" for i in range(len(chunks))]


# 6. Extract metadata
metadatas = [chunk["metadata"] for chunk in chunks]


# 7. Store everything
collection.add(
    ids=ids,
    documents=texts,
    embeddings=embeddings,
    metadatas=metadatas
)

# print("Successfully inserted chunks!")
# print("Total chunks:", collection.count())
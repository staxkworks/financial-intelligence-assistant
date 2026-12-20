import json
import glob
import os
import chromadb

from .embeddings import model


# 1. Connect to ChromaDB
client = chromadb.PersistentClient(
    path="./chroma_db"
)

collection = client.get_or_create_collection(
    name="infosys_financial_reports"
)


# 2. Find all chunk files in data/processed
chunk_files = glob.glob("data/processed/*-chunks.json")

all_texts = []
all_embeddings = []
all_ids = []
all_metadatas = []

global_idx = 0

for file_path in chunk_files:
    file_name = os.path.basename(file_path)
    file_prefix = file_name.replace("-chunks.json", "")
    
    with open(file_path, "r", encoding="utf-8") as file:
        chunks = json.load(file)
    
    for i, chunk in enumerate(chunks):
        text = chunk["text"]
        metadata = chunk.get("metadata", {})
        # Include source file in metadata if not already present
        if "source" not in metadata:
            metadata["source"] = file_name
            
        chunk_id = f"{file_prefix}_chunk_{i}"
        
        all_texts.append(text)
        all_metadatas.append(metadata)
        all_ids.append(chunk_id)

if all_texts:
    # 3. Generate embeddings in batches (or all at once)
    print(f"Generating embeddings for {len(all_texts)} total chunks across {len(chunk_files)} files...")
    all_embeddings = model.encode(all_texts).tolist()

    # 4. Store everything in ChromaDB
    collection.upsert(
        ids=all_ids,
        documents=all_texts,
        embeddings=all_embeddings,
        metadatas=all_metadatas
    )

#     print("Successfully inserted chunks!")
#     print("Total chunks in collection:", collection.count())
# else:
#     print("No chunks found to insert.")
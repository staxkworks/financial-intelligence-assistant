import json
from pathlib import Path

def create_chunks(pages,chunk_size=2000,overlap=300):
    all_chunks=[]
    for page in pages:
        text=page["text"]
        start=0
        while start<len(text):
            end = start + chunk_size
            chunk_text=text[start:end]
            chunk={
                "text": chunk_text,
                "metadata": {
                    "company":"Infosys",
                    "financial_year": "FY2024",
                    "page_number":page["page_number"],
                    "source":page["source"]
                }
            }

            all_chunks.append(chunk)
            start += chunk_size - overlap
    return all_chunks

if __name__ == "__main__":
    input_path="data/processed/infosys-ar-24-extracted.json"        
    with open(input_path,"r",encoding="utf-8") as file:
        pages=json.load(file)
    chunks= create_chunks(pages)
    output_path= "data/processed/infosys-ar-24-chunks.json"
    with open(output_path,"w",encoding="utf-8") as file:
        json.dump(chunks,file,indent=4,ensure_ascii=False)
    for i, chunk in enumerate(chunks[:3]):
        print(f"\n--- Chunk {i+1} ---")
        print(chunk)
        print(f"Length: {len(chunk)}")
    # print(f"Total chunks created are: {len(chunks)}")
    # print("\nFirst chunks:\n")
    # print(chunks[0]["text"])
    # print("\nFirst chunk metadata:\n")
    # print(chunks[0]["metadata"])    
import json
from pathlib import Path

def create_chunks(pages, chunk_size=2000, overlap=300):
    all_chunks = []
    for page in pages:
        text = page["text"]
        start = 0
        while start < len(text):
            end = start + chunk_size
            chunk_text = text[start:end]
            
            # Extract financial year from source filename if present (e.g., infosys-ar-24.pdf -> FY2024)
            source_name = page.get("source", "")
            fy = "FY2024"
            if "25" in source_name:
                fy = "FY2025"
            elif "26" in source_name:
                fy = "FY2026"

            chunk = {
                "text": chunk_text,
                "metadata": {
                    "company": "Infosys",
                    "financial_year": fy,
                    "page_number": page["page_number"],
                    "source": source_name
                }
            }

            all_chunks.append(chunk)
            start += chunk_size - overlap
    return all_chunks

def chunk_all_extracted_files(processed_dir="data/processed"):
    proc_path = Path(processed_dir)
    extracted_files = list(proc_path.glob("*-extracted.json"))
    
    if not extracted_files:
        print(f"No extracted JSON files found in {processed_dir}")
        return

    for file_path in extracted_files:
        print(f"Processing chunks for: {file_path.name}...")
        with open(file_path, "r", encoding="utf-8") as file:
            pages = json.load(file)
            
        chunks = create_chunks(pages)
        
        output_path = proc_path / f"{file_path.stem.replace('-extracted', '')}-chunks.json"
        with open(output_path, "w", encoding="utf-8") as file:
            json.dump(chunks, file, indent=4, ensure_ascii=False)
            
        print(f"  - Created {len(chunks)} chunks.")
        print(f"  - Saved to {output_path}")

if __name__ == "__main__":
    chunk_all_extracted_files()
    # print("\nAll files chunked successfully.")

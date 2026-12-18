import pymupdf
import json
from pathlib import Path

def extract_pdf(pdf_path):
    doc = pymupdf.open(pdf_path)
    extracted_pages = []
    for page_number, page in enumerate(doc, start=1):
        text = page.get_text()
        page_data = {
            "page_number": page_number,
            "text": text,
            "source": Path(pdf_path).name
        }
        extracted_pages.append(page_data)
    doc.close()    
    return extracted_pages

def extract_all_pdfs(raw_dir="data/raw", output_dir="data/processed"):
    raw_path = Path(raw_dir)
    out_path = Path(output_dir)
    out_path.mkdir(parents=True, exist_ok=True)
    
    pdf_files = list(raw_path.glob("*.pdf"))
    if not pdf_files:
        print(f"No PDF files found in {raw_dir}")
        return

    for pdf_file in pdf_files:
        print(f"Processing: {pdf_file.name}...")
        pages = extract_pdf(pdf_file)
        print(f"  - Extracted {len(pages)} pages.")

        output_file = out_path / f"{pdf_file.stem}-extracted.json"
        with open(output_file, "w", encoding="utf-8") as file:
            json.dump(pages, file, indent=4, ensure_ascii=False)
        print(f"  - Saved to {output_file}")

if __name__ == "__main__":
    extract_all_pdfs()
    print("\nAll PDFs extracted successfully.")

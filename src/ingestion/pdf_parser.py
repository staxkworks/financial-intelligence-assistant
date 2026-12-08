import pymupdf
import json
from pathlib import Path

def extract_pdf(pdf_path):
    doc= pymupdf.open(pdf_path)
    extracted_pages=[]
    for page_number,page in enumerate(doc,start=1):
        text=page.get_text()
        page_data={
            "page_number" : page_number,
            "text" : text,
            "source": Path(pdf_path).name
        }
        extracted_pages.append(page_data)
    doc.close()    
    return extracted_pages

if __name__ == "__main__":
    pdf_path="data/raw/infosys-ar-24.pdf"
    pages=extract_pdf(pdf_path)

    print(f"the total no of pages extracted are: {len(pages)}")
    print(f"the content of the first page is :")
    print(pages[0]["text"])

    with open("data/processed/infosys-ar-24-extracted.json","w",encoding="utf-8") as file:
        json.dump(pages,file,indent=4,ensure_ascii=False)
    print(f"\nPDF extracted")    
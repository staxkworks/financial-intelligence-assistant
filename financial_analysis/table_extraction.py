import os
import pymupdf
import pandas as pd

def extract_tables():
    """
    Opens the PDF file, iterates through each page to find tables,
    extracts the table data into pandas DataFrames, and saves each table as a CSV file.
    """
    pdf_path = "data/raw/infosys-ar-24.pdf"
    out_dir = "data/extracted_tables"
    
    # Ensure output directory exists
    os.makedirs(out_dir, exist_ok=True)
    
    doc = pymupdf.open(pdf_path)

    for page_number, page in enumerate(doc):
        # Find all tables on the current page
        tables = page.find_tables()

        for table_number, table in enumerate(tables.tables):
            # Extract table content and convert to DataFrame
            extracted_data = table.extract()
            df = pd.DataFrame(extracted_data)
            
            # Save extracted table to CSV
            filename = f"page_{page_number + 1}_table_{table_number + 1}.csv"
            output_path = os.path.join(out_dir, filename)
            df.to_csv(output_path, index=False, header=False)

    doc.close()


if __name__ == "__main__":
    print("Table extraction started...\n")
    extract_tables()
    print("Table extraction completed successfully.")

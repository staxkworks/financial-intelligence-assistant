import pymupdf
import pandas as pd
import os

pdf_path = "data/raw/infosys-ar-24.pdf"
out_dir="data/extracted_tables"
os.makedirs(out_dir,exist_ok=True)
doc = pymupdf.open(pdf_path)

for page_number, page in enumerate(doc):

    tables = page.find_tables()

    for table_number, table in enumerate(tables.tables):

        extracted_data = table.extract()
        df = pd.DataFrame(extracted_data)
        filename = f"page_{page_number + 1}_table_{table_number + 1}.csv"
        output_path = os.path.join(out_dir, filename)
        df.to_csv(output_path, index=False, header=False)

doc.close()
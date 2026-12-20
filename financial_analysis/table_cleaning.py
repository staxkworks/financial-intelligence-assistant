import os
import pandas as pd
from pathlib import Path

def clean_table():
    input_dir="data/extracted_tables"
    output_dir="data/cleaned_tables"
    os.makedirs(output_dir,exist_ok=True)
    raw_input_path=Path(input_dir)
    csv_files=list(raw_input_path.glob("*.csv"))
    for csv_file in csv_files:
        df=pd.read_csv(csv_file)

        # Remove completely empty rows
        df = df.dropna(how="all")

        # Remove completely empty columns
        df = df.dropna(axis=1, how="all")

        # Remove leading and trailing whitespace
        df = df.map(
            lambda x: x.strip() if isinstance(x, str) else x
        )

        # Replace empty strings with None
        df = df.replace("", None)
        
        filename=f"{csv_file.stem}_cleaned.csv"
        output_path=os.path.join(output_dir,filename)
        df.to_csv(output_path,index=False,header=False)


if __name__ =="__main__":
    print("table cleaning started\n")
    clean_table()
    print("all tables cleaned succesfully.")
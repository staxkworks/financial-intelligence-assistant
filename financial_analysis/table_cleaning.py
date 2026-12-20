import os
import pandas as pd
from pathlib import Path

def clean_table():
    """
    Reads all raw extracted CSV tables from input_dir,
    cleans empty rows/columns, trims whitespace, replaces empty strings with None,
    and saves the cleaned tables to output_dir.
    """
    input_dir = "data/extracted_tables"
    output_dir = "data/cleaned_tables"
    
    # Ensure output directory exists
    os.makedirs(output_dir, exist_ok=True)
    
    raw_input_path = Path(input_dir)
    csv_files = list(raw_input_path.glob("*.csv"))
    
    for csv_file in csv_files:
        df = pd.read_csv(csv_file)

        # Remove completely empty rows
        df = df.dropna(how="all")

        # Remove completely empty columns
        df = df.dropna(axis=1, how="all")

        # Remove leading and trailing whitespace from string cells
        df = df.map(
            lambda x: x.strip() if isinstance(x, str) else x
        )

        # Replace empty strings with None
        df = df.replace("", None)
        
        # Save cleaned table as CSV
        filename = f"{csv_file.stem}_cleaned.csv"
        output_path = os.path.join(output_dir, filename)
        df.to_csv(output_path, index=False, header=False)


if __name__ == "__main__":
    print("Table cleaning started...\n")
    clean_table()
    print("All tables cleaned successfully.")

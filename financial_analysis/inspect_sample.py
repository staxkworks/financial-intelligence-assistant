import pandas as pd
from pathlib import Path

def inspect_sample():
    sample_files = ["page_160_table_1_cleaned.csv", "page_200_table_1_cleaned.csv", "page_15_table_1_cleaned.csv"]
    for name in sample_files:
        path = Path("data/cleaned_tables") / name
        if path.exists():
            print(f"\n{'='*20} {name} {'='*20}")
            df = pd.read_csv(path)
            print(df.to_string())

if __name__ == "__main__":
    inspect_sample()

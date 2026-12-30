import pandas as pd
from pathlib import Path

input_dir = Path("data/cleaned_tables")

csv_files = list(input_dir.glob("*.csv"))

for csv_file in csv_files:

    df = pd.read_csv(csv_file)

    print("\n" + "=" * 50)
    print("File:", csv_file.name)
    print("Rows:", df.shape[0])
    print("Columns:", df.shape[1])

    print("\nPreview:")
    print(df.head(5).to_string(index=False))
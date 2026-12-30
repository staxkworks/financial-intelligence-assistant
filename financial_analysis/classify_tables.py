import pandas as pd
from pathlib import Path
import os
import json

def classify_table(df):

    total_cells = df.size

    numeric_cells = 0
    text_cells = 0

    for value in df.values.flatten():

        if pd.isna(value):
            continue

        try:
            float(str(value).replace(",", "").replace("₹", ""))
            numeric_cells += 1

        except ValueError:
            text_cells += 1

    total = numeric_cells + text_cells

    if total == 0:
        return "empty"

    numeric_ratio = numeric_cells / total

    if numeric_ratio >= 0.70:
        return "numerical"

    elif numeric_ratio <= 0.30:
        return "text-heavy"

    else:
        return "mixed"

if __name__ == "__main__":
    # categorized_tables=[]
    # output_dir=Path("data/categorized")
    # output_dir.mkdir(parents=True,exist_ok=True)
    # for i,csv_file in enumerate(Path("data/cleaned_tables").glob("*.csv")):
    #     df=pd.read_csv(csv_file)
    #     category={
    #         "item number" : i+1,
    #         "csv_file name" : csv_file.name,
    #         "category": classify_table(df)
    #     }
    #     categorized_tables.append(category)
    #     output_file=output_dir / "categories.json"
    #     with open(output_file,"w",encoding="utf-8") as file:
    #         json.dump(categorized_tables,file,indent=4)

    df=pd.read_json("data/categorized/categories.json")
    #print(df["category"].value_counts())
    print("\nNumerical tables:")
    print(df[df["category"] == "numerical"].head(10))

    print("\nMixed tables:")
    print(df[df["category"] == "mixed"].head(10))
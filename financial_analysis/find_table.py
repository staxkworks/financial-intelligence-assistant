import json
import pandas as pd
from pathlib import Path

def main():
    categories_path = Path("data/categorized/categories.json")
    if not categories_path.exists():
        print("categories.json not found!")
        return

    with open(categories_path, "r", encoding="utf-8") as f:
        categories = json.load(f)

    df_cat = pd.DataFrame(categories)
    print("Category counts:")
    print(df_cat["category"].value_counts())

    candidates = []
    for item in categories:
        if item["category"] in ["numerical", "mixed"]:
            csv_name = item["csv_file name"]
            csv_path = Path("data/cleaned_tables") / csv_name
            if csv_path.exists():
                try:
                    df = pd.read_csv(csv_path)
                    content_str = df.to_string().lower()
                    # Check for key financial terms
                    if any(term in content_str for term in ["revenue", "profit", "assets", "liabilities", "expense"]):
                        candidates.append((csv_name, item["category"], df.shape))
                except Exception as e:
                    pass

    print(f"\nFound {len(candidates)} candidate tables with financial terms:")
    for name, cat, shape in candidates[:15]:
        print(f"- {name} [{cat}], Shape: {shape}")

if __name__ == "__main__":
    main()

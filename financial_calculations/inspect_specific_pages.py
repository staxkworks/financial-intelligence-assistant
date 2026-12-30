import json
from pathlib import Path

def main():
    path = Path("data/extracted_financials/structured_financial_metrics.json")
    if not path.exists():
        return
    with open(path, "r", encoding="utf-8") as f:
        data = json.load(f)
    
    target_files = ['page_71_table_1_cleaned.csv', 'page_73_table_1_cleaned.csv', 'page_30_table_1_cleaned.csv', 'page_15_table_1_cleaned.csv']
    for r in data:
        if r['table_filename'] in target_files:
            print(f"File: {r['table_filename']} | Page {r['page_number']} | Metric: {r['metric_label']} | Values: {r['extracted_values']}")

if __name__ == "__main__":
    main()

import json
from pathlib import Path

def main():
    path = Path("data/extracted_financials/structured_financial_metrics.json")
    if not path.exists():
        print("Not found")
        return
    with open(path, "r", encoding="utf-8") as f:
        data = json.load(f)
    
    print("Searching for key financial statement line items:")
    for r in data:
        label = r["metric_label"].lower()
        if any(term in label for term in ["revenue", "profit", "expense", "income", "total income", "earnings"]):
            print(f"File: {r['table_filename']} (Page {r['page_number']}) | Metric: {r['metric_label']} | Values: {r['extracted_values']}")

if __name__ == "__main__":
    main()

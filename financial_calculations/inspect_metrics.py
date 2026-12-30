import json
from pathlib import Path

def main():
    path = Path("data/extracted_financials/structured_financial_metrics.json")
    if not path.exists():
        print("Structured dataset not found.")
        return

    with open(path, "r", encoding="utf-8") as f:
        records = json.load(f)

    print("Inspecting Revenue and Profit metrics in dataset:")
    count = 0
    for r in records:
        label = r["metric_label"].lower()
        if any(term in label for term in ["revenue", "profit", "net profit", "expenses"]):
            print(f"- [File: {r['table_filename']} (Page {r['page_number']})]")
            print(f"  Metric: {r['metric_label']}")
            print(f"  Values: {r['extracted_values']}")
            print("-" * 40)
            count += 1
            if count >= 10:
                break

if __name__ == "__main__":
    main()

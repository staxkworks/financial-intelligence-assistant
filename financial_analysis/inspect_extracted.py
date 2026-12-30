import json
from pathlib import Path

def main():
    json_path = Path("data/extracted_financials/structured_financial_metrics.json")
    if not json_path.exists():
        print("Extracted json not found.")
        return

    with open(json_path, "r", encoding="utf-8") as f:
        records = json.load(f)

    print(f"Total extracted records: {len(records)}")
    print("\nSample extracted records:")
    for rec in records[:5]:
        print(json.dumps(rec, indent=2))

if __name__ == "__main__":
    main()

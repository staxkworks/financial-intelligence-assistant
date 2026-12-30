import json
import re
import pandas as pd
from pathlib import Path

# Define financial keywords to target
TARGET_KEYWORDS = [
    "revenue", "revenues", "income", "profit", "loss", "expense", "expenses",
    "asset", "assets", "liability", "liabilities", "cash", "earnings", "ebitda"
]

def clean_numeric_value(val):
    if pd.isna(val):
        return None
    val_str = str(val).strip()
    if val_str in ["-", "–", "Nil", "nil", "N.A.", "NA", ""]:
        return 0.0
    
    # Handle negative numbers in parentheses e.g. (1,934)
    is_negative = False
    if val_str.startswith("(") and val_str.endswith(")") :
        is_negative = True
        val_str = val_str[1:-1]
        
    # Remove currency symbols and commas
    val_str = val_str.replace("₹", "").replace("$", "").replace(",", "").strip()
    
    try:
        num = float(val_str)
        return -num if is_negative else num
    except ValueError:
        return None

def extract_years_from_columns_or_rows(df):
    """
    Attempt to identify financial years from column headers or rows.
    """
    years = []
    # Check columns
    for col in df.columns:
        col_str = str(col)
        match = re.search(r'(20\d{2}|19\d{2}|FY\s*20\d{2})', col_str, re.IGNORECASE)
        if match:
            years.append(match.group(0))
            
    # If not found in columns, check first few rows
    if not years and len(df) > 0:
        for idx in range(min(5, len(df))):
            row_str = " ".join([str(val) for val in df.iloc[idx].values if pd.notna(val)])
            matches = re.findall(r'(FY\s*20\d{2}|20\d{2})', row_str, re.IGNORECASE)
            if matches:
                years.extend(matches)
                
    return list(set(years)) if years else ["Unknown"]

def extract_table_financials(csv_path, category):
    try:
        df = pd.read_csv(csv_path)
    except Exception as e:
        return []

    filename = csv_path.name
    # Parse page number from filename e.g. page_15_table_1_cleaned.csv -> page 15
    page_match = re.search(r'page_(\d+)', filename)
    page_num = int(page_match.group(1)) if page_match else None

    # Guess source report based on page number or convention (Infosys AR 24/25/26)
    # Typically AR-24, AR-25, AR-26 cover different page ranges or we can tag general source
    source_report = "infosys-annual-report"

    extracted_records = []
    
    # Iterate through rows to find matching metrics
    for idx, row in df.iterrows():
        # Get row label (usually first column or combination)
        row_label = str(row.iloc[0]).strip() if len(row) > 0 else ""
        row_label_lower = row_label.lower()

        # Check if row label contains any target financial keyword
        matched_keyword = next((kw for kw in TARGET_KEYWORDS if kw in row_label_lower), None)
        
        if matched_keyword:
            # Extract numerical values in the row
            values = []
            for col_idx in range(1, len(row)):
                val = row.iloc[col_idx]
                cleaned_val = clean_numeric_value(val)
                if cleaned_val is not None:
                    values.append((df.columns[col_idx], cleaned_val))

            if values:
                record = {
                    "table_filename": filename,
                    "page_number": page_num,
                    "source_report": source_report,
                    "table_category": category,
                    "metric_label": row_label,
                    "matched_keyword": matched_keyword,
                    "extracted_values": values
                }
                extracted_records.append(record)

    return extracted_records

def main():
    categories_path = Path("data/categorized/categories.json")
    if not categories_path.exists():
        print("categories.json not found! Please run classification first.")
        return

    with open(categories_path, "r", encoding="utf-8") as f:
        categories = json.load(f)

    all_extracted = []
    numerical_or_mixed_count = 0

    for item in categories:
        if item["category"] in ["numerical", "mixed"]:
            numerical_or_mixed_count += 1
            csv_name = item["csv_file name"]
            csv_path = Path("data/cleaned_tables") / csv_name
            if csv_path.exists():
                records = extract_table_financials(csv_path, item["category"])
                all_extracted.extend(records)

    output_dir = Path("data/extracted_financials")
    output_dir.mkdir(parents=True, exist_ok=True)
    output_json = output_dir / "structured_financial_metrics.json"

    with open(output_json, "w", encoding="utf-8") as f:
        json.dump(all_extracted, f, indent=4)

    print(f"Processed {numerical_or_mixed_count} numerical/mixed tables.")
    print(f"Extracted {len(all_extracted)} financial metric records.")
    print(f"Saved results to {output_json}")

if __name__ == "__main__":
    main()

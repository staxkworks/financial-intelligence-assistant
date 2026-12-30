import json
import pandas as pd
from pathlib import Path

def calculate_percentage_change(current, previous):
    """
    Calculate percentage change between current and previous values.
    Formula: ((Current - Previous) / |Previous|) * 100
    Handles zero/None division and invalid types.
    """
    if current is None or previous is None:
        return None
    try:
        curr_f, prev_f = float(current), float(previous)
        if prev_f == 0.0:
            return None
        return round(((curr_f - prev_f) / abs(prev_f)) * 100, 2)
    except (ValueError, TypeError):
        return None

def calculate_profit_margin(net_profit, revenue):
    """
    Calculate profit margin percentage: (Net Profit / Revenue) * 100
    """
    if net_profit is None or revenue is None:
        return None
    try:
        np_f, rev_f = float(net_profit), float(revenue)
        if rev_f == 0.0:
            return None
        return round((np_f / rev_f) * 100, 2)
    except (ValueError, TypeError):
        return None

def calculate_yoy_growth(values_list):
    """
    Calculate year-over-year growth across a sequential list of values.
    Each item: [period_label, numeric_value].
    """
    results = []
    for i in range(len(values_list) - 1):
        curr_period, curr_val = values_list[i]
        prev_period, prev_val = values_list[i+1]
        pct_change = calculate_percentage_change(curr_val, prev_val)
        results.append({
            "period_current": curr_period, "value_current": curr_val,
            "period_previous": prev_period, "value_previous": prev_val,
            "percentage_change": pct_change
        })
    return results

def process_all_financial_calculations():
    input_path = Path("data/extracted_financials/structured_financial_metrics.json")
    if not input_path.exists():
        print("Structured financial metrics dataset not found.")
        return

    with open(input_path, "r", encoding="utf-8") as f:
        records = json.load(f)

    print(f"Loaded {len(records)} records from structured financial dataset.")
    analysis_output = []

    for r in records:
        filename = r.get("table_filename")
        page = r.get("page_number")
        source = r.get("source_report", "infosys-annual-report")
        label = r.get("metric_label", "")
        label_lower = label.lower()
        raw_values = r.get("extracted_values", [])

        clean_vals = [[p, v] for p, v in raw_values if v is not None]
        if not clean_vals:
            continue

        growth_analysis = []
        if any(kw in label_lower for kw in ["revenue", "profit", "earnings", "income", "expense"]):
            growth_analysis = calculate_yoy_growth(clean_vals)

        analysis_output.append({
            "table_filename": filename,
            "page_number": page,
            "source_report": source,
            "metric_label": label,
            "extracted_values": clean_vals,
            "yoy_growth_analysis": growth_analysis
        })

    output_path = Path("data/extracted_financials/financial_calculations_advanced_output.json")
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(analysis_output, f, indent=4)

    print(f"Processed financial calculations for {len(analysis_output)} metrics. Saved to {output_path}")

    # Display sample calculations
    print("\n--- Sample Calculation Results ---")
    count = 0
    for item in analysis_output:
        if item["yoy_growth_analysis"]:
            print(f"\nMetric: {item['metric_label']} (File: {item['table_filename']}, Page {item['page_number']})")
            for g in item["yoy_growth_analysis"]:
                print(f"  {g['period_current']} ({g['value_current']}) vs {g['period_previous']} ({g['value_previous']}) -> Change: {g['percentage_change']}%")
            count += 1
            if count >= 5:
                break

if __name__ == "__main__":
    process_all_financial_calculations()

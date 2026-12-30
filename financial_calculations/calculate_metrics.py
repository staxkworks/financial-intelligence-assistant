import json
import pandas as pd
from pathlib import Path

def calculate_percentage_change(current, previous):
    """
    Calculate percentage change between current and previous values.
    Formula: ((Current - Previous) / Previous) * 100
    """
    if previous is None or current is None or previous == 0:
        return None
    return round(((current - previous) / abs(previous)) * 100, 2)

def calculate_profit_margin(net_profit, revenue):
    """
    Calculate profit margin percentage.
    Formula: (Net Profit / Revenue) * 100
    """
    if net_profit is None or revenue is None or revenue == 0:
        return None
    return round((net_profit / revenue) * 100, 2)

def process_financial_calculations():
    input_path = Path("data/extracted_financials/structured_financial_metrics.json")
    if not input_path.exists():
        print("Structured financial metrics dataset not found.")
        return

    with open(input_path, "r", encoding="utf-8") as f:
        records = json.load(f)

    calculations_output = []

    # Focus on key metrics from summary tables like page 15
    for r in records:
        if r["table_filename"] == "page_15_table_1_cleaned.csv":
            label = r["metric_label"].lower()
            if "revenue" in label or "net profit" in label:
                values = r["extracted_values"] # List of [col_header, numeric_val]
                
                # Filter out non-numeric col headers if they are just counts/labels
                valid_vals = []
                for header, val in values:
                    if val is not None:
                        valid_vals.append((header, val))
                
                # If we have chronological or sequential values, calculate YoY change
                # Assuming values are ordered (e.g. latest to oldest or vice versa)
                growth_results = []
                for i in range(len(valid_vals) - 1):
                    curr_header, curr_val = valid_vals[i]
                    prev_header, prev_val = valid_vals[i+1]
                    
                    pct_change = calculate_percentage_change(curr_val, prev_val)
                    growth_results.append({
                        "period_current": curr_header,
                        "value_current": curr_val,
                        "period_previous": prev_header,
                        "value_previous": prev_val,
                        "percentage_change": pct_change
                    })

                calc_record = {
                    "table_filename": r["table_filename"],
                    "page_number": r["page_number"],
                    "metric_label": r["metric_label"],
                    "extracted_values": valid_vals,
                    "growth_analysis": growth_results
                }
                calculations_output.append(calc_record)

    output_dir = Path("data/extracted_financials")
    output_dir.mkdir(parents=True, exist_ok=True)
    output_path = output_dir / "financial_calculations_output.json"

    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(calculations_output, f, indent=4)

    print(f"Calculated financial growth and metrics for {len(calculations_output)} metrics from Page 15.")
    print(f"Saved calculation results to {output_path}")

    # Print summary of results
    for calc in calculations_output:
        print(f"\nMetric: {calc['metric_label']}")
        for g in calc["growth_analysis"]:
            print(f"  {g['period_current']} ({g['value_current']}) vs {g['period_previous']} ({g['value_previous']}): {g['percentage_change']}% change")

if __name__ == "__main__":
    process_financial_calculations()

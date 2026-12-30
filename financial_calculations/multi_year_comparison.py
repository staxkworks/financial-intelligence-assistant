import json
from pathlib import Path
import pandas as pd
import plotly.express as px

def load_financial_data():
    path = Path("data/extracted_financials/structured_financial_metrics.json")
    if not path.exists():
        print(f"Dataset not found at {path}")
        return []
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)

def extract_financial_metrics(records):
    metric_categories = {
        "Revenue": ["revenue", "revenues"],
        "Net Profit": ["net profit", "profit for the year"],
        "Expenses": ["operating expenses", "income tax expense", "expense"],
        "Assets": ["cash and cash equivalents", "financial assets", "income tax assets"]
    }
    extracted = []
    for r in records:
        label = r.get("metric_label", "").strip()
        label_lower = label.lower()
        if any(s in label_lower for s in ["intensity", "per rupee", "share"]):
            continue
        category = None
        for cat, kw_list in metric_categories.items():
            if any(kw in label_lower for kw in kw_list):
                category = cat
                break
        if not category:
            continue
        for item in r.get("extracted_values", []):
            if not isinstance(item, list) or len(item) < 2 or item[1] is None:
                continue
            period_str = str(item[0]).strip()
            year = None
            for y in ["2024", "2023", "2022", "2021", "2020", "2019"]:
                if y in period_str:
                    year = y
                    break
            if not year and period_str.isdigit() and len(period_str) == 4:
                year = period_str
            if not year:
                continue
            try:
                extracted.append({
                    "Category": category,
                    "Metric": label,
                    "Financial_Year": year,
                    "Value": float(item[1]),
                    "Source_Report": r.get("source_report", "infosys-annual-report"),
                    "Page": r.get("page_number")
                })
            except (ValueError, TypeError):
                continue
    return extracted

def build_comparison_table(extracted_data):
    if not extracted_data:
        return pd.DataFrame(), pd.DataFrame()
    df = pd.DataFrame(extracted_data)
    df_grouped = df.groupby(["Category", "Metric", "Financial_Year", "Source_Report"], as_index=False)["Value"].mean()
    pivot_df = df_grouped.pivot(index=["Category", "Metric"], columns="Financial_Year", values="Value").reset_index()
    return pivot_df, df_grouped

def calculate_yoy_and_trends(df):
    if df.empty:
        return []
    df = df.sort_values(by=["Metric", "Financial_Year"])
    results = []
    for metric, group in df.groupby("Metric"):
        group = group.sort_values("Financial_Year")
        years = group["Financial_Year"].tolist()
        vals = group["Value"].tolist()
        yoy = []
        for i in range(1, len(vals)):
            prev, curr = vals[i-1], vals[i]
            pct = round(((curr - prev) / abs(prev)) * 100, 2) if prev != 0 else None
            yoy.append({"from": years[i-1], "to": years[i], "pct_change": pct, "diff": round(curr - prev, 2)})
        trend = "Stable"
        if len(vals) >= 2:
            trend = "Increasing" if vals[-1] > vals[0] else "Decreasing"
        results.append({
            "Category": group["Category"].iloc[0],
            "Metric": metric,
            "Years": years,
            "Overall_Trend": trend,
            "YoY_Changes": yoy
        })
    return results

def create_plotly_charts(df):
    if df.empty:
        return
    out_dir = Path("data/extracted_financials")
    out_dir.mkdir(parents=True, exist_ok=True)
    chart_file = out_dir / "multi_year_financial_comparison.html"
    fig = px.bar(
        df,
        x="Financial_Year",
        y="Value",
        color="Category",
        barmode="group",
        hover_data=["Metric"],
        title="Infosys Multi-Year Financial Comparison",
        labels={"Value": "Reported Amount (₹ Crore / Units)", "Financial_Year": "Financial Year"}
    )
    fig.update_layout(template="plotly_white")
    fig.write_html(str(chart_file))
    print(f"Chart saved to {chart_file}")

def main():
    print("=== Loading Extracted Financial Dataset ===")
    data = load_financial_data()
    metrics = extract_financial_metrics(data)
    print(f"Successfully extracted {len(metrics)} multi-year financial data points.")

    pivot_table, long_df = build_comparison_table(metrics)
    print("\n=== Multi-Year Financial Comparison Table ===")
    print(pivot_table.head(15).to_string())

    trend_summary = calculate_yoy_and_trends(long_df)
    print("\n=== Year-Over-Year (YoY) Changes & Trend Analysis ===")
    for t in trend_summary[:8]:
        print(f"\n[{t['Category']}] {t['Metric']}")
        print(f"  Overall Trend: {t['Overall_Trend']}")
        for y in t["YoY_Changes"]:
            print(f"  YoY {y['from']} -> {y['to']}: {y['pct_change']}% (Change: {y['diff']})")

    create_plotly_charts(long_df)
    out_csv = Path("data/extracted_financials/multi_year_comparison_summary.csv")
    pivot_table.to_csv(out_csv, index=False)
    print(f"\nSaved comparison summary table to {out_csv}")

if __name__ == "__main__":
    main()

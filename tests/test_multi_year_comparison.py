import unittest
import pandas as pd
from pathlib import Path
from financial_calculations.multi_year_comparison import (
    load_financial_data,
    extract_financial_metrics,
    build_comparison_table,
    calculate_yoy_and_trends,
    create_plotly_charts
)

class TestMultiYearComparison(unittest.TestCase):
    def setUp(self):
        self.mock_records = [
            {
                "table_filename": "test_page_1.csv",
                "page_number": 1,
                "source_report": "infosys-test",
                "metric_label": "Revenue from operations",
                "extracted_values": [["2023", 1000.0], ["2024", 1200.0]]
            },
            {
                "table_filename": "test_page_1.csv",
                "page_number": 1,
                "source_report": "infosys-test",
                "metric_label": "Profit for the year",
                "extracted_values": [["2023", 200.0], ["2024", 250.0]]
            },
            {
                "table_filename": "test_page_2.csv",
                "page_number": 2,
                "source_report": "infosys-test",
                "metric_label": "Total operating expenses",
                "extracted_values": [["2023", 800.0], ["2024", 750.0]]
            },
            {
                "table_filename": "test_page_3.csv",
                "page_number": 3,
                "source_report": "infosys-test",
                "metric_label": "Income tax assets",
                "extracted_values": [["2023", 150.0], ["2024", 180.0]]
            }
        ]

    def test_extract_financial_metrics(self):
        metrics = extract_financial_metrics(self.mock_records)
        self.assertEqual(len(metrics), 8)
        categories = {m["Category"] for m in metrics}
        self.assertTrue({"Revenue", "Net Profit", "Expenses", "Assets"}.issubset(categories))

    def test_build_comparison_table(self):
        metrics = extract_financial_metrics(self.mock_records)
        pivot_df, df_grouped = build_comparison_table(metrics)
        self.assertFalse(pivot_df.empty)
        self.assertIn("2023", pivot_df.columns)
        self.assertIn("2024", pivot_df.columns)

    def test_calculate_yoy_and_trends(self):
        metrics = extract_financial_metrics(self.mock_records)
        _, df_grouped = build_comparison_table(metrics)
        trends = calculate_yoy_and_trends(df_grouped)
        self.assertEqual(len(trends), 4)
        
        # Verify Revenue YoY and trend
        rev_trend = next(t for t in trends if t["Category"] == "Revenue")
        self.assertEqual(rev_trend["Overall_Trend"], "Increasing")
        self.assertEqual(rev_trend["YoY_Changes"][0]["pct_change"], 20.0)

        # Verify Expenses YoY and trend
        exp_trend = next(t for t in trends if t["Category"] == "Expenses")
        self.assertEqual(exp_trend["Overall_Trend"], "Decreasing")
        self.assertEqual(exp_trend["YoY_Changes"][0]["pct_change"], -6.25)

    def test_chart_generation(self):
        metrics = extract_financial_metrics(self.mock_records)
        _, df_grouped = build_comparison_table(metrics)
        create_plotly_charts(df_grouped)
        chart_file = Path("data/extracted_financials/multi_year_financial_comparison.html")
        self.assertTrue(chart_file.exists())

if __name__ == "__main__":
    unittest.main()

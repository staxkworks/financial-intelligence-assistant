import unittest
from financial_calculations.financial_calculator import (
    calculate_percentage_change,
    calculate_profit_margin,
    calculate_yoy_growth
)

class TestFinancialCalculations(unittest.TestCase):

    def test_percentage_change_normal(self):
        # (110 - 100) / 100 * 100 = 10.0%
        self.assertEqual(calculate_percentage_change(110, 100), 10.0)
        # Decrease from 100 to 80: (80 - 100) / 100 * 100 = -20.0%
        self.assertEqual(calculate_percentage_change(80, 100), -20.0)

    def test_percentage_change_zero_previous(self):
        # Division by zero protection
        self.assertIsNone(calculate_percentage_change(100, 0))
        self.assertIsNone(calculate_percentage_change(100, 0.0))

    def test_percentage_change_missing_values(self):
        self.assertIsNone(calculate_percentage_change(None, 100))
        self.assertIsNone(calculate_percentage_change(100, None))
        self.assertIsNone(calculate_percentage_change(None, None))

    def test_profit_margin_normal(self):
        # (20 / 100) * 100 = 20.0%
        self.assertEqual(calculate_profit_margin(20, 100), 20.0)

    def test_profit_margin_zero_revenue(self):
        self.assertIsNone(calculate_profit_margin(20, 0))

    def test_profit_margin_missing(self):
        self.assertIsNone(calculate_profit_margin(None, 100))
        self.assertIsNone(calculate_profit_margin(20, None))

    def test_yoy_growth_sequential(self):
        # List of [period, value] ordered chronologically/sequentially
        data = [["2024", 120.0], ["2023", 100.0], ["2022", 80.0]]
        growth = calculate_yoy_growth(data)
        self.assertEqual(len(growth), 2)
        self.assertEqual(growth[0]["percentage_change"], 20.0) # 120 vs 100
        self.assertEqual(growth[1]["percentage_change"], 25.0) # 100 vs 80

if __name__ == "__main__":
    unittest.main()

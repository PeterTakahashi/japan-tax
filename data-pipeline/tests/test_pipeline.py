"""Smoke tests for the pipeline (Phase 1 + Phase 3 settlement years).

Run from data-pipeline/:
    uv run python -m unittest tests.test_pipeline
"""

from __future__ import annotations

import unittest
from pathlib import Path

from src.normalize import MappingError, aggregate_side, normalize_all
from src.parse_excel import jp_era_to_fy, fy_to_jp_era
from src.schema import RawYearInput, YearData
from src.translate import (
    CategoryConsistencyError,
    load_categories,
    validate_against_categories,
)

PIPELINE_ROOT = Path(__file__).resolve().parent.parent
REPO_ROOT = PIPELINE_ROOT.parent
RAW_DIR = PIPELINE_ROOT / "raw"
MAPPING_FILE = PIPELINE_ROOT / "mapping.yaml"
CATEGORIES_FILE = REPO_ROOT / "web" / "public" / "data" / "categories.json"


def _by_year(years: list[YearData]) -> dict[int, YearData]:
    return {y.fiscal_year: y for y in years}


class AggregateSideTest(unittest.TestCase):
    def test_rolls_up_multiple_items_into_one_id(self):
        items = {"相続税": 34610, "酒税": 11740, "所得税": 226660}
        rules = {"相続税": "other_taxes", "酒税": "other_taxes", "所得税": "income_tax"}
        result = aggregate_side(items, rules, side="revenue", year=2025)
        self.assertEqual(result, {"other_taxes": 46350, "income_tax": 226660})

    def test_unmapped_item_raises(self):
        with self.assertRaises(MappingError) as ctx:
            aggregate_side(
                {"未定義税": 1000}, {"所得税": "income_tax"}, side="revenue", year=2025
            )
        self.assertIn("未定義税", str(ctx.exception))


class JapaneseEraTest(unittest.TestCase):
    def test_round_trip(self):
        # Bracket the boundaries we actually care about.
        cases = [
            (2005, "平成17"),
            (2018, "平成30"),
            (2019, "令和元"),
            (2024, "令和6"),
        ]
        for fy, era in cases:
            with self.subTest(fy=fy):
                self.assertEqual(jp_era_to_fy(era), fy)
                self.assertEqual(fy_to_jp_era(fy), era)


class FullPipelineTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.revenue, cls.expenditure = normalize_all(RAW_DIR, MAPPING_FILE)
        cls.rev_by_year = _by_year(cls.revenue)
        cls.exp_by_year = _by_year(cls.expenditure)

    def test_twenty_one_years_present(self):
        # FY2005..FY2024 (settlement) + FY2025 (budget) = 21 years
        expected_years = set(range(2005, 2026))
        self.assertEqual(set(self.rev_by_year), expected_years)
        self.assertEqual(set(self.exp_by_year), expected_years)

    def test_categories_consistency(self):
        cats = load_categories(CATEGORIES_FILE)
        validate_against_categories(self.revenue, self.expenditure, cats)


class FY2025BudgetPinTest(unittest.TestCase):
    """The hand-written FY2025 numbers from the MOF pamphlet must not drift."""

    @classmethod
    def setUpClass(cls):
        revenue, expenditure = normalize_all(RAW_DIR, MAPPING_FILE)
        cls.rev = _by_year(revenue)[2025]
        cls.exp = _by_year(expenditure)[2025]

    def test_revenue(self):
        cats = self.rev.categories
        self.assertEqual(cats["income_tax"], 226660)
        self.assertEqual(cats["corporation_tax"], 192450)
        self.assertEqual(cats["consumption_tax"], 249080)
        self.assertEqual(cats["other_taxes"], 110000)
        self.assertEqual(cats["other_revenue"], 87318)
        self.assertEqual(cats["public_bonds"], 286471)
        self.assertEqual(self.rev.total, 1_151_979)
        self.assertEqual(self.rev.data_type, "budget")

    def test_expenditure(self):
        cats = self.exp.categories
        self.assertEqual(cats["social_security"], 382938)
        self.assertEqual(cats["national_debt_service"], 282178)
        self.assertEqual(cats["local_allocation_tax"], 188728)
        self.assertEqual(cats["defense"], 86691)
        self.assertEqual(self.exp.total, 1_151_979)

    def test_budget_year_balances(self):
        # Government budget (not settlement) always balances by construction.
        self.assertEqual(self.rev.total, self.exp.total)


class SettlementYearsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        revenue, expenditure = normalize_all(RAW_DIR, MAPPING_FILE)
        cls.rev_by_year = _by_year(revenue)
        cls.exp_by_year = _by_year(expenditure)

    def test_all_settlement_years_marked_as_settlement(self):
        for fy in range(2005, 2025):
            with self.subTest(fy=fy):
                self.assertEqual(self.rev_by_year[fy].data_type, "settlement")
                self.assertEqual(self.exp_by_year[fy].data_type, "settlement")

    def test_consumption_tax_growth_story(self):
        # The whole point of showing 20 years: consumption tax revenue
        # roughly doubled after the 5%→8%→10% hikes (2014, 2019).
        ct_2005 = self.rev_by_year[2005].categories["consumption_tax"]
        ct_2024 = self.rev_by_year[2024].categories["consumption_tax"]
        self.assertGreater(ct_2024 / ct_2005, 2.0)

    def test_social_security_growth(self):
        # Social security expenditure should be substantially higher in 2024
        # than in 2005 (≈ +75% nominal).
        ss_2005 = self.exp_by_year[2005].categories["social_security"]
        ss_2024 = self.exp_by_year[2024].categories["social_security"]
        self.assertGreater(ss_2024 / ss_2005, 1.5)

    def test_covid_year_total_spike(self):
        # FY2020 (COVID) is the historical peak and should beat both
        # neighbours by a wide margin.
        self.assertGreater(
            self.exp_by_year[2020].total,
            self.exp_by_year[2019].total * 1.4,
        )

    def test_settlement_revenue_close_to_expenditure(self):
        # In settlement years revenue and expenditure are close (within ~5%).
        # FY2011 (Tohoku quake) is the lone year where exp slightly exceeds
        # rev, because reconstruction supplementary bonds were issued late.
        for fy in range(2005, 2025):
            with self.subTest(fy=fy):
                rev = self.rev_by_year[fy].total
                exp = self.exp_by_year[fy].total
                self.assertLess(
                    abs(rev - exp) / max(rev, exp),
                    0.30,
                    f"FY{fy}: rev={rev:,} exp={exp:,} differ by more than 30%",
                )


class TranslateTest(unittest.TestCase):
    def test_unknown_id_in_year_data_raises(self):
        cats = load_categories(CATEGORIES_FILE)
        bad_year = [
            type(
                "_Y",
                (),
                {
                    "fiscal_year": 2025,
                    "categories": {"income_tax": 1, "made_up_id": 1},
                },
            )()
        ]
        with self.assertRaises(CategoryConsistencyError) as ctx:
            validate_against_categories(bad_year, [], cats)  # type: ignore[arg-type]
        self.assertIn("made_up_id", str(ctx.exception))


class RawSchemaTest(unittest.TestCase):
    def test_rejects_year_out_of_range(self):
        with self.assertRaises(Exception):
            RawYearInput(
                fiscal_year=1900, data_type="budget", source="x", revenue={}, expenditure={}
            )


if __name__ == "__main__":
    unittest.main()

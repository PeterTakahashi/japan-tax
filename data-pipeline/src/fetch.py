"""Download MOF source Excel files into `raw/`.

Phase 1: stub. Real downloads land in Phase 3 once mapping rules cover the
full set of historical line-item renamings (e.g. 恩給関係費 → 社会保障 merge).
For now, raw/ is populated by hand from the MOF FY2025 budget pamphlet —
see README for the source PDF.
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class ExcelSource:
    name: str
    url: str
    target_filename: str


# Authoritative MOF Excel files for the 20-year time series. Listed for
# reference; not fetched in Phase 1.
MOF_SOURCES: tuple[ExcelSource, ...] = (
    ExcelSource(
        name="一般会計歳入主要科目別決算 (第4表, 昭和57年度〜)",
        url="https://www.mof.go.jp/policy/budget/reference/statistics/04.xlsx",
        target_filename="mof_revenue_settlement.xlsx",
    ),
    ExcelSource(
        name="主要経費別分類による歳出予算現額及び決算額 (第20表, 昭和42年度〜)",
        url="https://www.mof.go.jp/policy/budget/reference/statistics/20.xlsx",
        target_filename="mof_expenditure_settlement.xlsx",
    ),
    ExcelSource(
        name="一般会計歳入主要科目別予算 (第3表, 昭和57年度〜)",
        url="https://www.mof.go.jp/policy/budget/reference/statistics/03.xlsx",
        target_filename="mof_revenue_budget.xlsx",
    ),
    ExcelSource(
        name="主要経費別分類による歳出当初・補正予算 (第19表(2), 昭和60年度〜令和6年度)",
        url="https://www.mof.go.jp/policy/budget/reference/statistics/19b.xlsx",
        target_filename="mof_expenditure_budget.xlsx",
    ),
    ExcelSource(
        name="昭和54年度以降の税収の推移",
        url="https://www.mof.go.jp/tax_policy/summary/condition/zeisyu.xls",
        target_filename="mof_tax_revenue_history.xls",
    ),
)


def fetch_all(_raw_dir: str) -> None:
    raise NotImplementedError(
        "fetch.fetch_all is a Phase 3 task — see MOF_SOURCES for the URL list. "
        "For Phase 1, populate raw/ by hand from the MOF FY2025 budget pamphlet."
    )

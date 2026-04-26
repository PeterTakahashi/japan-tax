"""End-to-end pipeline: raw/ + mapping.yaml + categories.json -> web/public/data/*.json

Run:
    uv run python -m src.build

Outputs:
    web/public/data/revenue.json
    web/public/data/expenditure.json
    web/public/data/meta.json

categories.json lives in web/public/data/ and is hand-edited; this script
only verifies that the canonical ids referenced by the normalized data line
up with what the master defines.
"""

from __future__ import annotations

import json
import sys
from datetime import date
from pathlib import Path

import yaml

from .normalize import normalize_all
from .schema import DataSource, MetaFile, SideDataset, YearData
from .translate import load_categories, validate_against_categories

PIPELINE_ROOT = Path(__file__).resolve().parent.parent
REPO_ROOT = PIPELINE_ROOT.parent
RAW_DIR = PIPELINE_ROOT / "raw"
MAPPING_FILE = PIPELINE_ROOT / "mapping.yaml"
DEFLATOR_FILE = RAW_DIR / "deflator.yaml"
WEB_DATA_DIR = REPO_ROOT / "web" / "public" / "data"
CATEGORIES_FILE = WEB_DATA_DIR / "categories.json"

DATA_SOURCES = [
    DataSource(
        name="財務省 日本の財政関係資料 令和7年10月",
        url="https://www.mof.go.jp/policy/budget/fiscal_condition/related_data/202510_01.pdf",
        accessed="2026-04-26",
    ),
    DataSource(
        name="財務省 統計表一覧",
        url="https://www.mof.go.jp/policy/budget/reference/statistics/data.htm",
        accessed="2026-04-26",
    ),
    DataSource(
        name="財務省 税収に関する資料",
        url="https://www.mof.go.jp/tax_policy/summary/condition/a03.htm",
        accessed="2026-04-26",
    ),
]

NOTES = {
    "ja": (
        "FY2005–FY2024 は決算ベース、FY2025 は当初予算。"
        "20年でのトレンド比較のため、GDPデフレーター（2015年基準を FY2025 に再基準化）"
        "で実質値に変換するトグルを用意。"
    ),
    "en": (
        "FY2005–FY2024 are settlement figures; FY2025 is the initial budget. "
        "Use the nominal/real toggle to view amounts adjusted by the GDP "
        "deflator (rebased from 2015=100 to FY2025)."
    ),
    "zh": (
        "FY2005–FY2024 为决算数据，FY2025 为当初预算。"
        "使用名目/实际切换可查看以GDP平减指数（2015年基期换算到FY2025）调整后的金额。"
    ),
}


def _build_side(years: list[YearData]) -> SideDataset:
    return SideDataset(years=years)


def _load_deflator() -> dict[str, object]:
    """Load deflator.yaml and rebase to base_year so multipliers are 1.0 there."""
    raw = yaml.safe_load(DEFLATOR_FILE.read_text(encoding="utf-8")) or {}
    base_year = int(raw["base_year"])
    raw_values: dict[int, float] = {int(k): float(v) for k, v in raw["values"].items()}
    base_index = raw_values[base_year]
    multipliers = {
        str(year): round(base_index / index, 6)
        for year, index in raw_values.items()
    }
    return {
        "base_year": base_year,
        "indices": {str(y): v for y, v in raw_values.items()},
        "multipliers": multipliers,
        "notes": {
            "ja": str(raw.get("note_ja", "")),
            "en": str(raw.get("note_en", "")),
            "zh": str(raw.get("note_zh", "")),
        },
    }


def _build_meta(years: list[YearData]) -> MetaFile:
    deflator = _load_deflator()
    return MetaFile(
        last_updated=date.today().isoformat(),
        data_sources=DATA_SOURCES,
        deflator=deflator,
        notes=NOTES,
    )


def _write_json(path: Path, payload: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2, sort_keys=False) + "\n",
        encoding="utf-8",
    )


def main() -> int:
    print(f"[build] raw_dir={RAW_DIR}")
    print(f"[build] mapping={MAPPING_FILE}")
    print(f"[build] out_dir={WEB_DATA_DIR}")

    revenue_years, expenditure_years = normalize_all(RAW_DIR, MAPPING_FILE)
    print(f"[build] normalized {len(revenue_years)} fiscal year(s)")

    categories = load_categories(CATEGORIES_FILE)
    validate_against_categories(revenue_years, expenditure_years, categories)
    print("[build] category consistency check passed")

    revenue_dataset = _build_side(revenue_years)
    expenditure_dataset = _build_side(expenditure_years)
    meta = _build_meta(revenue_years)

    _write_json(WEB_DATA_DIR / "revenue.json", revenue_dataset.model_dump())
    _write_json(WEB_DATA_DIR / "expenditure.json", expenditure_dataset.model_dump())
    _write_json(WEB_DATA_DIR / "meta.json", meta.model_dump())

    for y in revenue_years:
        print(f"[build] FY{y.fiscal_year} revenue total = {y.total:,} 億円")
    for y in expenditure_years:
        print(f"[build] FY{y.fiscal_year} expenditure total = {y.total:,} 億円")

    print("[build] done")
    return 0


if __name__ == "__main__":
    sys.exit(main())

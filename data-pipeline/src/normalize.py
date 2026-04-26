"""Roll up raw MOF line items into canonical category ids.

Reads:
  - raw/*.yaml  (one file per fiscal year; see RawYearInput in schema.py)
  - mapping.yaml  (raw line item -> canonical id, per side)

Produces a list of YearData ready for assembly into the per-side dataset.

The mapping layer exists because MOF source categories drift over the 20-year
horizon (e.g. 恩給関係費 was an independent line item until merged into
社会保障 in later years). Future raw inputs should map cleanly through the
same canonical id set.
"""

from __future__ import annotations

from collections import defaultdict
from pathlib import Path

import yaml

from .schema import RawYearInput, Side, YearData

UNMAPPED_SENTINEL = "__unmapped__"


class MappingError(ValueError):
    """Raised when a raw line item has no rule in mapping.yaml."""


def load_mapping(mapping_path: Path) -> dict[Side, dict[str, str]]:
    raw = yaml.safe_load(mapping_path.read_text(encoding="utf-8")) or {}
    if not isinstance(raw, dict) or not {"revenue", "expenditure"}.issubset(raw):
        raise MappingError(
            f"mapping file {mapping_path} must define top-level 'revenue' and 'expenditure'"
        )
    return {
        "revenue": dict(raw["revenue"]),
        "expenditure": dict(raw["expenditure"]),
    }


def load_raw_year(year_path: Path) -> RawYearInput:
    raw = yaml.safe_load(year_path.read_text(encoding="utf-8"))
    return RawYearInput.model_validate(raw)


def aggregate_side(
    items: dict[str, int],
    rules: dict[str, str],
    *,
    side: Side,
    year: int,
) -> dict[str, int]:
    out: dict[str, int] = defaultdict(int)
    unmapped: list[str] = []
    for name, value in items.items():
        canonical = rules.get(name)
        if canonical is None:
            unmapped.append(name)
            continue
        out[canonical] += int(value)
    if unmapped:
        raise MappingError(
            f"FY{year} {side}: no mapping rule for line items: {unmapped}. "
            f"Add them to mapping.yaml under '{side}:'."
        )
    return dict(out)


def normalize_year(
    raw: RawYearInput,
    mapping: dict[Side, dict[str, str]],
) -> tuple[YearData, YearData]:
    revenue_categories = aggregate_side(
        raw.revenue, mapping["revenue"], side="revenue", year=raw.fiscal_year
    )
    expenditure_categories = aggregate_side(
        raw.expenditure, mapping["expenditure"], side="expenditure", year=raw.fiscal_year
    )
    revenue = YearData(
        fiscal_year=raw.fiscal_year,
        data_type=raw.data_type,
        total=sum(revenue_categories.values()),
        categories=revenue_categories,
    )
    expenditure = YearData(
        fiscal_year=raw.fiscal_year,
        data_type=raw.data_type,
        total=sum(expenditure_categories.values()),
        categories=expenditure_categories,
    )
    return revenue, expenditure


def normalize_all(raw_dir: Path, mapping_path: Path) -> tuple[list[YearData], list[YearData]]:
    mapping = load_mapping(mapping_path)
    revenue: list[YearData] = []
    expenditure: list[YearData] = []
    year_files = sorted(raw_dir.glob("fy*.yaml"))
    if not year_files:
        raise FileNotFoundError(
            f"no raw year files (fy*.yaml) found in {raw_dir}. "
            "See README for the expected raw input format."
        )
    for path in year_files:
        raw = load_raw_year(path)
        rev, exp = normalize_year(raw, mapping)
        revenue.append(rev)
        expenditure.append(exp)
    return revenue, expenditure


__all__ = [
    "MappingError",
    "aggregate_side",
    "load_mapping",
    "load_raw_year",
    "normalize_all",
    "normalize_year",
]

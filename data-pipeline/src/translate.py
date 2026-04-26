"""Validate that normalized data is consistent with the categories master.

categories.json is the source of truth for what canonical ids exist and how
they are labeled in each locale. This module verifies that:

  1. Every canonical id used in normalized YearData rows has a categories.json
     entry on the correct side (revenue or expenditure).
  2. Every category defined in categories.json appears in at least one year
     (catches orphaned categories — usually a sign that mapping.yaml was
     edited without updating the master, or vice versa).

The frontend reads categories.json directly for labels, so this module does
not produce a translated dataset — it only fails the build when the two
sides drift apart.
"""

from __future__ import annotations

import json
from pathlib import Path

from .schema import CategoriesFile, Side, YearData


class CategoryConsistencyError(ValueError):
    pass


def load_categories(path: Path) -> CategoriesFile:
    return CategoriesFile.model_validate(json.loads(path.read_text(encoding="utf-8")))


def _ids_for_side(categories: CategoriesFile, side: Side) -> set[str]:
    entries = categories.revenue if side == "revenue" else categories.expenditure
    return {e.id for e in entries}


def validate_against_categories(
    revenue_years: list[YearData],
    expenditure_years: list[YearData],
    categories: CategoriesFile,
) -> None:
    errors: list[str] = []

    for side, years in (("revenue", revenue_years), ("expenditure", expenditure_years)):
        defined = _ids_for_side(categories, side)  # type: ignore[arg-type]
        used: set[str] = set()
        for y in years:
            unknown = set(y.categories) - defined
            if unknown:
                errors.append(
                    f"FY{y.fiscal_year} {side}: unknown category ids {sorted(unknown)} "
                    f"— add them to categories.json or fix mapping.yaml"
                )
            used.update(y.categories)
        orphans = defined - used
        if orphans:
            errors.append(
                f"{side}: categories defined but never used in any year: {sorted(orphans)}"
            )

    if errors:
        raise CategoryConsistencyError("\n".join(errors))


__all__ = ["CategoryConsistencyError", "load_categories", "validate_against_categories"]

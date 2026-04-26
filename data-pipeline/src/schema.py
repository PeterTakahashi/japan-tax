from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, field_validator

DataType = Literal["budget", "settlement"]
Locale = Literal["ja", "en", "zh"]
Side = Literal["revenue", "expenditure"]


class RawYearInput(BaseModel):
    """The shape of a raw year file in `raw/`. Keys under revenue/expenditure are
    the original Japanese line-item names from MOF source documents — they are
    rolled up into canonical category ids by `normalize.py`."""

    fiscal_year: int = Field(ge=1950, le=2100)
    data_type: DataType
    source: str
    revenue: dict[str, int]
    expenditure: dict[str, int]


class YearData(BaseModel):
    """Normalized data for a single fiscal year, ready for JSON output."""

    fiscal_year: int = Field(ge=1950, le=2100)
    data_type: DataType
    total: int = Field(ge=0)
    categories: dict[str, int]


class SideDataset(BaseModel):
    """The full multi-year dataset for one side (revenue or expenditure)."""

    schema_version: str = "1.0"
    unit: Literal["100M_JPY"] = "100M_JPY"
    currency: Literal["JPY"] = "JPY"
    years: list[YearData]

    @field_validator("years")
    @classmethod
    def _years_sorted_unique(cls, v: list[YearData]) -> list[YearData]:
        years = [y.fiscal_year for y in v]
        if len(set(years)) != len(years):
            raise ValueError(f"duplicate fiscal years: {years}")
        return sorted(v, key=lambda y: y.fiscal_year)


class CategoryEntry(BaseModel):
    id: str
    labels: dict[Locale, str]
    color: str
    description: dict[Locale, str]


class CategoriesFile(BaseModel):
    schema_version: str
    revenue: list[CategoryEntry]
    expenditure: list[CategoryEntry]


class DataSource(BaseModel):
    name: str
    url: str
    accessed: str


class MetaFile(BaseModel):
    last_updated: str
    data_sources: list[DataSource]
    deflator: dict[str, object]
    notes: dict[Locale, str]

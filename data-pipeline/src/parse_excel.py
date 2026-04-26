"""Parse the three MOF Excel files into per-year raw YAML inputs.

Sources (drop into raw/excel/ via fetch.py — see README):
  - mof_revenue_settlement.xlsx (第4表): one sheet '4表', years as rows,
    columns include 租税/印紙収入/公債金/雑収入/etc. Unit: 百万円.
  - mof_expenditure_settlement.xlsx (第20表): one sheet per fiscal year
    (e.g. '令和6'), with section headers in '（…）' and 計/小計 rows.
    Unit: 千円.
  - mof_tax_revenue_history.xls (税収推移): single sheet 'S54~R6', years
    as rows, columns for 一般会計税収/所得税/法人税/消費税. Unit: 億円.

Output: raw/fy{YEAR}.yaml — same shape as Phase 1's hand-written file.
The unit in the YAML is 億円 (matches RawYearInput in schema.py).
"""

from __future__ import annotations

from pathlib import Path

import xlrd
import yaml
from openpyxl import load_workbook

PIPELINE_ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = PIPELINE_ROOT / "raw"
EXCEL_DIR = RAW_DIR / "excel"

EXPENDITURE_FILE = EXCEL_DIR / "mof_expenditure_settlement.xlsx"
REVENUE_FILE = EXCEL_DIR / "mof_revenue_settlement.xlsx"
TAX_HISTORY_FILE = EXCEL_DIR / "mof_tax_revenue_history.xls"

# Fiscal years we want as settlement data. FY2025 stays as the hand-written
# budget file from Phase 1.
TARGET_FISCAL_YEARS = list(range(2005, 2025))  # FY2005..FY2024

MISSING_TOKENS = {"-", "ー", "―", "△", ""}


def _to_oku_from_sen_yen(value: object) -> int | None:
    """1,000円単位 (千円) → 億円. None for missing/invalid."""
    if value is None:
        return None
    s = str(value).strip()
    if s in MISSING_TOKENS:
        return None
    try:
        return int(round(float(s) / 100_000))
    except (ValueError, TypeError):
        return None


def _to_oku_from_million_yen(value: object) -> int | None:
    """百万円 → 億円."""
    if value is None:
        return None
    s = str(value).strip()
    if s in MISSING_TOKENS:
        return None
    try:
        return int(round(float(s) / 100))
    except (ValueError, TypeError):
        return None


def _norm_label(s: object) -> str:
    if s is None:
        return ""
    return str(s).replace("\n", "").replace("　", "").strip()


def jp_era_to_fy(era_name: str) -> int:
    """'平成17' → 2005; '令和元' → 2019; '令和6' → 2024."""
    if era_name.startswith("平成"):
        suffix = era_name.removeprefix("平成")
        n = 1 if suffix == "元" else int(suffix)
        return 1988 + n
    if era_name.startswith("令和"):
        suffix = era_name.removeprefix("令和")
        n = 1 if suffix == "元" else int(suffix)
        return 2018 + n
    raise ValueError(f"unknown era prefix: {era_name!r}")


def fy_to_jp_era(fy: int) -> str:
    """2005 → '平成17'; 2019 → '令和元'; 2024 → '令和6'."""
    if 2019 <= fy <= 2099:
        n = fy - 2018
        return "令和元" if n == 1 else f"令和{n}"
    if 1989 <= fy <= 2018:
        n = fy - 1988
        return "平成元" if n == 1 else f"平成{n}"
    raise ValueError(f"fy out of range: {fy}")


def parse_expenditure_year_sheet(ws) -> dict[str, int]:
    """Roll up one fiscal-year sheet into a {top-level label: 億円} dict.

    Walks rows, treating '（…）' as section headers and the following
    '計' as the section total. Direct rows (no section context) are taken
    as their own top-level item.

    The settlement column is 5 (決算額). 千円 → 億円 conversion is applied.
    """
    out: dict[str, int] = {}
    section: str | None = None
    section_total: int | None = None

    for r in range(1, ws.max_row + 1):
        label = _norm_label(ws.cell(row=r, column=2).value)
        if not label:
            continue
        cell5 = ws.cell(row=r, column=5).value

        if label == "合計":
            continue  # grand total, derived from sum of categories
        if label.startswith("（") and label.endswith("）"):
            section = label.strip("（）")
            section_total = None
            continue
        if label == "計":
            if section is not None:
                v = _to_oku_from_sen_yen(cell5)
                if v is not None:
                    out[section] = out.get(section, 0) + v
                section = None
            continue
        if label == "小計":
            continue  # within-section partial total — skip in favor of 計
        if section is not None:
            continue  # leaf inside an open section
        # Top-level direct item
        v = _to_oku_from_sen_yen(cell5)
        if v is not None:
            out[label] = out.get(label, 0) + v
    return out


def parse_expenditure(path: Path = EXPENDITURE_FILE) -> dict[int, dict[str, int]]:
    wb = load_workbook(path, data_only=True, read_only=True)
    result: dict[int, dict[str, int]] = {}
    try:
        for sheet in wb.sheetnames:
            try:
                fy = jp_era_to_fy(sheet)
            except ValueError:
                continue
            if fy not in TARGET_FISCAL_YEARS:
                continue
            ws = wb[sheet]
            result[fy] = parse_expenditure_year_sheet(ws)
    finally:
        wb.close()
    return result


# Revenue (4表) row-by-row column layout — confirmed from the actual file.
REVENUE_COLS = {
    "era": 1,        # 元号 (only on era boundaries)
    "year": 2,       # 年/年度 number within era
    "tax_yen": 5,    # 租税
    "stamp": 6,      # 印紙収入
    "tax_total": 7,  # 計 (租税+印紙)
    "monopoly_jp": 8,
    "monopoly_alc": 9,
    "monopoly_total": 10,
    "kangyo": 11,    # 官業益金及官業収入
    "gov_assets": 12,  # 政府資産整理収入
    "misc": 13,      # 雑収入
    "bonds": 14,     # 公債金
    "carryover": 15,  # 前年度剰余金受入
    "total": 16,     # 合計
}


def parse_revenue_sheet(path: Path = REVENUE_FILE) -> dict[int, dict[str, int | None]]:
    wb = load_workbook(path, data_only=True, read_only=True)
    out: dict[int, dict[str, int | None]] = {}
    try:
        ws = wb["4表"]
        current_era: str | None = None
        for r in range(1, ws.max_row + 1):
            era_cell = _norm_label(ws.cell(row=r, column=REVENUE_COLS["era"]).value)
            year_cell_raw = ws.cell(row=r, column=REVENUE_COLS["year"]).value
            year_cell = _norm_label(year_cell_raw)
            if era_cell in {"昭和", "平成", "令和"}:
                current_era = era_cell
            if not year_cell or current_era is None:
                continue
            # year_cell is either '元' or a number-as-string ('57', '6.0')
            if year_cell == "元":
                era_n = 1
            else:
                try:
                    era_n = int(float(year_cell))
                except ValueError:
                    continue
            try:
                fy = jp_era_to_fy(f"{current_era}{'元' if era_n == 1 else era_n}")
            except ValueError:
                continue
            if fy not in TARGET_FISCAL_YEARS:
                continue
            out[fy] = {
                # All values from this sheet are in 百万円.
                "stamp": _to_oku_from_million_yen(ws.cell(row=r, column=REVENUE_COLS["stamp"]).value),
                "kangyo": _to_oku_from_million_yen(ws.cell(row=r, column=REVENUE_COLS["kangyo"]).value),
                "gov_assets": _to_oku_from_million_yen(ws.cell(row=r, column=REVENUE_COLS["gov_assets"]).value),
                "misc": _to_oku_from_million_yen(ws.cell(row=r, column=REVENUE_COLS["misc"]).value),
                "bonds": _to_oku_from_million_yen(ws.cell(row=r, column=REVENUE_COLS["bonds"]).value),
                "carryover": _to_oku_from_million_yen(ws.cell(row=r, column=REVENUE_COLS["carryover"]).value),
                "monopoly_total": _to_oku_from_million_yen(ws.cell(row=r, column=REVENUE_COLS["monopoly_total"]).value),
                "tax_total_w_stamp": _to_oku_from_million_yen(ws.cell(row=r, column=REVENUE_COLS["tax_total"]).value),
                "grand_total": _to_oku_from_million_yen(ws.cell(row=r, column=REVENUE_COLS["total"]).value),
            }
    finally:
        wb.close()
    return out


def parse_tax_history(path: Path = TAX_HISTORY_FILE) -> dict[int, dict[str, int]]:
    """Returns {fy: {income_tax: oku, corporation_tax: oku, consumption_tax: oku, total_tax: oku}}.

    Unit on this sheet is already 億円, so no conversion is needed.
    """
    wb = xlrd.open_workbook(path)
    ws = wb.sheet_by_name("S54~R6")
    out: dict[int, dict[str, int]] = {}
    for r in range(ws.nrows):
        # col 3 (index 3) is 西暦 as float; col 4 is total tax
        try:
            yyyy_cell = ws.cell_value(r, 3)
            if not isinstance(yyyy_cell, (int, float)) or yyyy_cell == 0:
                continue
            fy = int(yyyy_cell)
        except Exception:
            continue
        if fy not in TARGET_FISCAL_YEARS:
            continue

        def _v(col: int) -> int:
            v = ws.cell_value(r, col)
            if isinstance(v, (int, float)):
                return int(round(v))
            s = str(v).strip()
            if s in MISSING_TOKENS:
                return 0
            return int(round(float(s)))

        out[fy] = {
            "total_tax": _v(4),
            "income_tax": _v(5),
            "corporation_tax": _v(6),
            "consumption_tax": _v(7),
        }
    return out


def build_revenue_raw(fy: int, summary: dict[str, int | None], tax: dict[str, int]) -> dict[str, int]:
    """Combine the 4表 line items + zeisyu tax breakdown into one
    {label: 億円} dict ready for raw/fy{fy}.yaml's `revenue:` block.

    Mapping conventions match Phase 1:
      - "所得税" / "法人税" / "消費税": from zeisyu directly
      - "その他税収" + "印紙収入": derived (zeisyu total minus the 3 majors)
      - "雑収入" / "前年度剰余金受入" / etc: from 4表
      - "公債金": from 4表
    """
    other_taxes = tax["total_tax"] - tax["income_tax"] - tax["corporation_tax"] - tax["consumption_tax"]
    out: dict[str, int] = {
        "所得税": tax["income_tax"],
        "法人税": tax["corporation_tax"],
        "消費税": tax["consumption_tax"],
        "その他の税収": other_taxes,  # this includes inheritance/liquor/gasoline/tobacco/etc
        "公債金": summary.get("bonds") or 0,
    }
    # Non-tax revenue components from 4表 — sum into a single "その他収入" bucket
    other_rev = 0
    for k in ("kangyo", "gov_assets", "misc", "carryover", "monopoly_total"):
        v = summary.get(k)
        if v is not None:
            other_rev += v
    out["その他収入"] = other_rev
    return out


def main() -> int:
    revenue_summary = parse_revenue_sheet()
    tax_history = parse_tax_history()
    expenditure = parse_expenditure()

    written = 0
    for fy in TARGET_FISCAL_YEARS:
        if fy not in expenditure:
            print(f"[parse] skip FY{fy}: no expenditure sheet")
            continue
        if fy not in tax_history:
            print(f"[parse] skip FY{fy}: no tax history row")
            continue
        if fy not in revenue_summary:
            print(f"[parse] skip FY{fy}: no revenue 4表 row")
            continue

        rev = build_revenue_raw(fy, revenue_summary[fy], tax_history[fy])
        exp = expenditure[fy]

        payload = {
            "fiscal_year": fy,
            "data_type": "settlement",
            "source": (
                f"MOF 第4表 + 第20表 ({fy_to_jp_era(fy)}) + 税収推移 zeisyu.xls; "
                "parsed by data-pipeline/src/parse_excel.py"
            ),
            "revenue": rev,
            "expenditure": exp,
        }
        path = RAW_DIR / f"fy{fy}.yaml"
        path.write_text(
            yaml.safe_dump(payload, allow_unicode=True, sort_keys=False, width=120),
            encoding="utf-8",
        )
        written += 1
        rev_total = sum(rev.values())
        exp_total = sum(exp.values())
        print(
            f"[parse] FY{fy} settlement: revenue {rev_total:,} 億円, expenditure {exp_total:,} 億円  -> {path.name}"
        )
    print(f"[parse] wrote {written} year file(s)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

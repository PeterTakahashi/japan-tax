import "server-only";

import { promises as fs } from "node:fs";
import path from "node:path";

import type { Locale } from "./locales";

export type DataType = "budget" | "settlement";
export type Basis = "nominal" | "real";

export interface YearData {
  fiscal_year: number;
  data_type: DataType;
  total: number;
  categories: Record<string, number>;
}

export interface SideDataset {
  schema_version: string;
  unit: string;
  currency: string;
  years: YearData[];
}

export interface CategoryEntry {
  id: string;
  labels: Record<Locale, string>;
  color: string;
  description: Record<Locale, string>;
}

export interface CategoriesFile {
  schema_version: string;
  revenue: CategoryEntry[];
  expenditure: CategoryEntry[];
}

export interface DeflatorBlock {
  base_year: number;
  indices: Record<string, number>;
  multipliers: Record<string, number>;
  notes: Record<Locale, string>;
}

export interface MetaFile {
  last_updated: string;
  data_sources: { name: string; url: string; accessed: string }[];
  deflator: DeflatorBlock;
  notes: Record<Locale, string>;
}

const DATA_DIR = path.join(process.cwd(), "public", "data");

async function readJson<T>(filename: string): Promise<T> {
  const raw = await fs.readFile(path.join(DATA_DIR, filename), "utf-8");
  return JSON.parse(raw) as T;
}

export const getRevenue = () => readJson<SideDataset>("revenue.json");
export const getExpenditure = () => readJson<SideDataset>("expenditure.json");
export const getCategories = () => readJson<CategoriesFile>("categories.json");
export const getMeta = () => readJson<MetaFile>("meta.json");

export interface CategorySlice {
  id: string;
  label: string;
  description: string;
  color: string;
  value: number; // 億円, possibly deflator-adjusted
  share: number; // 0-100
}

/**
 * Multiply a year's nominal categories by the year's deflator multiplier.
 * `multipliers` maps "YYYY" → ratio (base_index / year_index). Returns a
 * new YearData with the same shape but real-value totals.
 */
export function applyDeflator(year: YearData, multipliers: Record<string, number>): YearData {
  const m = multipliers[String(year.fiscal_year)];
  if (m === undefined || m === 1) return year;
  const categories: Record<string, number> = {};
  let total = 0;
  for (const [k, v] of Object.entries(year.categories)) {
    const adj = Math.round(v * m);
    categories[k] = adj;
    total += adj;
  }
  return { ...year, categories, total };
}

/**
 * Hydrate raw category id->amount map into ordered, locale-labeled slices,
 * sorted descending by value. Filters out zero/negative values.
 */
export function buildSlices(
  year: YearData,
  catalog: CategoryEntry[],
  locale: Locale,
): CategorySlice[] {
  const total = year.total;
  const byId = new Map(catalog.map((c) => [c.id, c] as const));

  return Object.entries(year.categories)
    .filter(([, value]) => value > 0)
    .map(([id, value]) => {
      const cat = byId.get(id);
      if (!cat) {
        throw new Error(
          `category id "${id}" appears in data but has no entry in categories.json`,
        );
      }
      return {
        id,
        label: cat.labels[locale],
        description: cat.description[locale],
        color: cat.color,
        value,
        share: total === 0 ? 0 : (value / total) * 100,
      };
    })
    .sort((a, b) => b.value - a.value);
}

export function pickYear(dataset: SideDataset, fiscalYear: number): YearData {
  const found = dataset.years.find((y) => y.fiscal_year === fiscalYear);
  if (!found) {
    throw new Error(`no data for fiscal year ${fiscalYear}`);
  }
  return found;
}

export function latestYear(dataset: SideDataset): YearData {
  if (dataset.years.length === 0) {
    throw new Error("dataset has no years");
  }
  return dataset.years.reduce((acc, y) =>
    y.fiscal_year > acc.fiscal_year ? y : acc,
  );
}

export function availableYears(dataset: SideDataset): number[] {
  return dataset.years.map((y) => y.fiscal_year).sort((a, b) => b - a);
}

export interface TimeSeriesPoint {
  year: number;
  total: number;
  data_type: DataType;
  /** Per category id, the (possibly real-adjusted) value in 億円. */
  values: Record<string, number>;
}

/**
 * Build the long-format time series the area chart consumes. If `basis` is
 * 'real', applies deflator multipliers; otherwise pass-through.
 */
export function buildTimeSeries(
  dataset: SideDataset,
  basis: Basis,
  multipliers: Record<string, number>,
): TimeSeriesPoint[] {
  return dataset.years
    .slice()
    .sort((a, b) => a.fiscal_year - b.fiscal_year)
    .map((y) => {
      const adjusted = basis === "real" ? applyDeflator(y, multipliers) : y;
      return {
        year: adjusted.fiscal_year,
        total: adjusted.total,
        data_type: adjusted.data_type,
        values: adjusted.categories,
      };
    });
}

export type Side = "revenue" | "expenditure";

export function isBasis(value: string | undefined): value is Basis {
  return value === "nominal" || value === "real";
}

export function isSide(value: string | undefined): value is Side {
  return value === "revenue" || value === "expenditure";
}

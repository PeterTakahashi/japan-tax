"use client";

import { useMemo } from "react";
import {
  Area,
  AreaChart as RAreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TooltipContentProps } from "recharts/types/component/Tooltip";

import type { CategoryEntry, TimeSeriesPoint } from "@/lib/data";
import type { Locale } from "@/lib/locales";
import { formatAmount } from "@/lib/format";

interface AreaChartProps {
  series: TimeSeriesPoint[];
  catalog: CategoryEntry[];
  locale: Locale;
  /** Years where data_type = "budget" — visually marked with a vertical band. */
  budgetYears: number[];
  totalLabel: string;
}

interface ChartDatum {
  year: number;
  total: number;
  data_type: string;
  [categoryId: string]: number | string;
}

export function AreaChart({
  series,
  catalog,
  locale,
  budgetYears,
  totalLabel,
}: AreaChartProps) {
  // Display order: largest categories at the bottom of the stack.
  // Use the *latest* year's values to decide stacking order so the chart
  // reads in a stable, intuitive way.
  const orderedCatalog = useMemo(() => {
    const last = series[series.length - 1];
    if (!last) return catalog;
    return [...catalog].sort((a, b) => {
      const av = last.values[a.id] ?? 0;
      const bv = last.values[b.id] ?? 0;
      return bv - av;
    });
  }, [catalog, series]);

  const data: ChartDatum[] = useMemo(
    () =>
      series.map((p) => {
        const row: ChartDatum = {
          year: p.year,
          total: p.total,
          data_type: p.data_type,
        };
        for (const cat of catalog) {
          row[cat.id] = p.values[cat.id] ?? 0;
        }
        return row;
      }),
    [series, catalog],
  );

  const localeTag = locale === "ja" ? "ja-JP" : locale === "zh" ? "zh-CN" : "en-US";

  return (
    <div className="h-[360px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RAreaChart
          data={data}
          margin={{ top: 12, right: 16, bottom: 12, left: 8 }}
        >
          <defs>
            {orderedCatalog.map((cat) => (
              <linearGradient
                key={cat.id}
                id={`area-grad-${cat.id}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor={cat.color} stopOpacity={0.85} />
                <stop offset="100%" stopColor={cat.color} stopOpacity={0.55} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid
            stroke="currentColor"
            strokeOpacity={0.08}
            vertical={false}
          />
          <XAxis
            dataKey="year"
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11, fill: "currentColor", opacity: 0.6 }}
            tickFormatter={(v: number) => `'${String(v).slice(2)}`}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11, fill: "currentColor", opacity: 0.6 }}
            tickFormatter={(v: number) =>
              `${(v / 10_000).toLocaleString(localeTag, {
                maximumFractionDigits: 0,
              })}`
            }
            width={36}
          />
          <Tooltip
            content={(props) => (
              <AreaTooltip
                {...(props as TooltipContentProps<number, string>)}
                catalog={orderedCatalog}
                locale={locale}
                totalLabel={totalLabel}
              />
            )}
          />
          {orderedCatalog.map((cat) => (
            <Area
              key={cat.id}
              type="monotone"
              dataKey={cat.id}
              name={cat.labels[locale]}
              stackId="stack"
              stroke={cat.color}
              strokeWidth={0.5}
              fill={`url(#area-grad-${cat.id})`}
              isAnimationActive={false}
            />
          ))}
        </RAreaChart>
      </ResponsiveContainer>
      {budgetYears.length > 0 && (
        <p className="mt-1 text-right text-[10px] text-stone-500 dark:text-stone-500">
          * {budgetYears.join(", ")} = {locale === "ja" ? "予算" : locale === "zh" ? "预算" : "budget"}
        </p>
      )}
    </div>
  );
}

function AreaTooltip({
  active,
  payload,
  label,
  catalog,
  locale,
  totalLabel,
}: TooltipContentProps<number, string> & {
  catalog: CategoryEntry[];
  locale: Locale;
  totalLabel: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const datum = payload[0].payload as ChartDatum;
  const total = datum.total;
  // Stack from bottom to top is the same as catalog order; show top-down (= visual order).
  const items = [...catalog].reverse();

  return (
    <div className="rounded-md border border-stone-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-stone-700 dark:bg-stone-900/95">
      <div className="mb-1 font-medium tabular-nums">FY{label}</div>
      <table className="border-separate border-spacing-x-2">
        <tbody>
          {items.map((cat) => {
            const v = (datum[cat.id] as number) ?? 0;
            if (v <= 0) return null;
            return (
              <tr key={cat.id}>
                <td>
                  <span
                    className="inline-block h-2 w-2 rounded-full align-middle"
                    style={{ background: cat.color }}
                  />
                </td>
                <td className="pr-2">{cat.labels[locale]}</td>
                <td className="text-right tabular-nums">
                  {formatAmount(v, locale)}
                </td>
              </tr>
            );
          })}
          <tr className="border-t border-stone-200 dark:border-stone-700">
            <td />
            <td className="pt-1 font-medium">{totalLabel}</td>
            <td className="pt-1 text-right font-medium tabular-nums">
              {formatAmount(total, locale)}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

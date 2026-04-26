"use client";

import dynamic from "next/dynamic";

import type { CategoryEntry, TimeSeriesPoint } from "@/lib/data";
import type { Locale } from "@/lib/locales";

interface AreaChartProps {
  series: TimeSeriesPoint[];
  catalog: CategoryEntry[];
  locale: Locale;
  budgetYears: number[];
  totalLabel: string;
}

const AreaChartImpl = dynamic(
  () => import("./area-chart-impl").then((m) => m.AreaChart),
  {
    ssr: false,
    loading: () => (
      <div className="h-[360px] w-full animate-pulse rounded-md bg-stone-100 dark:bg-stone-800" />
    ),
  },
);

export function AreaChart(props: AreaChartProps) {
  return <AreaChartImpl {...props} />;
}

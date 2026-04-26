"use client";

import dynamic from "next/dynamic";

import type { Locale } from "@/lib/locales";
import type { CategorySlice } from "@/lib/data";

interface DonutChartProps {
  slices: CategorySlice[];
  total: number;
  locale: Locale;
  totalLabel: string;
  shareLabel: string;
}

// Recharts' ResponsiveContainer reads dimensions from the DOM, so server
// pre-rendering produces width/height = -1 warnings. Mount client-only.
const DonutChartImpl = dynamic(
  () => import("./donut-chart-impl").then((m) => m.DonutChart),
  {
    ssr: false,
    loading: () => (
      <div className="aspect-square w-full max-w-[320px] animate-pulse rounded-full bg-stone-100 dark:bg-stone-800" />
    ),
  },
);

export function DonutChart(props: DonutChartProps) {
  return <DonutChartImpl {...props} />;
}

"use client";

import { useMemo } from "react";
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import type { TooltipContentProps } from "recharts/types/component/Tooltip";

import type { Locale } from "@/lib/locales";
import { formatAmount, formatPercent } from "@/lib/format";
import type { CategorySlice } from "@/lib/data";

interface DonutChartProps {
  slices: CategorySlice[];
  total: number;
  locale: Locale;
  totalLabel: string;
  shareLabel: string;
}

interface PiePayload {
  id: string;
  label: string;
  value: number;
  share: number;
  color: string;
}

export function DonutChart({
  slices,
  total,
  locale,
  totalLabel,
  shareLabel,
}: DonutChartProps) {
  const data: PiePayload[] = useMemo(
    () =>
      slices.map((s) => ({
        id: s.id,
        label: s.label,
        value: s.value,
        share: s.share,
        color: s.color,
      })),
    [slices],
  );

  return (
    <div className="relative aspect-square w-full max-w-[320px]">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="label"
            innerRadius="62%"
            outerRadius="100%"
            paddingAngle={1}
            stroke="none"
            isAnimationActive={false}
          >
            {data.map((entry) => (
              <Cell key={entry.id} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip
            content={(props) => (
              <DonutTooltip
                {...(props as TooltipContentProps<number, string>)}
                locale={locale}
                shareLabel={shareLabel}
              />
            )}
          />
        </PieChart>
      </ResponsiveContainer>

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-xs uppercase tracking-wider text-stone-500 dark:text-stone-400">
          {totalLabel}
        </span>
        <span className="mt-1 text-2xl font-semibold tabular-nums">
          {formatAmount(total, locale)}
        </span>
      </div>
    </div>
  );
}

function DonutTooltip({
  active,
  payload,
  locale,
  shareLabel,
}: TooltipContentProps<number, string> & { locale: Locale; shareLabel: string }) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload as PiePayload;
  return (
    <div className="rounded-md border border-stone-200 bg-white/95 px-3 py-2 text-sm shadow-md backdrop-blur dark:border-stone-700 dark:bg-stone-900/95">
      <div className="flex items-center gap-2 font-medium">
        <span
          className="h-2.5 w-2.5 rounded-full"
          style={{ background: item.color }}
        />
        {item.label}
      </div>
      <div className="mt-1 tabular-nums">{formatAmount(item.value, locale)}</div>
      <div className="text-xs text-stone-500 dark:text-stone-400">
        {shareLabel}: {formatPercent(item.share, locale)}
      </div>
    </div>
  );
}

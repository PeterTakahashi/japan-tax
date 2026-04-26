import type { Locale } from "@/lib/locales";
import type { CategorySlice } from "@/lib/data";
import { formatAmount, formatPercent } from "@/lib/format";

interface CategoryListProps {
  slices: CategorySlice[];
  locale: Locale;
  /** How many top items to render before collapsing the rest into a summary row. */
  limit?: number;
  andOthersLabel: (count: number) => string;
}

export function CategoryList({
  slices,
  locale,
  limit = 5,
  andOthersLabel,
}: CategoryListProps) {
  const visible = slices.slice(0, limit);
  const rest = slices.slice(limit);
  const restValue = rest.reduce((sum, s) => sum + s.value, 0);
  const restShare = rest.reduce((sum, s) => sum + s.share, 0);

  return (
    <ul className="flex flex-col gap-3">
      {visible.map((s) => (
        <li key={s.id} className="flex items-center gap-3">
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            aria-hidden
            style={{ background: s.color }}
          />
          <div className="flex flex-1 items-baseline justify-between gap-3">
            <span className="truncate text-sm font-medium">{s.label}</span>
            <span className="shrink-0 text-sm tabular-nums text-stone-500 dark:text-stone-400">
              {formatAmount(s.value, locale)}
              <span className="ml-2 text-stone-400 dark:text-stone-500">
                {formatPercent(s.share, locale)}
              </span>
            </span>
          </div>
        </li>
      ))}
      {rest.length > 0 && (
        <li className="flex items-center gap-3 border-t border-stone-100 pt-3 dark:border-stone-800">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-stone-300 dark:bg-stone-700" />
          <div className="flex flex-1 items-baseline justify-between gap-3">
            <span className="text-sm text-stone-500 dark:text-stone-400">
              {andOthersLabel(rest.length)}
            </span>
            <span className="shrink-0 text-sm tabular-nums text-stone-500 dark:text-stone-400">
              {formatAmount(restValue, locale)}
              <span className="ml-2 text-stone-400 dark:text-stone-500">
                {formatPercent(restShare, locale)}
              </span>
            </span>
          </div>
        </li>
      )}
    </ul>
  );
}

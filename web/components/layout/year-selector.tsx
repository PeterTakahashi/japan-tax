"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface YearOption {
  value: number;
  label: string;
  /** Optional small flag (e.g. "予算") rendered next to the label. */
  badge?: string;
}

interface YearSelectorProps {
  years: YearOption[];
  current: number;
  defaultYear: number;
  ariaLabel: string;
}

export function YearSelector({
  years,
  current,
  defaultYear,
  ariaLabel,
}: YearSelectorProps) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [isPending, startTransition] = useTransition();

  function handleChange(next: string) {
    const year = Number(next);
    if (Number.isNaN(year) || year === current) return;
    const sp = new URLSearchParams(params.toString());
    if (year === defaultYear) sp.delete("year");
    else sp.set("year", String(year));
    const qs = sp.toString();
    startTransition(() => router.push(qs ? `${pathname}?${qs}` : pathname));
  }

  return (
    <Select value={String(current)} onValueChange={handleChange}>
      <SelectTrigger
        aria-label={ariaLabel}
        className="min-w-[8rem]"
        data-pending={isPending ? "" : undefined}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {years.map((y) => (
          <SelectItem key={y.value} value={String(y.value)}>
            <span className="inline-flex items-center gap-2">
              {y.label}
              {y.badge && (
                <span className="rounded-sm bg-stone-100 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-stone-500 dark:bg-stone-800 dark:text-stone-400">
                  {y.badge}
                </span>
              )}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

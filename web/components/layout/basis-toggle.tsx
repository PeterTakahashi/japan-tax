"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

import { ToggleGroup, ToggleGroupItem, ToggleGroupShell } from "@/components/ui/toggle-group";
import type { Basis } from "@/lib/data";

interface BasisToggleProps {
  current: Basis;
  ariaLabel: string;
  nominalLabel: string;
  realLabel: string;
}

export function BasisToggle({
  current,
  ariaLabel,
  nominalLabel,
  realLabel,
}: BasisToggleProps) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [isPending, startTransition] = useTransition();

  function setBasis(next: string) {
    if (next !== "nominal" && next !== "real") return;
    if (next === current) return;
    const sp = new URLSearchParams(params.toString());
    if (next === "nominal") sp.delete("basis");
    else sp.set("basis", "real");
    const qs = sp.toString();
    startTransition(() => router.push(qs ? `${pathname}?${qs}` : pathname));
  }

  return (
    <ToggleGroupShell aria-label={ariaLabel} data-pending={isPending ? "" : undefined}>
      <ToggleGroup type="single" value={current} onValueChange={setBasis}>
        <ToggleGroupItem value="nominal">{nominalLabel}</ToggleGroupItem>
        <ToggleGroupItem value="real">{realLabel}</ToggleGroupItem>
      </ToggleGroup>
    </ToggleGroupShell>
  );
}

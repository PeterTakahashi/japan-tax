"use client";

import * as React from "react";
import * as ToggleGroupPrimitive from "@radix-ui/react-toggle-group";

import { cn } from "@/lib/utils";

export const ToggleGroup = ToggleGroupPrimitive.Root;

export const ToggleGroupItem = React.forwardRef<
  React.ElementRef<typeof ToggleGroupPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof ToggleGroupPrimitive.Item>
>(({ className, ...props }, ref) => (
  <ToggleGroupPrimitive.Item
    ref={ref}
    className={cn(
      "inline-flex items-center justify-center whitespace-nowrap rounded-sm px-3 py-1 text-sm font-medium transition-colors",
      "text-stone-500 hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-400",
      "data-[state=on]:bg-white data-[state=on]:text-stone-900 data-[state=on]:shadow-sm",
      "dark:text-stone-400 dark:hover:text-stone-100",
      "dark:data-[state=on]:bg-stone-800 dark:data-[state=on]:text-stone-100",
      className,
    )}
    {...props}
  />
));
ToggleGroupItem.displayName = "ToggleGroupItem";

/** Wrapper that mimics a TabsList container around the ToggleGroup. */
export function ToggleGroupShell({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "inline-flex items-center gap-1 rounded-md bg-stone-100 p-1 dark:bg-stone-900",
        className,
      )}
      {...props}
    />
  );
}

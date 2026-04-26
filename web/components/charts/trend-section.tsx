"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { CategoryEntry, TimeSeriesPoint } from "@/lib/data";
import type { Locale } from "@/lib/locales";

import { AreaChart } from "./area-chart";

interface TrendSectionProps {
  revenueSeries: TimeSeriesPoint[];
  expenditureSeries: TimeSeriesPoint[];
  revenueCatalog: CategoryEntry[];
  expenditureCatalog: CategoryEntry[];
  locale: Locale;
  budgetYears: number[];
  totalLabel: string;
  tabRevenue: string;
  tabExpenditure: string;
}

export function TrendSection({
  revenueSeries,
  expenditureSeries,
  revenueCatalog,
  expenditureCatalog,
  locale,
  budgetYears,
  totalLabel,
  tabRevenue,
  tabExpenditure,
}: TrendSectionProps) {
  return (
    <Tabs defaultValue="revenue" className="w-full">
      <TabsList>
        <TabsTrigger value="revenue">{tabRevenue}</TabsTrigger>
        <TabsTrigger value="expenditure">{tabExpenditure}</TabsTrigger>
      </TabsList>
      <TabsContent value="revenue" className="mt-4">
        <AreaChart
          series={revenueSeries}
          catalog={revenueCatalog}
          locale={locale}
          budgetYears={budgetYears}
          totalLabel={totalLabel}
        />
      </TabsContent>
      <TabsContent value="expenditure" className="mt-4">
        <AreaChart
          series={expenditureSeries}
          catalog={expenditureCatalog}
          locale={locale}
          budgetYears={budgetYears}
          totalLabel={totalLabel}
        />
      </TabsContent>
    </Tabs>
  );
}

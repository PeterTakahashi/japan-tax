import { notFound } from "next/navigation";

import { CategoryList } from "@/components/charts/category-list";
import { DonutChart } from "@/components/charts/donut-chart";
import { TrendSection } from "@/components/charts/trend-section";
import { BasisToggle } from "@/components/layout/basis-toggle";
import { YearSelector } from "@/components/layout/year-selector";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  applyDeflator,
  availableYears,
  buildSlices,
  buildTimeSeries,
  getCategories,
  getExpenditure,
  getMeta,
  getRevenue,
  isBasis,
  latestYear,
  pickYear,
  type Basis,
} from "@/lib/data";
import { isLocale } from "@/lib/locales";

import { format, getDictionary } from "./dictionaries";

export default async function HomePage(props: PageProps<"/[locale]">) {
  const { locale } = await props.params;
  if (!isLocale(locale)) notFound();

  const sp = await props.searchParams;
  const basis: Basis = isBasis(asString(sp.basis)) ? (asString(sp.basis) as Basis) : "nominal";

  const [dict, revenue, expenditure, categories, meta] = await Promise.all([
    getDictionary(locale),
    getRevenue(),
    getExpenditure(),
    getCategories(),
    getMeta(),
  ]);

  const defaultYear = latestYear(revenue).fiscal_year;
  const requestedYear = Number(asString(sp.year) ?? defaultYear);
  const fiscalYear = revenue.years.some((y) => y.fiscal_year === requestedYear)
    ? requestedYear
    : defaultYear;

  const multipliers = meta.deflator.multipliers;
  const baseYear = meta.deflator.base_year;

  // Donut: pick the selected year, then optionally apply deflator.
  const revenueYearRaw = pickYear(revenue, fiscalYear);
  const expenditureYearRaw = pickYear(expenditure, fiscalYear);
  const revenueYear =
    basis === "real" ? applyDeflator(revenueYearRaw, multipliers) : revenueYearRaw;
  const expenditureYear =
    basis === "real" ? applyDeflator(expenditureYearRaw, multipliers) : expenditureYearRaw;

  const revenueSlices = buildSlices(revenueYear, categories.revenue, locale);
  const expenditureSlices = buildSlices(
    expenditureYear,
    categories.expenditure,
    locale,
  );

  // Trend: full 21-year time series in the chosen basis.
  const revenueSeries = buildTimeSeries(revenue, basis, multipliers);
  const expenditureSeries = buildTimeSeries(expenditure, basis, multipliers);

  const yearOptions = availableYears(revenue).map((y) => {
    const dt = revenue.years.find((r) => r.fiscal_year === y)!.data_type;
    return {
      value: y,
      label: format(dict.top.fiscalYearLabel, { year: y }),
      badge: dt === "budget" ? dict.top.dataTypeBadge.budget : undefined,
    };
  });
  const dataTypeLabel =
    revenueYear.data_type === "budget"
      ? dict.top.dataType.budget
      : dict.top.dataType.settlement;

  const budgetYears = revenue.years
    .filter((y) => y.data_type === "budget")
    .map((y) => y.fiscal_year);
  const yearsRange = availableYears(revenue);
  const trendFrom = yearsRange[yearsRange.length - 1];
  const trendTo = yearsRange[0];

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-12 px-4 py-10 md:px-6 md:py-14">
      <section className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold leading-tight tracking-tight md:text-4xl lg:text-5xl">
          {dict.site.tagline}
        </h1>
        <p className="max-w-2xl text-sm text-stone-600 md:text-base dark:text-stone-400">
          {dict.site.subtitle}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <YearSelector
            years={yearOptions}
            current={fiscalYear}
            defaultYear={defaultYear}
            ariaLabel={dict.yearSelector.label}
          />
          <span className="rounded-full border border-stone-300 px-2.5 py-0.5 text-xs uppercase tracking-wider text-stone-500 dark:border-stone-700 dark:text-stone-400">
            {dataTypeLabel}
          </span>
          <span className="text-stone-300 dark:text-stone-700">·</span>
          <BasisToggle
            current={basis}
            ariaLabel={dict.basis.label}
            nominalLabel={dict.basis.nominal}
            realLabel={format(dict.basis.real, { base: baseYear })}
          />
        </div>
        {basis === "real" && (
          <p className="text-xs text-stone-500 dark:text-stone-500">
            {format(dict.basis.noteReal, { base: baseYear })}
          </p>
        )}
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{dict.top.revenueTitle}</CardTitle>
            <CardDescription>{dict.top.revenueSubtitle}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-8">
            <DonutChart
              slices={revenueSlices}
              total={revenueYear.total}
              locale={locale}
              totalLabel={dict.top.total}
              shareLabel={dict.tooltip.share}
            />
            <div className="w-full">
              <h3 className="mb-3 text-xs font-medium uppercase tracking-wider text-stone-500 dark:text-stone-400">
                {dict.top.topCategories}
              </h3>
              <CategoryList
                slices={revenueSlices}
                locale={locale}
                limit={5}
                andOthersLabel={(count) =>
                  format(dict.top.andOthers, { count })
                }
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{dict.top.expenditureTitle}</CardTitle>
            <CardDescription>{dict.top.expenditureSubtitle}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-8">
            <DonutChart
              slices={expenditureSlices}
              total={expenditureYear.total}
              locale={locale}
              totalLabel={dict.top.total}
              shareLabel={dict.tooltip.share}
            />
            <div className="w-full">
              <h3 className="mb-3 text-xs font-medium uppercase tracking-wider text-stone-500 dark:text-stone-400">
                {dict.top.topCategories}
              </h3>
              <CategoryList
                slices={expenditureSlices}
                locale={locale}
                limit={5}
                andOthersLabel={(count) =>
                  format(dict.top.andOthers, { count })
                }
              />
            </div>
          </CardContent>
        </Card>
      </section>

      <section>
        <Card>
          <CardHeader>
            <CardTitle>{dict.trend.title}</CardTitle>
            <CardDescription>
              {format(dict.trend.subtitle, { from: trendFrom, to: trendTo })}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <TrendSection
              revenueSeries={revenueSeries}
              expenditureSeries={expenditureSeries}
              revenueCatalog={categories.revenue}
              expenditureCatalog={categories.expenditure}
              locale={locale}
              budgetYears={budgetYears}
              totalLabel={dict.top.total}
              tabRevenue={dict.trend.tabRevenue}
              tabExpenditure={dict.trend.tabExpenditure}
            />
          </CardContent>
        </Card>
      </section>

      <section className="rounded-xl border border-stone-200 bg-white p-5 text-sm dark:border-stone-800 dark:bg-stone-950">
        <p className="text-stone-600 dark:text-stone-400">
          <span className="font-medium text-stone-700 dark:text-stone-300">
            {dict.footer.phaseNote}:
          </span>{" "}
          {meta.notes[locale]}
        </p>
        <details className="mt-3 text-stone-500 dark:text-stone-400">
          <summary className="cursor-pointer text-xs uppercase tracking-wider">
            {dict.footer.dataSources}
          </summary>
          <ul className="mt-2 space-y-1 text-xs">
            {meta.data_sources.map((src) => (
              <li key={src.url}>
                <a
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-stone-300 hover:text-stone-700 dark:decoration-stone-700 dark:hover:text-stone-200"
                >
                  {src.name}
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs">
            {dict.footer.lastUpdated}: {meta.last_updated}
          </p>
        </details>
      </section>
    </div>
  );
}

function asString(v: unknown): string | undefined {
  if (typeof v === "string") return v;
  if (Array.isArray(v) && v.length > 0 && typeof v[0] === "string") return v[0];
  return undefined;
}

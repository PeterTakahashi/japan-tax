import type { Locale } from "./locales";

const TRILLION_THRESHOLD_OKU = 10_000; // 1兆 = 10,000億
const BILLION_PER_OKU = 0.1; // 1億 = 0.1 billion

/**
 * Format a JPY amount expressed in 億円 (units of 100M JPY) for display.
 *
 * Above 1兆 (10,000億): renders in 兆 / trillion / 万亿 with 1 decimal.
 * Below 1兆: renders in 億 / billion / 亿 with grouping separators.
 */
export function formatAmount(amountInOku: number, locale: Locale): string {
  const useTrillion = amountInOku >= TRILLION_THRESHOLD_OKU;
  const trillions = amountInOku / TRILLION_THRESHOLD_OKU;
  const billions = amountInOku * BILLION_PER_OKU;

  switch (locale) {
    case "ja":
      return useTrillion
        ? `${trillions.toLocaleString("ja-JP", {
            minimumFractionDigits: 1,
            maximumFractionDigits: 1,
          })}兆円`
        : `${amountInOku.toLocaleString("ja-JP")}億円`;
    case "en":
      return useTrillion
        ? `¥${trillions.toLocaleString("en-US", {
            minimumFractionDigits: 1,
            maximumFractionDigits: 1,
          })} trillion`
        : `¥${billions.toLocaleString("en-US", {
            maximumFractionDigits: 1,
          })} billion`;
    case "zh":
      return useTrillion
        ? `${trillions.toLocaleString("zh-CN", {
            minimumFractionDigits: 1,
            maximumFractionDigits: 1,
          })}万亿日元`
        : `${amountInOku.toLocaleString("zh-CN")}亿日元`;
  }
}

export function formatPercent(value: number, locale: Locale, fractionDigits = 1): string {
  const localeTag =
    locale === "ja" ? "ja-JP" : locale === "zh" ? "zh-CN" : "en-US";
  return `${value.toLocaleString(localeTag, {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  })}%`;
}

export function shareOf(value: number, total: number): number {
  if (total === 0) return 0;
  return (value / total) * 100;
}

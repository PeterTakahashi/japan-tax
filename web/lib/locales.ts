export const SUPPORTED_LOCALES = ["ja", "en", "zh"] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "ja";

export function isLocale(value: string): value is Locale {
  return (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

export const LOCALE_DISPLAY_NAMES: Record<Locale, string> = {
  ja: "日本語",
  en: "English",
  zh: "中文",
};

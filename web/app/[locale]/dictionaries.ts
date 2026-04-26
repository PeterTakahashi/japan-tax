import "server-only";

import jaMessages from "@/messages/ja.json";
import enMessages from "@/messages/en.json";
import zhMessages from "@/messages/zh.json";
import type { Locale } from "@/lib/locales";

export type Dictionary = typeof jaMessages;

const dictionaries: Record<Locale, Dictionary> = {
  ja: jaMessages,
  en: enMessages,
  zh: zhMessages,
};

export const getDictionary = async (locale: Locale): Promise<Dictionary> =>
  dictionaries[locale];

/**
 * Lightweight ICU-style replacement for {key} placeholders.
 * Keeps next-intl out of the bundle for our minimal needs.
 */
export function format(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key) =>
    vars[key] !== undefined ? String(vars[key]) : `{${key}}`,
  );
}

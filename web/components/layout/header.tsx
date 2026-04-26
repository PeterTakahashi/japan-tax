import Link from "next/link";

import { LocaleSwitcher } from "./locale-switcher";
import type { Locale } from "@/lib/locales";

interface HeaderProps {
  locale: Locale;
  title: string;
}

export function Header({ locale, title }: HeaderProps) {
  return (
    <header className="border-b border-stone-200 bg-white/80 backdrop-blur dark:border-stone-800 dark:bg-stone-950/80">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 md:px-6">
        <Link
          href={`/${locale}`}
          className="text-base font-semibold tracking-tight hover:opacity-80"
        >
          {title}
        </Link>
        <LocaleSwitcher current={locale} />
      </div>
    </header>
  );
}

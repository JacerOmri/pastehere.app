import { defineRouting } from "next-intl/routing";
import { englishOnlySections } from "@/instance/nav";

// Supported locales. URL slugs are kept short (e.g. /pt, /zh); the precise
// BCP-47 region tags used for SEO hreflang (pt-BR, zh-CN) are mapped in lib/seo.
export const locales = ["en", "es", "pt", "fr", "de", "zh", "ja"] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "en";

export const routing = defineRouting({
  locales,
  defaultLocale,
  // English stays unprefixed ("/", "/r/…"). Other locales are prefixed
  // ("/es", "/es/r/…").
  localePrefix: "as-needed",
  // We emit precise hreflang alternates (pt-BR, zh-CN, x-default) as HTML <link>
  // tags via lib/seo. Disable next-intl's own Link-header alternates so search
  // engines don't get a second, less-precise set (hreflang="pt"/"zh").
  alternateLinks: false,
});

// Human-readable names for the language picker, shown in each language's own
// script (autonyms).
export const localeNames: Record<Locale, string> = {
  en: "English",
  es: "Español",
  pt: "Português",
  fr: "Français",
  de: "Deutsch",
  zh: "中文",
  ja: "日本語",
};

// Sections a deployment serves in English only (instance/nav.ts). They are
// served at the unprefixed URL alone: proxy.ts 308-redirects /es/<section>/x
// to /<section>/x, and the Link from i18n/navigation never adds a locale
// prefix to them, so the English text is not duplicated under every locale.

/** True for an unprefixed path whose first segment is an English-only section. */
export function isEnglishOnlyPath(pathname: string): boolean {
  const first = pathname.split("/")[1] ?? "";
  return englishOnlySections.includes(first);
}

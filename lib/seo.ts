import type { Metadata } from "next";
import { locales, defaultLocale, type Locale } from "@/i18n/routing";

// SITE_URL is read when the server starts, so one built image can serve any
// domain. Unset, as in local development, it falls back to the dev server.
export const SITE_URL = (
  process.env.SITE_URL || "http://localhost:3000"
).replace(/\/+$/, "");
export const SITE_NAME = "pastehere";
// English baseline copy. Localized variants live in messages/<locale>.json
// under the "meta" namespace; this constant is the en fallback / non-localized
// default.
export const SITE_DESCRIPTION =
  "A free, end-to-end encrypted shared clipboard for all your devices. Open a room, copy on one, paste on the next — text, files, anything. No sign-up.";
export const DEFAULT_OG_IMAGE = `${SITE_URL}/opengraph-image`;

// Short URL slug → precise BCP-47 hreflang tag. Brazilian Portuguese and
// Simplified Chinese keep clean URLs (/pt, /zh) but advertise their region to
// search engines.
const HREFLANG: Record<Locale, string> = {
  en: "en",
  es: "es",
  pt: "pt-BR",
  fr: "fr",
  de: "de",
  zh: "zh-CN",
  ja: "ja",
};

// Open Graph locale tags (underscore form).
const OG_LOCALE: Record<Locale, string> = {
  en: "en_US",
  es: "es_ES",
  pt: "pt_BR",
  fr: "fr_FR",
  de: "de_DE",
  zh: "zh_CN",
  ja: "ja_JP",
};

/** Path with the locale prefix applied ("as-needed": default locale stays bare). */
export function localePath(locale: Locale, path: string): string {
  const clean = path === "/" ? "" : path;
  return locale === defaultLocale ? path : `/${locale}${clean}`;
}

export function localeOgTag(locale: Locale): string {
  return OG_LOCALE[locale];
}

export function ogLocaleAlternates(active: Locale): string[] {
  return locales.filter((l) => l !== active).map((l) => OG_LOCALE[l]);
}

/**
 * hreflang alternates map for a given (unprefixed) path, including x-default.
 * Shape matches Next.js `alternates.languages`.
 */
export function languageAlternates(path: string): Record<string, string> {
  const map: Record<string, string> = {};
  for (const locale of locales) {
    map[HREFLANG[locale]] = `${SITE_URL}${localePath(locale, path)}`;
  }
  map["x-default"] = `${SITE_URL}${localePath(defaultLocale, path)}`;
  return map;
}

/**
 * Builds Metadata for a localized page. Pass the active `locale` and the
 * unprefixed `path` (e.g. "/about"); canonical/alternates/OG locale are derived.
 */
export function makeMetadata(overrides: {
  /** Active locale; defaults to the site default (for not-yet-localized pages). */
  locale?: Locale;
  title: string;
  description: string;
  path: string;
  type?: "website" | "article";
  /** Absolute URL of a route-specific OG image; falls back to the site card. */
  ogImage?: string;
  /**
   * Whether this page has localized variants. Defaults to true. Set false for
   * English-only pages (e.g. legal docs) so we don't advertise hreflang
   * alternates that point at untranslated content.
   */
  localized?: boolean;
}): Metadata {
  const {
    locale = defaultLocale,
    title,
    description,
    path,
    type = "website",
    ogImage,
    localized = true,
  } = overrides;
  const url = `${SITE_URL}${localePath(locale, path)}`;
  const image = ogImage ?? DEFAULT_OG_IMAGE;

  return {
    title,
    description,
    alternates: {
      canonical: localized ? url : `${SITE_URL}${path}`,
      ...(localized ? { languages: languageAlternates(path) } : {}),
    },
    openGraph: {
      title,
      description,
      url,
      siteName: SITE_NAME,
      type,
      images: [image],
      locale: OG_LOCALE[locale],
      alternateLocale: ogLocaleAlternates(locale),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}

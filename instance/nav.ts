// Navigation a deployment adds to the app's own screens. Empty by default.

export interface HelpLink {
  href: string;
  /** Key in the "nav" message namespace. */
  labelKey: string;
  className?: string;
}

/** Shown in the top bar, before the language picker. */
export const helpLinks: HelpLink[] = [];

/** Where the home screen's "learn more" link goes; null hides it. */
export const learnMoreHref: string | null = null;

/**
 * First path segments of sections this deployment serves in English only,
 * e.g. "privacy" for /privacy. Those pages live at the unprefixed URL alone:
 * /es/privacy redirects to /privacy, and links to them never get a locale
 * prefix. None by default.
 */
export const englishOnlySections: readonly string[] = [];

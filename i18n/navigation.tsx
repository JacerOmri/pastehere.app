import type { ComponentProps } from "react";
import NextLink from "next/link";
import { createNavigation } from "next-intl/navigation";
import { isEnglishOnlyPath, routing } from "./routing";

// Locale-aware drop-in replacements for next/navigation + next/link. Using
// these keeps the active locale prefix on internal links and programmatic
// navigation automatically.
const nav = createNavigation(routing);
export const { redirect, usePathname, useRouter, getPathname } = nav;

/**
 * The locale-aware Link, except for English-only sections (see
 * `englishOnlySections` in instance/nav.ts): those always link to the unprefixed URL, so a
 * translated page links straight to the one real address instead of through
 * the proxy's redirect. Plain next/link rather than `locale="en"`, which would
 * also switch the visitor's locale cookie to English.
 */
export function Link(props: ComponentProps<typeof nav.Link>) {
  const { href } = props;
  if (typeof href === "string" && href.startsWith("/") && isEnglishOnlyPath(href)) {
    const { locale: _locale, ...rest } = props;
    return <NextLink {...(rest as ComponentProps<typeof NextLink>)} />;
  }
  return <nav.Link {...props} />;
}

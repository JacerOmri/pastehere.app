import { getRequestConfig } from "next-intl/server";
import { hasLocale } from "next-intl";
import { instanceMessages } from "@/instance/messages";
import { routing } from "./routing";

type Messages = Record<string, unknown>;

const isPlainObject = (v: unknown): v is Messages =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** `extra` over `base`, namespace by namespace. */
function mergeMessages(base: Messages, extra: Messages): Messages {
  const out: Messages = { ...base };
  for (const [key, value] of Object.entries(extra)) {
    const existing = out[key];
    out[key] =
      isPlainObject(existing) && isPlainObject(value)
        ? mergeMessages(existing, value)
        : value;
  }
  return out;
}

// Loads the message catalog for the active request locale. Falls back to the
// default locale if the segment is missing or unknown. A deployment's own
// strings (instance/messages.ts) are merged over the app's.
export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested)
    ? requested
    : routing.defaultLocale;

  const base: Messages = (await import(`../messages/${locale}.json`)).default;
  return {
    locale,
    messages: mergeMessages(base, await instanceMessages(locale)),
  };
});

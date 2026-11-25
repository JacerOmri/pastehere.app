"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { isEnglishOnlyPath, locales, localeNames, type Locale } from "@/i18n/routing";

function GlobeIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="10" cy="10" r="7.5" />
      <path d="M2.5 10h15M10 2.5c2 2.2 3 4.8 3 7.5s-1 5.3-3 7.5c-2-2.2-3-4.8-3-7.5s1-5.3 3-7.5z" />
    </svg>
  );
}

export function LanguagePicker() {
  const t = useTranslations("nav");
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const ref = useRef<HTMLDivElement>(null);

  // Close on outside click / Escape.
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const choose = (next: Locale) => {
    setOpen(false);
    if (next === locale) return;
    // Preserve the current path; next-intl swaps the locale prefix and persists
    // the choice in the NEXT_LOCALE cookie.
    startTransition(() => {
      router.replace(pathname, { locale: next });
    });
  };

  // English-only pages have no other language to switch to - the proxy would
  // redirect straight back here, so the menu would look broken.
  if (isEnglishOnlyPath(pathname)) return null;

  return (
    <div ref={ref} style={{ position: "relative", flexShrink: 0 }}>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label={t("language")}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={isPending}
        style={{
          background: "var(--bg-elev)",
          border: "1px solid var(--line)",
          width: 30,
          height: 30,
          borderRadius: 15,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
          color: "var(--ink-mute)",
          padding: 0,
        }}
      >
        <GlobeIcon size={15} />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={t("language")}
          style={{
            position: "absolute",
            top: "calc(100% + 8px)",
            right: 0,
            margin: 0,
            padding: 6,
            listStyle: "none",
            minWidth: 150,
            background: "var(--bg-elev)",
            border: "1px solid var(--line)",
            borderRadius: 12,
            boxShadow: "var(--shadow-lg)",
            zIndex: 20,
          }}
        >
          {locales.map((l) => {
            const active = l === locale;
            return (
              <li key={l}>
                <button
                  role="option"
                  aria-selected={active}
                  onClick={() => choose(l)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    width: "100%",
                    gap: 12,
                    padding: "8px 10px",
                    border: 0,
                    borderRadius: 8,
                    background: active ? "var(--bg)" : "transparent",
                    color: active ? "var(--ink)" : "var(--ink-mute)",
                    fontSize: 13.5,
                    fontWeight: active ? 600 : 500,
                    fontFamily: "var(--font-sans)",
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  {localeNames[l]}
                  {active && (
                    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3.5 8.5l3 3 6-7" />
                    </svg>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

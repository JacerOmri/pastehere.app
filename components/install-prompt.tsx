"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

// The non-standard beforeinstallprompt event (Chromium only).
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

// Bumped to v2: the v1 iOS banner looked like a tappable button (it isn't — iOS
// has no install API), which confused users. Invalidating old dismissals lets
// the clearer v2 banner show once to anyone who dismissed v1.
const DISMISS_KEY = "ph-install-dismissed-v2";

// iOS share glyph (box with an upward arrow) — mirrors the Safari toolbar icon
// users must tap, so the instruction is unmistakable.
function ShareIosIcon() {
  return (
    <svg
      width={20}
      height={20}
      viewBox="0 0 24 24"
      fill="none"
      stroke="var(--accent)"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <path d="M12 3v12" />
      <path d="M8 7l4-4 4 4" />
      <path d="M5 12v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
    </svg>
  );
}

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    // iOS Safari exposes this non-standard flag when launched from the home screen.
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function InstallPrompt() {
  const t = useTranslations("install");
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  // iOS Safari has no beforeinstallprompt — we show manual A2HS instructions.
  const [iosHint, setIosHint] = useState(false);

  useEffect(() => {
    if (isStandalone()) return;
    if (localStorage.getItem(DISMISS_KEY) === "1") return;

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setDeferred(null);
      setIosHint(false);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);

    // iOS: WebKit on an iPhone/iPad, not already installed. A2HS lives behind
    // the Safari share sheet, so we can only nudge with instructions.
    const ua = window.navigator.userAgent;
    if (/iphone|ipad|ipod/i.test(ua) && !/crios|fxios|edgios/i.test(ua)) {
      setIosHint(true);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, "1");
    setDeferred(null);
    setIosHint(false);
  };

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    setDeferred(null);
    if (outcome === "accepted") dismiss();
  };

  const show = deferred !== null || iosHint;
  if (!show) return null;

  return (
    <div
      role="dialog"
      aria-label={t("title")}
      style={{
        position: "fixed",
        left: "50%",
        bottom: 20,
        transform: "translateX(-50%)",
        zIndex: 60,
        width: "calc(100% - 32px)",
        maxWidth: 420,
        display: "flex",
        alignItems: "center",
        gap: 14,
        padding: "14px 16px",
        borderRadius: 14,
        background: "var(--bg-elev)",
        border: "1px solid var(--line)",
        boxShadow: "0 8px 30px rgba(0,0,0,0.18)",
        backdropFilter: "blur(12px)",
        WebkitBackdropFilter: "blur(12px)",
        fontFamily: "var(--font-sans)",
      }}
    >
      <img
        src="/icon-192.png"
        alt=""
        width={36}
        height={36}
        style={{ borderRadius: 9, flexShrink: 0 }}
      />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ color: "var(--ink)", fontWeight: 600, fontSize: 14 }}>
          {t("title")}
        </div>
        <div style={{ color: "var(--ink-mute)", fontSize: 12.5, lineHeight: 1.35 }}>
          {iosHint ? t("iosBody") : t("body")}
        </div>
      </div>

      {deferred ? (
        <button
          onClick={install}
          style={{
            flexShrink: 0,
            background: "var(--accent)",
            color: "var(--accent-ink)",
            border: "none",
            borderRadius: 9,
            padding: "8px 14px",
            fontSize: 13,
            fontWeight: 600,
            cursor: "pointer",
            fontFamily: "var(--font-sans)",
          }}
        >
          {t("action")}
        </button>
      ) : iosHint ? (
        // No install API on iOS — show the Share glyph as a non-interactive
        // cue pointing at Safari's toolbar, not a button that does nothing.
        <div
          style={{
            flexShrink: 0,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: 36,
            height: 36,
            borderRadius: 9,
            background: "var(--bg-overlay)",
            border: "1px solid var(--line)",
          }}
        >
          <ShareIosIcon />
        </div>
      ) : null}

      <button
        onClick={dismiss}
        aria-label={t("dismiss")}
        style={{
          flexShrink: 0,
          background: "transparent",
          border: "none",
          color: "var(--ink-mute)",
          cursor: "pointer",
          fontSize: 18,
          lineHeight: 1,
          padding: 4,
        }}
      >
        ×
      </button>
    </div>
  );
}

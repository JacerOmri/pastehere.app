"use client";

import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { motion } from "framer-motion";

function Spinner({ color }: { color: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <circle cx="8" cy="8" r="6" stroke={color} strokeOpacity="0.3" strokeWidth="2"/>
      <path
        d="M14 8a6 6 0 0 0-6-6"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        style={{ transformOrigin: "8px 8px", animation: "ph-spin 0.8s linear infinite" }}
      />
    </svg>
  );
}

/**
 * Confirmation for moving this device into another room. V1 is one room per
 * device, so joining means leaving the current room — and losing access to it
 * here until re-paired. If this device is that room's only member, leaving
 * would strand its data, so the room is destroyed instead and `sole` switches
 * the copy + accent to danger.
 *
 * Deliberately a modal with no backdrop-dismiss: it's a decision that can
 * delete data. Escape counts as "stay". `children` sits between the warning and
 * the buttons (the room view puts its code entry there).
 */
export function SwitchRoomDialog({
  title,
  sole,
  busy,
  error,
  confirmDisabled = false,
  onConfirm,
  onCancel,
  children,
}: {
  title: string;
  sole: boolean;
  busy: boolean;
  error: string | null;
  confirmDisabled?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children?: ReactNode;
}) {
  const t = useTranslations("hero.switch");
  const tone = sole ? "var(--danger, #d63b3b)" : "var(--warn, #e8a13b)";
  const confirmBlocked = busy || confirmDisabled;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  // Portaled + scrollable backdrop, same reasons as PairModal: escape the
  // room view's stacking context, and keep tall content reachable on short
  // screens (auto margins center the card only when it fits).
  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.45)",
        backdropFilter: "blur(8px)",
        WebkitBackdropFilter: "blur(8px)",
        display: "flex",
        overflowY: "auto",
        zIndex: 60,
        padding: 20,
      }}
    >
      <motion.div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="switch-title"
        aria-describedby="switch-body"
        initial={{ scale: 0.96, opacity: 0, y: 6 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        style={{
          background: "var(--bg-elev)",
          color: "var(--ink)",
          border: "1px solid var(--line)",
          borderRadius: 18,
          padding: "28px 26px 24px",
          maxWidth: 380,
          width: "100%",
          margin: "auto",
          boxShadow: "var(--shadow-xl, 0 24px 64px rgba(0,0,0,0.25))",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
        }}
      >
        <div
          aria-hidden
          style={{
            width: 48,
            height: 48,
            borderRadius: "50%",
            background: `color-mix(in srgb, ${tone} 14%, transparent)`,
            color: tone,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 16,
          }}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
            <path d="M12 9v4M12 17h.01" />
          </svg>
        </div>
        <h2
          id="switch-title"
          style={{ margin: 0, fontSize: 17, fontWeight: 600, letterSpacing: "-0.01em" }}
        >
          {title}
        </h2>
        <p
          id="switch-body"
          style={{ margin: "8px 0 0", fontSize: 13.5, lineHeight: 1.55, color: "var(--ink-mute)" }}
        >
          {sole ? t("bodySole") : t("body")}
        </p>
        {children}
        {error && (
          <p style={{ margin: "12px 0 0", fontSize: 12.5, color: "var(--danger, #d63b3b)" }}>
            {error}
          </p>
        )}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 10,
            marginTop: 22,
            width: "100%",
          }}
        >
          <button
            type="button"
            onClick={onConfirm}
            disabled={confirmBlocked}
            style={{
              background: sole ? "var(--danger, #d63b3b)" : "var(--accent)",
              color: sole ? "#fff" : "var(--accent-ink)",
              border: 0,
              fontSize: 14,
              fontWeight: 600,
              padding: "12px 20px",
              borderRadius: 10,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              cursor: confirmBlocked ? "default" : "pointer",
              opacity: confirmDisabled && !busy ? 0.5 : 1,
              fontFamily: "var(--font-sans)",
            }}
          >
            {busy ? <Spinner color={sole ? "#fff" : "var(--accent-ink)"} /> : t("confirm")}
          </button>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            autoFocus={!children}
            style={{
              background: "transparent",
              color: "var(--ink)",
              border: "1px solid var(--line-strong)",
              fontSize: 14,
              fontWeight: 500,
              padding: "12px 20px",
              borderRadius: 10,
              cursor: busy ? "default" : "pointer",
              opacity: busy ? 0.5 : 1,
              fontFamily: "var(--font-sans)",
            }}
          >
            {t("cancel")}
          </button>
        </div>
      </motion.div>
    </motion.div>,
    document.body,
  );
}

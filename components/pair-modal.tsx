"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { AnimatePresence, motion } from "framer-motion";
import QRCode from "qrcode";
import { PAIR_TTL_SEC, runPairAsA, type PairAStatus } from "@/lib/pairing";
import {
  PAIRING_CODE_LENGTH,
  PAIRING_LOCATOR_LENGTH,
  pairingLink,
} from "@/lib/crypto/random";

const TTL_MS = PAIR_TTL_SEC * 1000;
const QR_SIZE = 168;

interface PairModalProps {
  roomId: string;
  onClose: () => void;
}

export function PairModal({ roomId, onClose }: PairModalProps) {
  const t = useTranslations("room.pair");
  const [status, setStatus] = useState<PairAStatus>({
    kind: "waiting",
    code: "-".repeat(PAIRING_CODE_LENGTH),
    expiresAt: Date.now() + TTL_MS,
  });
  const [progress, setProgress] = useState(1);
  const [shake, setShake] = useState(0);
  const [origin, setOrigin] = useState("");
  const controllerRef = useRef<ReturnType<typeof runPairAsA> | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    const ctrl = runPairAsA(roomId);
    controllerRef.current = ctrl;
    const unsub = ctrl.subscribe(setStatus);
    return () => {
      unsub();
      ctrl.cancel();
    };
  }, [roomId]);

  useEffect(() => {
    if (status.kind !== "waiting") return;
    const startAt = status.expiresAt - TTL_MS;
    const tick = () => {
      const now = Date.now();
      const span = status.expiresAt - startAt;
      const p = Math.max(0, Math.min(1, (status.expiresAt - now) / span));
      setProgress(p);
      if (p > 0) rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [status]);

  useEffect(() => {
    if (status.kind === "error") setShake((n) => n + 1);
  }, [status]);

  useEffect(() => {
    if (status.kind !== "done") return;
    const t = setTimeout(onClose, 1100);
    return () => clearTimeout(t);
  }, [status, onClose]);

  const dismiss = () => {
    if (status.kind === "waiting" || status.kind === "claimed") {
      controllerRef.current?.cancel();
    }
    onClose();
  };

  // Portaled to <body>: rendered inline, the room view's stacking context kept
  // the backdrop under the sticky top bar. The backdrop scrolls, and the card
  // centers via auto margins, so on short screens (320×568) the top of the
  // card is reachable instead of clipped.
  return createPortal(
    <AnimatePresence>
      <motion.div
        key="backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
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
        onClick={dismiss}
      >
        <motion.div
          key={`shake-${shake}`}
          onClick={(e) => e.stopPropagation()}
          initial={{ scale: 0.96, opacity: 0, y: 6 }}
          animate={
            shake > 0
              ? { scale: 1, opacity: 1, y: 0, x: [0, -6, 6, -4, 4, 0] }
              : { scale: 1, opacity: 1, y: 0 }
          }
          exit={{ scale: 0.96, opacity: 0, y: 6 }}
          transition={{
            duration: shake > 0 ? 0.35 : 0.24,
            ease: [0.16, 1, 0.3, 1],
          }}
          style={{
            background: "var(--bg-elev)",
            color: "var(--ink)",
            border: "1px solid var(--line)",
            borderRadius: 18,
            padding: "26px 28px 30px",
            maxWidth: 360,
            width: "100%",
            margin: "auto",
            boxShadow: "var(--shadow-xl, 0 24px 64px rgba(0,0,0,0.25))",
            position: "relative",
          }}
        >
          {/* Top-right circular progress indicator (waiting state only) */}
          {status.kind === "waiting" && (
            <div style={{ position: "absolute", top: 16, right: 16 }}>
              <ProgressIndicator progress={progress} />
            </div>
          )}

          {/* Centered title */}
          <h2
            style={{
              textAlign: "center",
              fontSize: 16,
              fontWeight: 600,
              letterSpacing: "-0.01em",
              margin: "2px 0 6px",
              color: "var(--ink)",
            }}
          >
            {t("title")}
          </h2>
          <p
            style={{
              textAlign: "center",
              margin: "0 0 22px",
              fontSize: 13,
              color: "var(--ink-mute)",
              lineHeight: 1.5,
            }}
          >
            {t("subtitle")}
          </p>

          <Body status={status} origin={origin} />

          <div style={{ marginTop: 24, textAlign: "center" }}>
            <button
              onClick={dismiss}
              style={{
                background: "transparent",
                border: "1px solid var(--line-strong)",
                color: "var(--ink)",
                borderRadius: 10,
                padding: "10px 20px",
                fontSize: 13.5,
                fontWeight: 500,
                cursor: "pointer",
                fontFamily: "var(--font-sans)",
                transition: "background .15s ease, border-color .15s ease",
                minWidth: 110,
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "var(--accent-soft)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "transparent";
              }}
            >
              {status.kind === "done" ? t("close") : t("cancel")}
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>,
    document.body,
  );
}

/* ── Top-right circular countdown ───────────────────────────────────────── */

function ProgressIndicator({ progress }: { progress: number }) {
  const SIZE = 22;
  const STROKE = 2;
  const R = (SIZE - STROKE) / 2;
  const C = 2 * Math.PI * R;
  const offset = C * (1 - progress);

  const ringColor =
    progress > 0.5
      ? "var(--ink-soft)"
      : progress > 0.2
        ? "var(--warn, #e8a13b)"
        : "var(--danger, #d63b3b)";

  return (
    <div
      style={{ width: SIZE, height: SIZE, position: "relative" }}
      aria-hidden
    >
      <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={R}
          stroke="var(--line)"
          strokeWidth={STROKE}
          fill="none"
        />
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={R}
          stroke={ringColor}
          strokeWidth={STROKE}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={offset}
          style={{
            transform: "rotate(-90deg)",
            transformOrigin: "center",
            transition: "stroke 0.35s ease",
          }}
        />
      </svg>
    </div>
  );
}

/* ── Body (state-dependent) ─────────────────────────────────────────────── */

function Body({ status, origin }: { status: PairAStatus; origin: string }) {
  const t = useTranslations("room.pair");
  return (
    <div style={{ position: "relative" }}>
      <AnimatePresence mode="wait">
        {status.kind === "waiting" && (
          <motion.div
            key="waiting"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
          >
            <QRBlock code={status.code} origin={origin} />
            <Divider label={t("manualDivider")} />
            <CodeBoxes code={status.code} />
          </motion.div>
        )}

        {(status.kind === "claimed" || status.kind === "finalizing") && (
          <motion.div
            key="working"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexDirection: "column",
              gap: 16,
              minHeight: 260,
            }}
          >
            <BreathingMark />
            <div style={{ fontSize: 13, color: "var(--ink-mute)" }}>
              {status.kind === "claimed" ? t("pairing") : t("sendingKey")}
            </div>
          </motion.div>
        )}

        {status.kind === "done" && (
          <motion.div
            key="done"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexDirection: "column",
              gap: 14,
              minHeight: 260,
            }}
          >
            <SuccessMark />
            <div style={{ fontSize: 14, color: "var(--ink)", fontWeight: 600 }}>
              {t("paired")}
            </div>
          </motion.div>
        )}

        {status.kind === "error" && (
          <motion.div
            key="error"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              minHeight: 260,
              padding: "0 12px",
              textAlign: "center",
              fontSize: 13,
              color: "var(--danger, #d63b3b)",
            }}
          >
            {status.message}
          </motion.div>
        )}

        {(status.kind === "expired" || status.kind === "cancelled") && (
          <motion.div
            key="dim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              minHeight: 260,
              fontSize: 13,
              color: "var(--ink-mute)",
            }}
          >
            {status.kind === "expired" ? t("expired") : t("cancelled")}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ── QR block (cross-fades on reroll, no scan overlay) ──────────────────── */

function QRBlock({ code, origin }: { code: string; origin: string }) {
  const url = origin ? pairingLink(origin, code) : code;
  return (
    <div
      style={{
        position: "relative",
        width: QR_SIZE,
        height: QR_SIZE,
        margin: "0 auto",
      }}
    >
      <CornerBrackets />
      <AnimatePresence mode="popLayout">
        <motion.div
          key={code}
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.94 }}
          transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
          style={{
            position: "absolute",
            inset: 16,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <QRSvg value={url} />
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function CornerBrackets() {
  const L = 16;
  const W = 1.5;
  const color = "var(--line-strong)";
  const base = {
    position: "absolute" as const,
    width: L,
    height: L,
  };
  return (
    <>
      <span
        style={{
          ...base,
          top: 0,
          left: 0,
          borderTop: `${W}px solid ${color}`,
          borderLeft: `${W}px solid ${color}`,
          borderTopLeftRadius: 4,
        }}
      />
      <span
        style={{
          ...base,
          top: 0,
          right: 0,
          borderTop: `${W}px solid ${color}`,
          borderRight: `${W}px solid ${color}`,
          borderTopRightRadius: 4,
        }}
      />
      <span
        style={{
          ...base,
          bottom: 0,
          left: 0,
          borderBottom: `${W}px solid ${color}`,
          borderLeft: `${W}px solid ${color}`,
          borderBottomLeftRadius: 4,
        }}
      />
      <span
        style={{
          ...base,
          bottom: 0,
          right: 0,
          borderBottom: `${W}px solid ${color}`,
          borderRight: `${W}px solid ${color}`,
          borderBottomRightRadius: 4,
        }}
      />
    </>
  );
}

function QRSvg({ value }: { value: string }) {
  const t = useTranslations("room.pair");
  const [svg, setSvg] = useState<string>("");
  useEffect(() => {
    let cancelled = false;
    QRCode.toString(value, {
      type: "svg",
      errorCorrectionLevel: "M",
      margin: 0,
      // Explicit px width/height on the <svg>. Without it the lib emits only a
      // viewBox, and mobile Safari collapses such an SVG to 0×0 inside a flex
      // container — leaving the QR blank on phones while desktop renders fine.
      width: QR_SIZE - 32,
      color: { dark: "#000000", light: "#00000000" },
    })
      .then((s) => {
        if (cancelled) return;
        // qrcode lib draws modules as horizontal lines with `stroke`, and
        // sometimes adds a background `fill`. Rewrite every black to
        // currentColor so the container's `color:` controls QR color.
        setSvg(
          s
            .replace(/<\?xml[^>]*\?>/, "")
            .replace(/#000000/gi, "currentColor")
            .replace(/="black"/gi, '="currentColor"'),
        );
      })
      .catch(() => {
        if (!cancelled) setSvg("");
      });
    return () => {
      cancelled = true;
    };
  }, [value]);

  return (
    <div
      aria-label={t("qrAria")}
      style={{
        width: "100%",
        height: "100%",
        color: "var(--accent)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

/* ── Divider with centered label ────────────────────────────────────────── */

function Divider({ label }: { label: string }) {
  return (
    <div
      style={{
        marginTop: 28,
        marginBottom: 18,
        display: "flex",
        alignItems: "center",
        gap: 10,
      }}
    >
      <span
        style={{
          flex: 1,
          height: 1,
          background: "var(--line)",
        }}
      />
      <span
        style={{
          fontSize: 11.5,
          color: "var(--ink-mute)",
          letterSpacing: "0.01em",
          whiteSpace: "nowrap",
        }}
      >
        {label}
      </span>
      <span
        style={{
          flex: 1,
          height: 1,
          background: "var(--line)",
        }}
      />
    </div>
  );
}

/* ── Digit boxes (stagger-fade per digit on reroll) ─────────────────────── */

function CodeBoxes({ code }: { code: string }) {
  const digits = useMemo(() => code.split(""), [code]);
  // Groups of 3 (locator | secret | secret). Boxes shrink to fit the card on
  // narrow phones; the row is a size container so digits scale with them.
  const group = PAIRING_LOCATOR_LENGTH;
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 4,
        width: "100%",
        maxWidth: 300,
        margin: "0 auto",
        containerType: "inline-size",
        userSelect: "all",
      }}
    >
      {digits.map((d, i) => (
        <Fragment key={`${i}-${d}`}>
          {i > 0 && i % group === 0 && (
            <span
              style={{
                width: 8,
                height: 1,
                background: "var(--line-strong)",
                margin: "0 2px",
                flexShrink: 0,
              }}
              aria-hidden
            />
          )}
          <DigitBox digit={d} delay={i * 0.03} />
        </Fragment>
      ))}
    </div>
  );
}

function DigitBox({ digit, delay }: { digit: string; delay: number }) {
  const empty = digit === "-" || digit === "";
  return (
    <motion.span
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay, ease: [0.16, 1, 0.3, 1] }}
      style={{
        flex: "1 1 0",
        minWidth: 0,
        maxWidth: 30,
        aspectRatio: "30 / 38",
        border: "1px solid var(--line)",
        borderRadius: 7,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "var(--font-mono)",
        fontSize: "min(16px, 5.4cqw)",
        fontWeight: 600,
        color: empty ? "var(--ink-faint)" : "var(--ink)",
        background: "var(--bg-elev)",
        fontVariantNumeric: "tabular-nums",
      }}
    >
      {empty ? "0" : digit}
    </motion.span>
  );
}

/* ── Marks ──────────────────────────────────────────────────────────────── */

function BreathingMark() {
  return (
    <motion.div
      animate={{ scale: [1, 1.08, 1], opacity: [0.7, 1, 0.7] }}
      transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
      style={{
        width: 48,
        height: 48,
        borderRadius: "50%",
        background: "var(--accent-soft)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <span
        style={{
          width: 14,
          height: 14,
          borderRadius: "50%",
          background: "var(--accent)",
        }}
      />
    </motion.div>
  );
}

function SuccessMark() {
  return (
    <div style={{ position: "relative", width: 60, height: 60 }}>
      <motion.div
        initial={{ scale: 0.4, opacity: 0 }}
        animate={{ scale: [0.4, 1.1, 1], opacity: 1 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: "50%",
          background: "var(--success, #2a9d4a)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <svg width="28" height="28" viewBox="0 0 26 26" fill="none">
          <motion.path
            d="M6 13.5 11 18.5 20 8.5"
            stroke="white"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.32, delay: 0.18, ease: "easeOut" }}
          />
        </svg>
      </motion.div>
      <motion.div
        initial={{ scale: 0.4, opacity: 0.45 }}
        animate={{ scale: 1.7, opacity: 0 }}
        transition={{ duration: 0.7, ease: "easeOut" }}
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: "50%",
          border: "2px solid var(--success, #2a9d4a)",
        }}
      />
    </div>
  );
}

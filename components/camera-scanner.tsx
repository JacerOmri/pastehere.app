"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { AnimatePresence, motion, type PanInfo } from "framer-motion";
import jsQR from "jsqr";
import { pairingCodeFromLink, splitPairingCode } from "@/lib/crypto/random";

interface CameraScannerProps {
  onCode: (code: string) => void;
  onClose: () => void;
}

type Phase =
  | { kind: "requesting" }
  | { kind: "streaming" }
  | { kind: "error"; reason: ErrorReason };

type ErrorReason = "insecure" | "denied" | "notfound" | "busy" | "unknown";

// Extract a pairing code from whatever the QR encodes: the pair modal's link
// (`${origin}/#pair=<9 digits>`) or a bare code.
function extractCode(data: string): string | null {
  const trimmed = data.trim();
  if (splitPairingCode(trimmed)) return trimmed;
  return pairingCodeFromLink(trimmed);
}

export function CameraScanner({ onCode, onClose }: CameraScannerProps) {
  const t = useTranslations("hero.scan");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const decodedRef = useRef(false);
  const [phase, setPhase] = useState<Phase>({ kind: "requesting" });

  useEffect(() => {
    let cancelled = false;

    const start = async () => {
      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        if (!cancelled) setPhase({ kind: "error", reason: "insecure" });
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        video.setAttribute("playsinline", "true");
        video.muted = true;
        await video.play();
        if (cancelled) return;
        setPhase({ kind: "streaming" });
        loop();
      } catch (e) {
        if (cancelled) return;
        const name = (e as DOMException | undefined)?.name ?? "";
        const reason: ErrorReason =
          name === "NotAllowedError" || name === "SecurityError"
            ? "denied"
            : name === "NotFoundError" || name === "OverconstrainedError"
              ? "notfound"
              : name === "NotReadableError"
                ? "busy"
                : "unknown";
        setPhase({ kind: "error", reason });
      }
    };

    const loop = () => {
      if (decodedRef.current) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas) {
        rafRef.current = requestAnimationFrame(loop);
        return;
      }
      const w = video.videoWidth;
      const h = video.videoHeight;
      if (w > 0 && h > 0 && video.readyState >= 2) {
        // Keep enough pixels for module detection from arm's length but skip
        // unnecessary work — 640px on the long edge is a solid middle ground.
        const scale = Math.min(1, 640 / Math.max(w, h));
        const cw = Math.round(w * scale);
        const ch = Math.round(h * scale);
        if (canvas.width !== cw) canvas.width = cw;
        if (canvas.height !== ch) canvas.height = ch;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(video, 0, 0, cw, ch);
          const img = ctx.getImageData(0, 0, cw, ch);
          // attemptBoth so the dark-mode "light QR on dark bg" also decodes.
          const res = jsQR(img.data, cw, ch, { inversionAttempts: "attemptBoth" });
          if (res?.data) {
            const code = extractCode(res.data);
            if (code) {
              decodedRef.current = true;
              onCode(code);
              return;
            }
          }
        }
      }
      rafRef.current = requestAnimationFrame(loop);
    };

    start();

    return () => {
      cancelled = true;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const errorMessage = (r: ErrorReason): string => {
    switch (r) {
      case "insecure":
        return t("errInsecure");
      case "denied":
        return t("errDenied");
      case "notfound":
        return t("errNoCamera");
      case "busy":
        return t("errBusy");
      default:
        return t("errUnknown");
    }
  };

  const handleDragEnd = (
    _: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo,
  ) => {
    if (info.offset.y > 110 || info.velocity.y > 600) onClose();
  };

  // Portaled so it layers above dialogs that are themselves portaled to
  // <body> (Join another room opens the scanner from inside one).
  return createPortal(
    <AnimatePresence>
      <motion.div
        key="backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={onClose}
        style={{
          position: "fixed",
          inset: 0,
          background: "rgba(0,0,0,0.55)",
          backdropFilter: "blur(8px)",
          WebkitBackdropFilter: "blur(8px)",
          zIndex: 70,
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "center",
        }}
      >
        <motion.div
          key="sheet"
          onClick={(e) => e.stopPropagation()}
          initial={{ y: "100%" }}
          animate={{ y: 0 }}
          exit={{ y: "100%" }}
          transition={{ type: "spring", damping: 32, stiffness: 360, mass: 0.9 }}
          drag="y"
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={{ top: 0, bottom: 0.4 }}
          dragMomentum={false}
          onDragEnd={handleDragEnd}
          style={{
            width: "100%",
            maxWidth: 460,
            background: "var(--bg-elev)",
            color: "var(--ink)",
            borderTopLeftRadius: 22,
            borderTopRightRadius: 22,
            paddingTop: 10,
            paddingBottom: "max(20px, env(safe-area-inset-bottom))",
            paddingLeft: 20,
            paddingRight: 20,
            boxShadow:
              "0 -12px 48px rgba(0,0,0,0.32), 0 -2px 12px rgba(0,0,0,0.15)",
            border: "1px solid var(--line)",
            borderBottom: 0,
            touchAction: "none",
          }}
        >
          {/* Drag handle */}
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              padding: "6px 0 14px",
              cursor: "grab",
            }}
          >
            <span
              style={{
                width: 38,
                height: 4,
                borderRadius: 999,
                background: "var(--line-strong)",
                opacity: 0.7,
              }}
            />
          </div>

          {/* Title row */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 4,
            }}
          >
            <h2
              style={{
                margin: 0,
                fontSize: 16,
                fontWeight: 600,
                letterSpacing: "-0.01em",
                color: "var(--ink)",
              }}
            >
              {t("sheetTitle")}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label={t("close")}
              style={{
                width: 32,
                height: 32,
                borderRadius: 999,
                border: "1px solid var(--line)",
                background: "transparent",
                color: "var(--ink-mute)",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <path
                  d="M3 3l8 8M11 3l-8 8"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>
          <p
            style={{
              margin: "0 0 16px",
              fontSize: 13,
              color: "var(--ink-mute)",
              lineHeight: 1.5,
            }}
          >
            {t("sheetSubtitle")}
          </p>

          {/* Viewport */}
          <div
            style={{
              position: "relative",
              width: "100%",
              aspectRatio: "1 / 1",
              borderRadius: 14,
              overflow: "hidden",
              background: "#000",
              border: "1px solid var(--line)",
            }}
          >
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                objectFit: "cover",
                opacity: phase.kind === "streaming" ? 1 : 0,
                transition: "opacity .25s ease",
              }}
            />
            <canvas ref={canvasRef} style={{ display: "none" }} />

            {phase.kind === "streaming" && <ScanFrame />}
            {phase.kind === "requesting" && <CenteredText label={t("requesting")} />}
            {phase.kind === "error" && (
              <CenteredText label={errorMessage(phase.reason)} />
            )}
          </div>

          {/* Action row */}
          <div
            style={{
              marginTop: 16,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <button
              type="button"
              onClick={onClose}
              style={{
                background: "transparent",
                border: "1px solid var(--line-strong)",
                color: "var(--ink)",
                borderRadius: 10,
                padding: "10px 22px",
                fontSize: 13.5,
                fontWeight: 500,
                cursor: "pointer",
                fontFamily: "var(--font-sans)",
                minWidth: 160,
              }}
            >
              {t("enterCodeInstead")}
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>,
    document.body,
  );
}

function CenteredText({ label }: { label: string }) {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        color: "rgba(255,255,255,0.92)",
        fontSize: 13.5,
        fontFamily: "var(--font-sans)",
        textAlign: "center",
        lineHeight: 1.5,
      }}
    >
      {label}
    </div>
  );
}

function ScanFrame() {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          position: "relative",
          width: "68%",
          aspectRatio: "1 / 1",
          maxWidth: 240,
        }}
      >
        <Corner pos="tl" />
        <Corner pos="tr" />
        <Corner pos="bl" />
        <Corner pos="br" />
        <motion.div
          aria-hidden
          initial={{ y: "0%", opacity: 0 }}
          animate={{ y: ["0%", "100%", "0%"], opacity: [0.0, 0.85, 0.0] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
          style={{
            position: "absolute",
            left: "8%",
            right: "8%",
            top: 0,
            height: 2,
            borderRadius: 2,
            background:
              "linear-gradient(90deg, transparent, var(--accent, #4a8cff), transparent)",
            boxShadow: "0 0 12px var(--accent, #4a8cff)",
          }}
        />
      </div>
    </div>
  );
}

function Corner({ pos }: { pos: "tl" | "tr" | "bl" | "br" }) {
  const L = 22;
  const W = 3;
  const color = "white";
  const base = { position: "absolute" as const, width: L, height: L };
  const styles: Record<typeof pos, React.CSSProperties> = {
    tl: {
      ...base,
      top: 0,
      left: 0,
      borderTop: `${W}px solid ${color}`,
      borderLeft: `${W}px solid ${color}`,
      borderTopLeftRadius: 10,
    },
    tr: {
      ...base,
      top: 0,
      right: 0,
      borderTop: `${W}px solid ${color}`,
      borderRight: `${W}px solid ${color}`,
      borderTopRightRadius: 10,
    },
    bl: {
      ...base,
      bottom: 0,
      left: 0,
      borderBottom: `${W}px solid ${color}`,
      borderLeft: `${W}px solid ${color}`,
      borderBottomLeftRadius: 10,
    },
    br: {
      ...base,
      bottom: 0,
      right: 0,
      borderBottom: `${W}px solid ${color}`,
      borderRight: `${W}px solid ${color}`,
      borderBottomRightRadius: 10,
    },
  };
  return <span style={styles[pos]} />;
}

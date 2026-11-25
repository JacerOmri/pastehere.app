"use client";

import { useCallback, useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { CodeInput } from "@/components/code-input";
import { CameraScanner } from "@/components/camera-scanner";
import { SwitchRoomDialog } from "@/components/switch-room-dialog";
import { switchRoom } from "@/lib/room-switch";
import { PAIRING_CODE_LENGTH } from "@/lib/crypto/random";
import { useCanScanQR } from "@/lib/use-can-scan";

/**
 * "Join another room" from inside a room. Same warning as the landing-page
 * switch prompt, plus code entry / in-app QR scan — the in-app scanner matters
 * on iOS, where the camera app opens links in a different storage context than
 * the installed PWA holding this room.
 *
 * Unlike the landing page, a completed code does NOT auto-join: joining leaves
 * (or, for the last device, destroys) the current room, so it waits for an
 * explicit confirm.
 */
export function JoinRoomDialog({
  roomId,
  lastDevice,
  onClose,
}: {
  roomId: string;
  lastDevice: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("hero");
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const canScan = useCanScanQR();

  const digits = code.replace(/\D/g, "");
  const codeReady = digits.length === PAIRING_CODE_LENGTH;

  const handleConfirm = useCallback(async () => {
    if (!codeReady || busy) return;
    setBusy(true);
    setError(null);
    try {
      const newRoomId = await switchRoom(roomId, digits, lastDevice);
      if (newRoomId === roomId) {
        onClose(); // code was for this same room — nothing changed
        return;
      }
      router.replace("/r/" + newRoomId);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("pairingFailed"));
      setBusy(false);
    }
  }, [codeReady, busy, roomId, digits, lastDevice, onClose, router, t]);

  const handleCancel = useCallback(() => {
    // Escape inside the scanner sheet shouldn't also close this dialog.
    if (busy || scannerOpen) return;
    onClose();
  }, [busy, scannerOpen, onClose]);

  return (
    <>
      <SwitchRoomDialog
        title={t("switch.joinTitle")}
        sole={lastDevice}
        busy={busy}
        error={error}
        confirmDisabled={!codeReady}
        onConfirm={handleConfirm}
        onCancel={handleCancel}
      >
        <div
          style={{
            marginTop: 20,
            paddingTop: 18,
            borderTop: "1px solid var(--line)",
            width: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 12,
          }}
        >
          <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.5, color: "var(--ink-mute)" }}>
            {canScan ? t("switch.joinHint") : t("switch.joinHintNoScan")}
          </p>
          <CodeInput
            length={PAIRING_CODE_LENGTH}
            groupSize={3}
            inputMode="numeric"
            value={code}
            onChange={(v) => {
              setCode(v);
              setError(null);
            }}
            onComplete={(v) => {
              setCode(v);
              setError(null);
            }}
            narrow
          />
          {canScan && (
            <button
              type="button"
              onClick={() => {
                setError(null);
                setScannerOpen(true);
              }}
              disabled={busy}
              style={{
                background: "transparent",
                color: "var(--ink)",
                border: "1px solid var(--line-strong)",
                borderRadius: 10,
                padding: "9px 16px",
                fontSize: 13,
                fontWeight: 500,
                cursor: busy ? "default" : "pointer",
                opacity: busy ? 0.5 : 1,
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                fontFamily: "var(--font-sans)",
              }}
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d="M3 5V3.8A.8.8 0 0 1 3.8 3H5" />
                <path d="M13 5V3.8A.8.8 0 0 0 12.2 3H11" />
                <path d="M3 11v1.2a.8.8 0 0 0 .8.8H5" />
                <path d="M13 11v1.2a.8.8 0 0 1-.8.8H11" />
                <path d="M2.5 8h11" />
              </svg>
              {t("scanQR")}
            </button>
          )}
        </div>
      </SwitchRoomDialog>

      {scannerOpen && (
        <CameraScanner
          onCode={(scanned) => {
            setScannerOpen(false);
            setCode(scanned);
            setError(null);
          }}
          onClose={() => setScannerOpen(false)}
        />
      )}
    </>
  );
}

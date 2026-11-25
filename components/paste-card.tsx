"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

interface PasteCardProps {
  onSend?: (text: string) => void;
  onFileDrop?: (files: FileList) => void;
}

const AUTO_SEND_KEY = "pastehere:auto-send-on-paste";

export function PasteCard({ onSend, onFileDrop }: PasteCardProps) {
  const t = useTranslations("room.paste");
  const [text, setText] = useState("");
  const [btnHover, setBtnHover] = useState(false);
  const [autoSend, setAutoSend] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Restore preference on mount; persist on change.
  useEffect(() => {
    try {
      setAutoSend(localStorage.getItem(AUTO_SEND_KEY) === "1");
    } catch {
      /* ignore */
    }
  }, []);

  const toggleAutoSend = useCallback(() => {
    setAutoSend((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(AUTO_SEND_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const canSend = text.trim().length > 0;

  const handleSend = useCallback(() => {
    if (!canSend) return;
    onSend?.(text.trim());
    setText("");
  }, [canSend, onSend, text]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend]
  );

  // When auto-send is on, intercept paste: send the pasted text immediately
  // as its own message without touching whatever's already in the textarea.
  const handlePaste = useCallback(
    (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
      const files = e.clipboardData.files;
      if (files && files.length > 0) {
        e.preventDefault();
        onFileDrop?.(files);
        return;
      }
      if (!autoSend) return;
      const pasted = e.clipboardData.getData("text");
      const trimmed = pasted.trim();
      if (!trimmed) return;
      e.preventDefault();
      onSend?.(trimmed);
    },
    [autoSend, onSend, onFileDrop]
  );

  const handleFileInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (files && files.length > 0) {
        onFileDrop?.(files);
      }
      e.target.value = "";
    },
    [onFileDrop]
  );

  // Note: file drag-and-drop is handled page-wide in RoomView (drop anywhere),
  // so this card no longer needs its own drag listeners. Clipboard paste of
  // files is still handled here via handlePaste.

  return (
    <div className="relative w-full rounded-radius-lg border border-line bg-bg-elev shadow-shadow-md">
      <div className="p-4">
        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          placeholder={
            autoSend ? t("placeholderAuto") : t("placeholderDefault")
          }
          className="w-full resize-none bg-transparent text-base text-ink placeholder:text-ink-faint focus:outline-none"
          style={{ maxHeight: 200 }}
          rows={3}
        />
      </div>

      {/* Visually hidden rather than display:none — iOS Safari and some Android
          webviews open the picker but never fire `change` on a display:none
          file input, so the selected photo silently vanished on mobile. */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileInputChange}
        aria-hidden="true"
        tabIndex={-1}
        style={{
          position: "absolute",
          width: 1,
          height: 1,
          padding: 0,
          margin: -1,
          overflow: "hidden",
          clip: "rect(0 0 0 0)",
          whiteSpace: "nowrap",
          border: 0,
        }}
      />

      <div className="flex items-center justify-between border-t border-line px-4 py-3">
        <div className="flex items-center gap-2">
          <AutoSendToggle checked={autoSend} onToggle={toggleAutoSend} />
          <AttachButton onClick={() => fileInputRef.current?.click()} />
        </div>

        <button
          type="button"
          onClick={handleSend}
          disabled={!canSend}
          onMouseEnter={() => setBtnHover(true)}
          onMouseLeave={() => setBtnHover(false)}
          aria-label={t("send")}
          style={{
            background: "var(--accent)",
            color: "var(--accent-ink)",
            border: 0,
            fontSize: 13.5,
            fontWeight: 600,
            padding: "9px 18px",
            borderRadius: 10,
            boxShadow:
              canSend && btnHover
                ? "var(--shadow-xl-hover)"
                : "var(--shadow-xl)",
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            cursor: canSend ? "pointer" : "not-allowed",
            opacity: canSend ? 1 : 0.4,
            transform:
              canSend && btnHover ? "translateY(-1px)" : "translateY(0)",
            transition: "transform .15s, box-shadow .15s, opacity .15s",
            fontFamily: "var(--font-sans)",
          }}
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <line x1="22" y1="2" x2="11" y2="13" />
            <polygon points="22 2 15 22 11 13 2 9 22 2" />
          </svg>
          <span>{t("send")}</span>
        </button>
      </div>
    </div>
  );
}

function AttachButton({ onClick }: { onClick: () => void }) {
  const t = useTranslations("room.paste");
  const [hover, setHover] = useState(false);
  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      aria-label={t("attach")}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: 32,
        height: 32,
        borderRadius: 8,
        background: "transparent",
        border: 0,
        padding: 0,
        cursor: "pointer",
        color: hover ? "var(--accent)" : "var(--ink-mute)",
        transition: "color .15s ease",
      }}
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48" />
      </svg>
    </button>
  );
}

function AutoSendToggle({
  checked,
  onToggle,
}: {
  checked: boolean;
  onToggle: () => void;
}) {
  const t = useTranslations("room.paste");
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 10,
        background: "transparent",
        border: 0,
        padding: "2px 4px",
        margin: "-2px -4px",
        cursor: "pointer",
        color: "var(--ink-mute)",
        fontSize: 12,
        fontFamily: "var(--font-sans)",
        borderRadius: 8,
        transition: "color .15s ease",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.color = "var(--ink)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.color = "var(--ink-mute)";
      }}
    >
      <span
        aria-hidden
        style={{
          position: "relative",
          width: 26,
          height: 15,
          borderRadius: 999,
          background: checked ? "var(--accent)" : "var(--ink-faint)",
          transition: "background-color .2s ease",
          flexShrink: 0,
        }}
      >
        <span
          style={{
            position: "absolute",
            top: 2,
            left: checked ? 13 : 2,
            width: 11,
            height: 11,
            borderRadius: "50%",
            background: checked ? "var(--accent-ink)" : "var(--bg-elev)",
            boxShadow: "0 1px 2px rgba(0,0,0,0.2)",
            transition: "left .2s cubic-bezier(0.4, 0, 0.2, 1)",
          }}
        />
      </span>
      <span style={{ whiteSpace: "nowrap" }}>{t("sendOnPaste")}</span>
    </button>
  );
}

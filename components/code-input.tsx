"use client";

import React, { useRef, useState, useCallback, useEffect, KeyboardEvent, ClipboardEvent } from "react";

interface CodeInputProps {
  length?: number;
  groupSize?: number;
  onComplete?: (code: string) => void;
  onChange?: (code: string) => void;
  inputMode?: "text" | "numeric";
  className?: string;
  narrow?: boolean;
  value?: string;
}

export function CodeInput({
  length = 6,
  groupSize,
  onComplete,
  onChange,
  inputMode = "text",
  className = "",
  narrow = false,
  value,
}: CodeInputProps) {
  const [internalValues, setInternalValues] = useState<string[]>(Array(length).fill(""));
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Sync external value prop into internal state
  useEffect(() => {
    if (value !== undefined) {
      const filtered = filterValueStatic(value, inputMode);
      const chars = filtered.slice(0, length).split("");
      const next = Array(length).fill("");
      chars.forEach((c, i) => { next[i] = c; });
      setInternalValues(next);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, length, inputMode]);

  const values = value !== undefined
    ? (() => {
        const filtered = filterValueStatic(value, inputMode);
        const chars = filtered.slice(0, length).split("");
        const arr = Array(length).fill("");
        chars.forEach((c, i) => { arr[i] = c; });
        return arr;
      })()
    : internalValues;

  const filterValue = useCallback(
    (val: string): string => {
      return filterValueStatic(val, inputMode);
    },
    [inputMode]
  );

  const focusInput = useCallback((index: number) => {
    if (index >= 0 && index < length) {
      inputRefs.current[index]?.focus();
    }
  }, [length]);

  const handleChange = useCallback(
    (index: number, rawValue: string) => {
      const filtered = filterValue(rawValue);
      const char = filtered.slice(0, 1);

      const next = [...values];
      next[index] = char;
      const code = next.join("");
      setInternalValues(next);
      if (onChange) onChange(code);
      if (code.length === length && !next.includes("") && onComplete) {
        onComplete(code);
      }

      if (char && index < length - 1) {
        focusInput(index + 1);
      }
    },
    [filterValue, length, onComplete, onChange, focusInput, values]
  );

  const handleKeyDown = useCallback(
    (index: number, e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Backspace") {
        e.preventDefault();
        const next = [...values];
        if (next[index]) {
          next[index] = "";
        } else if (index > 0) {
          next[index - 1] = "";
        }
        setInternalValues(next);
        if (onChange) onChange(next.join(""));
        focusInput(values[index] ? index : index > 0 ? index - 1 : index);
      } else if (e.key === "ArrowLeft" && index > 0) {
        e.preventDefault();
        focusInput(index - 1);
      } else if (e.key === "ArrowRight" && index < length - 1) {
        e.preventDefault();
        focusInput(index + 1);
      } else if (e.key === "Delete") {
        const next = [...values];
        next[index] = "";
        setInternalValues(next);
        if (onChange) onChange(next.join(""));
      }
    },
    [focusInput, length, values, onChange]
  );

  const handlePaste = useCallback(
    (e: ClipboardEvent<HTMLDivElement>) => {
      e.preventDefault();
      const pasted = e.clipboardData.getData("text");
      const filtered = filterValue(pasted);
      const chars = filtered.slice(0, length).split("");

      const next = [...values];
      chars.forEach((char, i) => {
        next[i] = char;
      });
      const code = next.join("");
      setInternalValues(next);
      if (onChange) onChange(code);
      if (code.length === length && !next.includes("") && onComplete) {
        onComplete(code);
      }

      const focusIndex = Math.min(chars.length, length - 1);
      focusInput(focusIndex);
    },
    [filterValue, length, onComplete, onChange, focusInput, values]
  );

  // Sizing based on narrow prop. These are *maximums*: cells shrink to fit
  // the container (9-digit codes don't fit at full size on phones), and the
  // wrapper is a size container so font sizes can follow the cell width (cqw).
  const cellW = narrow ? 38 : 44;
  const cellH = narrow ? 48 : 56;
  const cellFs = narrow ? 22 : 26;
  const gap = narrow ? 4 : 6;
  const dashFs = narrow ? 18 : 22;
  const dashes = groupSize ? Math.ceil(length / groupSize) - 1 : 0;
  const maxWidth =
    length * cellW + (length - 1 + dashes * 2) * gap + dashes * (dashFs + 4);

  return (
    <div
      className={className}
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap,
        width: "100%",
        maxWidth,
        containerType: "inline-size",
      }}
      onPaste={handlePaste}
    >
      {Array.from({ length }).map((_, index) => {
        const isFilled = values[index] !== "";
        return (
          <React.Fragment key={index}>
            {groupSize && index > 0 && index % groupSize === 0 && (
              <span
                style={{
                  color: "var(--ink-faint)",
                  fontWeight: 600,
                  fontSize: `min(${dashFs}px, 4cqw)`,
                  padding: "0 2px",
                  flexShrink: 0,
                  userSelect: "none",
                  fontFamily: "var(--font-mono)",
                }}
              >
                –
              </span>
            )}
            <input
              ref={(el) => {
                inputRefs.current[index] = el;
              }}
              type="text"
              inputMode={inputMode === "numeric" ? "numeric" : "text"}
              maxLength={1}
              value={values[index]}
              onChange={(e) => handleChange(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              aria-label={`Code digit ${index + 1} of ${length}`}
              style={{
                flex: "1 1 0",
                minWidth: 0,
                maxWidth: cellW,
                aspectRatio: `${cellW} / ${cellH}`,
                padding: 0,
                fontSize: `min(${cellFs}px, 6.2cqw)`,
                textAlign: "center",
                fontFamily: "var(--font-mono)",
                fontWeight: 600,
                background: "var(--bg-elev)",
                border: `1px solid ${isFilled ? "var(--line-strong)" : "var(--line)"}`,
                borderRadius: 10,
                color: "var(--ink)",
                caretColor: "var(--accent)",
                outline: "none",
                transition: "border-color .15s, box-shadow .15s",
              }}
              onFocus={(e) => {
                e.currentTarget.style.boxShadow = "0 0 0 2px color-mix(in srgb, var(--accent) 33%, transparent)";
                e.currentTarget.style.borderColor = "var(--accent)";
              }}
              onBlur={(e) => {
                e.currentTarget.style.boxShadow = "none";
                e.currentTarget.style.borderColor = values[index] !== "" ? "var(--line-strong)" : "var(--line)";
              }}
            />
          </React.Fragment>
        );
      })}
    </div>
  );
}

function filterValueStatic(val: string, inputMode: "text" | "numeric"): string {
  if (inputMode === "numeric") {
    return val.replace(/[^0-9]/g, "");
  }
  return val.replace(/[^A-Z0-9]/gi, "").toUpperCase();
}

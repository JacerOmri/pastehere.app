"use client";

interface DeviceIconProps {
  kind: "phone" | "computer";
  /** Shows a small green presence dot on the bottom-right of the icon. */
  active?: boolean;
  /** Outer bounding box size in px. */
  size?: number;
  /** Foreground color override. Defaults to currentColor flow. */
  color?: string;
  /** Background color the icon sits on — used to ring the active dot. */
  ringColor?: string;
}

export function DeviceIcon({
  kind,
  active = false,
  size = 22,
  color,
  ringColor = "var(--bg-elev)",
}: DeviceIconProps) {
  // Phone glyph keeps a 7:8 aspect, computer is wider.
  const phoneW = Math.round(size * 0.64);
  const phoneH = Math.round(size * 0.78);
  const compW = Math.round(size * 0.85);
  const compH = Math.round(size * 0.78);

  return (
    <span
      style={{
        width: size,
        height: size,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        color: color ?? "currentColor",
        flexShrink: 0,
        position: "relative",
      }}
      aria-hidden
    >
      {kind === "phone" ? (
        <svg
          width={phoneW}
          height={phoneH}
          viewBox="0 0 14 16"
          fill="none"
        >
          <rect
            x="1.5"
            y="1.5"
            width="11"
            height="13"
            rx="2"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <line
            x1="6"
            y1="12.5"
            x2="8"
            y2="12.5"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      ) : (
        <svg
          width={compW}
          height={compH}
          viewBox="0 0 18 16"
          fill="none"
        >
          <rect
            x="2.5"
            y="2"
            width="13"
            height="9"
            rx="1.4"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <path
            d="M1 13.5h16"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      )}
      {active && (
        <span
          style={{
            position: "absolute",
            bottom: Math.max(-1, Math.round(size * -0.04)),
            right: Math.max(-1, Math.round(size * -0.04)),
            width: Math.max(6, Math.round(size * 0.32)),
            height: Math.max(6, Math.round(size * 0.32)),
            borderRadius: "50%",
            background: "var(--success, #34c759)",
            border: `1.5px solid ${ringColor}`,
          }}
        />
      )}
    </span>
  );
}

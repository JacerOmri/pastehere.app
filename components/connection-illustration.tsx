"use client";

export function ConnectionIllustration() {
  return (
    <svg
      viewBox="0 0 280 140"
      width="100%"
      fill="none"
      style={{ overflow: "visible", display: "block" }}
      aria-hidden="true"
    >
      {/* Laptop */}
      <g
        stroke="var(--ink-mute)"
        strokeWidth="1.4"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <rect x="14" y="36" width="92" height="58" rx="4" />
        <path d="M6 96 L114 96 L110 104 L10 104 Z" />
        <line x1="48" y1="100" x2="72" y2="100" strokeOpacity="0.55" />
      </g>

      {/* Phone */}
      <g
        stroke="var(--ink-mute)"
        strokeWidth="1.4"
        strokeLinejoin="round"
      >
        <rect x="218" y="42" width="48" height="78" rx="6" />
        <line x1="234" y1="115" x2="250" y2="115" strokeOpacity="0.5" />
      </g>

      {/* Flowing dashed tether */}
      <line
        x1="116" y1="68" x2="216" y2="68"
        stroke="var(--ink-mute)"
        strokeOpacity="0.4"
        strokeWidth="1.2"
        strokeDasharray="2 6"
        style={{ animation: "ph-dash 1.6s linear infinite" }}
      />

      {/* Pulsing accent dot */}
      <circle cx="166" cy="68" r="3" fill="var(--accent)">
        <animate attributeName="r" values="2.5;4.5;2.5" dur="1.6s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="1;0.5;1" dur="1.6s" repeatCount="indefinite" />
      </circle>

      {/* Glow halo */}
      <circle cx="166" cy="68" r="9" fill="var(--accent)" opacity="0.18">
        <animate attributeName="r" values="6;14;6" dur="1.6s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.25;0;0.25" dur="1.6s" repeatCount="indefinite" />
      </circle>
    </svg>
  );
}

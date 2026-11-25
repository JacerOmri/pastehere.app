import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: {
          DEFAULT: "var(--bg)",
          elev: "var(--bg-elev)",
          subtle: "var(--bg-subtle)",
          overlay: "var(--bg-overlay)",
        },
        page: "var(--page)",
        canvas: {
          DEFAULT: "var(--canvas)",
          tint: "var(--canvas-tint)",
        },
        ink: {
          DEFAULT: "var(--ink)",
          soft: "var(--ink-soft)",
          mute: "var(--ink-mute)",
          faint: "var(--ink-faint)",
        },
        line: {
          DEFAULT: "var(--line)",
          strong: "var(--line-strong)",
        },
        accent: {
          DEFAULT: "var(--accent)",
          soft: "var(--accent-soft)",
        },
        success: "var(--success)",
        warn: "var(--warn)",
        danger: "var(--danger)",
      },
      borderRadius: {
        "radius-sm": "var(--radius-sm)",
        "radius-md": "var(--radius-md)",
        "radius-lg": "var(--radius-lg)",
        "radius-xl": "var(--radius-xl)",
      },
      boxShadow: {
        "shadow-sm": "var(--shadow-sm)",
        "shadow-md": "var(--shadow-md)",
        "shadow-lg": "var(--shadow-lg)",
        "shadow-xl": "var(--shadow-xl)",
      },
      transitionTimingFunction: {
        "ease-out": "var(--ease-out)",
        "ease-spring": "var(--ease-spring)",
        "ease-soft": "var(--ease-soft)",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      screens: {
        xs: "420px",
        sm: "480px",
        md: "640px",
        "nav-hide": "720px",
        lg: "880px",
      },
    },
  },
  plugins: [],
};

export default config;
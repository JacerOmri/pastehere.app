import type { Metadata } from "next";
import Link from "next/link";
import { SITE_URL } from "@/lib/seo";
import "./globals.css";

// Global 404. The root layout is a pass-through (the real <html>/<body> shell
// lives in app/[locale]/layout.tsx), so routes that fall outside the [locale]
// tree — including unmatched paths — must supply their own document shell here.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Page not found — pastehere",
};

export default function NotFound() {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "var(--bg, #fff)",
          color: "var(--ink, #0b1220)",
          fontFamily:
            "var(--font-sans, system-ui, -apple-system, sans-serif)",
          padding: "24px",
        }}
      >
        <div style={{ maxWidth: 420, textAlign: "center" }}>
          <h1 style={{ fontSize: 48, fontWeight: 600, margin: 0 }}>404</h1>
          <p
            style={{
              marginTop: 12,
              fontSize: 15,
              color: "var(--ink-mute, #5b6472)",
              lineHeight: 1.5,
            }}
          >
            This page could not be found.
          </p>
          <Link
            href="/"
            style={{
              display: "inline-block",
              marginTop: 20,
              fontSize: 14,
              color: "var(--ink, #0b1220)",
              textDecoration: "underline",
            }}
          >
            Go to pastehere
          </Link>
        </div>
      </body>
    </html>
  );
}

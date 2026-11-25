import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

/**
 * Static security headers. The Content-Security-Policy is set per-request in
 * proxy.ts instead (it needs a fresh nonce each response to authorize the
 * inline scripts under a strict, no-'unsafe-inline' script policy).
 * For a browser-E2E app the residual XSS risk is the main threat — a same-
 * origin script could use the non-extractable KEK as a decryption oracle — so
 * the strict script-src is the canonical defense; these headers harden the
 * rest (clickjacking, referrer leaks, MIME sniffing, transport).
 */
const securityHeaders = [
  // Stops `roomId` (and any other URL secret) from leaking via Referer when
  // users click outbound links — limits the damage if one leaks.
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains",
  },
  {
    key: "Permissions-Policy",
    value: [
      // (self), not (): the in-app QR scanner (components/camera-scanner.tsx)
      // needs getUserMedia. `()` blocked it outright in Chromium browsers.
      "camera=(self)",
      "microphone=()",
      "geolocation=()",
      "interest-cohort=()",
      "browsing-topics=()",
      "payment=()",
      "usb=()",
    ].join(", "),
  },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Dev-only: lets `next dev` serve HMR/dev assets through a cloudflared quick
  // tunnel (for testing pairing on a real phone). Without it Next 16 answers
  // cross-origin dev requests with "Unauthorized". No effect on production.
  // DEV_ALLOWED_ORIGINS adds your own hostnames (comma-separated), e.g. a named
  // tunnel: quick tunnels do not pass the live event streams through.
  allowedDevOrigins: [
    "*.trycloudflare.com",
    ...(process.env.DEV_ALLOWED_ORIGINS?.split(",").map((h) => h.trim()).filter(Boolean) ?? []),
  ],
  // Self-contained server bundle for the Docker image (see Dockerfile).
  output: "standalone",
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default withNextIntl(nextConfig);

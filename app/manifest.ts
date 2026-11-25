import type { MetadataRoute } from "next";
import { SITE_NAME } from "@/lib/seo";

// Served at /manifest.webmanifest. Next injects <link rel="manifest"> into every
// page automatically. There is no `share_target` yet: that needs a /share
// route. start_url "/" resolves to the active locale via the i18n proxy.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${SITE_NAME} — encrypted cross-device clipboard`,
    short_name: SITE_NAME,
    description:
      "End-to-end encrypted clipboard. Copy on one device, paste on another. No sign-up.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    categories: ["productivity", "utilities"],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icon-512-maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}

"use client";

import { useEffect } from "react";

// Registers the service worker (required for installability). The SW is
// cache-free (see public/sw.js), so it's safe to register in every environment;
// localhost counts as a secure context, so this also works under `next dev`.
export function PwaRegister() {
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }
    const register = () => {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch((e) => {
        console.warn("service worker registration failed", e);
      });
    };
    if (document.readyState === "complete") {
      register();
    } else {
      window.addEventListener("load", register, { once: true });
      return () => window.removeEventListener("load", register);
    }
  }, []);

  return null;
}

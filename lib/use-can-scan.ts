"use client";

import { useEffect, useState } from "react";
import { detectDeviceType } from "@/lib/device-type";

/**
 * Whether to offer the in-app QR scanner: phones and tablets only. Scanning a
 * screen with a laptop webcam is awkward, and the QR is shown *on* computers.
 *
 * A primary coarse pointer (touch) catches tablets that the UA check misses —
 * iPadOS reports a Mac UA, and Chrome on Android tablets reports mobile=false —
 * while touchscreen laptops keep a fine primary pointer and stay excluded.
 * Starts false so SSR and the first client render agree; resolves after mount.
 */
export function useCanScanQR(): boolean {
  const [canScan, setCanScan] = useState(false);
  useEffect(() => {
    // No getUserMedia check: it's absent on plain-http origins (LAN testing),
    // and CameraScanner already explains that case instead of hiding the button.
    const touchFirst = window.matchMedia("(pointer: coarse)").matches;
    setCanScan(touchFirst || detectDeviceType() === "phone");
  }, []);
  return canScan;
}

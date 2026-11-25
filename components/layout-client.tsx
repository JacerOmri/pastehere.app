"use client";

import { Topbar } from "@/components/topbar";
import { PwaRegister } from "@/components/pwa-register";
import { InstallPrompt } from "@/components/install-prompt";

export function LayoutClient() {
  return (
    <>
      <Topbar />
      <PwaRegister />
      <InstallPrompt />
    </>
  );
}

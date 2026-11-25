"use client";

import { createContext, useContext } from "react";

interface InstanceInfo {
  sourceUrl: string;
}

const InstanceContext = createContext<InstanceInfo>({ sourceUrl: "" });

/** Hands lib/instance.ts's server-side values to client components. */
export function InstanceProvider({
  value,
  children,
}: {
  value: InstanceInfo;
  children: React.ReactNode;
}) {
  return (
    <InstanceContext.Provider value={value}>{children}</InstanceContext.Provider>
  );
}

export function useSourceUrl(): string {
  return useContext(InstanceContext).sourceUrl;
}

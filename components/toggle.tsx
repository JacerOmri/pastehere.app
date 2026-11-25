"use client";

import { cn } from "@/lib/utils";

interface ToggleProps {
  checked: boolean;
  onChange: () => void;
  className?: string;
}

export function Toggle({ checked, onChange, className }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      className={cn(
        "relative h-[26px] w-[44px] shrink-0 rounded-full transition-colors duration-200 ease-spring",
        checked ? "bg-success" : "bg-ink-faint",
        className
      )}
    >
      <span
        className={cn(
          "absolute top-[2px] left-[2px] h-[22px] w-[22px] rounded-full bg-white shadow-md transition-transform duration-200 ease-spring",
          checked ? "translate-x-[20px]" : "translate-x-0"
        )}
      />
    </button>
  );
}

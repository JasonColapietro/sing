"use client";

import type { ReactNode } from "react";
import { useAppFreeWindow } from "@/components/use-app-free-window";

/**
 * One of two wordings, by whether the phone apps' free window is open on the
 * reader's own clock. `initialOpen` is the server's answer
 * (isAppFreeWindowOpen() in the page), used until hydration.
 */
export function DuringFreeWindow({
  initialOpen,
  children,
  after = null,
}: {
  initialOpen: boolean;
  children: ReactNode;
  /** What takes its place from January 1. */
  after?: ReactNode;
}) {
  return useAppFreeWindow(initialOpen) ? children : after;
}

/** What the free window gives and what stays free after it. Gone when it closes. */
export function FreeWindowNote({
  initialOpen,
  className = "",
}: {
  initialOpen: boolean;
  className?: string;
}) {
  return (
    <DuringFreeWindow initialOpen={initialOpen}>
      <p className={`text-sm leading-relaxed text-mut ${className}`}>
        <strong className="font-semibold text-ink">
          Every room in the app is free through December 31, 2026.
        </strong>{" "}
        No purchase, no trial, nothing to cancel. From January 1, the range test
        and results stay free; the rest needs Suede Voice Pro.
      </p>
    </DuringFreeWindow>
  );
}

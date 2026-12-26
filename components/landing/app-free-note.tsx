"use client";

import { useAppFreeWindow } from "@/components/use-app-free-window";

/**
 * The phone apps' free window, stated only while it is open on the singer's
 * own clock (lib/app-free-window.ts). Never in the server HTML: the homepage
 * is fully static, so a dated line there would outlive the date until the
 * next deploy. It names the phone app so nobody reads it as the web's Pro.
 */
export function AppFreeNote() {
  if (!useAppFreeWindow(false)) return null;
  return (
    <p className="mt-4 font-medium text-ink">
      Every room in the iPhone and Android app is free through December&nbsp;31,
      2026. From January&nbsp;1, the range test and results stay free; the rest
      needs Suede Voice Pro.
    </p>
  );
}

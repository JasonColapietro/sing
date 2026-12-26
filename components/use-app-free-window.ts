"use client";

import { useSyncExternalStore } from "react";
import { appFreeWindowEndMs, isAppFreeWindowOpen } from "@/lib/app-free-window";

// A suspended tab may miss midnight. Re-read the clock on return as well as at
// the cutoff; cap long waits at the browser's timer limit.
function watchAppFreeWindow(notify: () => void) {
  let timer: number | undefined;
  const schedule = () => {
    window.clearTimeout(timer);
    notify();
    const remaining = appFreeWindowEndMs() - Date.now();
    if (remaining > 0) {
      timer = window.setTimeout(schedule, Math.min(remaining, 2_147_483_647));
    }
  };
  schedule();
  window.addEventListener("pageshow", schedule);
  window.addEventListener("focus", schedule);
  return () => {
    window.clearTimeout(timer);
    window.removeEventListener("pageshow", schedule);
    window.removeEventListener("focus", schedule);
  };
}

const openNow = () => isAppFreeWindowOpen();

/**
 * Whether the phone apps' free window is open on this device's clock.
 * `initialOpen` is what the server rendered (`isAppFreeWindowOpen()` in the
 * page), used until hydration; after it the singer's own clock decides.
 */
export function useAppFreeWindow(initialOpen: boolean) {
  return useSyncExternalStore(watchAppFreeWindow, openNow, () => initialOpen);
}

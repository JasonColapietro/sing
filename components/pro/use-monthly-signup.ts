"use client";

import { useSyncExternalStore } from "react";
import { isPlanOnSale, MONTHLY_SIGNUP_START, MONTHLY_SIGNUP_END } from "@/lib/pro-shared";

function monthlyAvailable() {
  return isPlanOnSale("monthly");
}

// A suspended tab may miss the exact deadline. Re-read the clock on return
// as well as at the cutoff; cap long waits at the browser's timer limit.
function watchMonthlyAvailability(notify: () => void) {
  let timer: number | undefined;
  const schedule = () => {
    window.clearTimeout(timer);
    notify();
    const now = Date.now();
    const remaining = (now < MONTHLY_SIGNUP_START ? MONTHLY_SIGNUP_START : MONTHLY_SIGNUP_END) - now;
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

export function useMonthlySignupOpen(initialMonthlyOpen: boolean) {
  return useSyncExternalStore(watchMonthlyAvailability, monthlyAvailable, () => initialMonthlyOpen);
}

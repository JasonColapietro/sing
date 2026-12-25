/**
 * The phone apps' free window: every room in the iPhone and Android app is
 * free through December 31, 2026. It closes at midnight on the singer's own
 * clock, because both apps read the device's date, so this is a calendar day
 * and not an instant. Not the web's monthly signup deadline
 * (MONTHLY_SIGNUP_END in lib/pro-shared.ts): that one is Eastern time and a
 * different offer.
 */

/** The first local day on which the window is closed. */
export const APP_FREE_WINDOW_END = { year: 2027, month: 1, day: 1 } as const;

/** The closing moment in the time zone this code runs in, in ms. */
export function appFreeWindowEndMs(): number {
  const { year, month, day } = APP_FREE_WINDOW_END;
  return new Date(year, month - 1, day).getTime();
}

export function isAppFreeWindowOpen(now: number | Date = Date.now()): boolean {
  return Number(now) < appFreeWindowEndMs();
}

import { afterEach, describe, expect, it } from "vitest";
import { APP_FREE_WINDOW_END, appFreeWindowEndMs, isAppFreeWindowOpen } from "./app-free-window";

const zone = process.env.TZ;
afterEach(() => {
  if (zone === undefined) delete process.env.TZ;
  else process.env.TZ = zone;
});

describe("the phone apps' free window", () => {
  it("closes on January 1, 2027", () => {
    expect(APP_FREE_WINDOW_END).toEqual({ year: 2027, month: 1, day: 1 });
  });

  // Both apps read the device's date, so the page must turn over with them.
  it.each(["America/Los_Angeles", "America/New_York", "UTC", "Asia/Tokyo", "Pacific/Auckland"])(
    "is open to the last second of December 31 and closed at midnight in %s",
    (tz) => {
      process.env.TZ = tz;
      expect(isAppFreeWindowOpen(new Date(2026, 11, 31, 23, 59, 59))).toBe(true);
      expect(isAppFreeWindowOpen(new Date(2027, 0, 1, 0, 0, 0))).toBe(false);
      expect(isAppFreeWindowOpen(appFreeWindowEndMs() - 1)).toBe(true);
      expect(isAppFreeWindowOpen(appFreeWindowEndMs())).toBe(false);
    },
  );

  it("reads the local clock, not one fixed instant", () => {
    process.env.TZ = "America/New_York";
    const newYork = appFreeWindowEndMs();
    process.env.TZ = "Asia/Tokyo";
    expect(newYork - appFreeWindowEndMs()).toBe(14 * 3_600_000);
  });
});

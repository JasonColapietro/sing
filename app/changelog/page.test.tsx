import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import ChangelogPage from "./page";
import { MONTHLY_SIGNUP_END, MONTHLY_SIGNUP_START, PRICING, formatPrice } from "@/lib/pro-shared";
import { CURRENT_RELEASE } from "@/lib/release";

const html = renderToStaticMarkup(<ChangelogPage />);
const text = html.replace(/<[^>]+>/g, "").replace(/&#x27;|&apos;/g, "'");

describe("/changelog", () => {
  it("sends its priced ask to the buy card, behind the not-pro pre-paint marker", () => {
    const price = formatPrice(PRICING.lifetime.amount);
    const button = html.match(/<a[^>]*href="\/pro#buy"[^>]*>([^<]*)<\/a>/);
    expect(button?.[1]).toBe(`Go Pro: ${price} once`);
    // The only plain /pro links are release notes about the Pro page itself,
    // and none of them carries the price.
    const plain = [...html.matchAll(/<a[^>]*href="\/pro"[^>]*>([^<]*)<\/a>/g)].map((m) => m[1]);
    expect(plain).toEqual(["See what Pro adds"]);
    expect(plain.join(" ")).not.toContain(price);
    // The box sits inside NotPro, so a Pro owner never sees the price.
    const box = html.lastIndexOf("data-prepaint-plan=", html.indexOf('href="/pro#buy"'));
    expect(box).toBeGreaterThan(-1);
    expect(html.slice(box)).toMatch(/^data-prepaint-plan="not-pro"/);
  });

  it("describes no-range song scoring in the binding words", () => {
    expect(text).toContain(
      "Without a saved range, a song opens in the written key and is scored in either octave",
    );
  });

  it("leads with the release the hero chip and footer name", () => {
    // The newest "Suede Sing X.Y." line in the log is the current release.
    const lines = [...text.matchAll(/Suede Sing (\d+\.\d+)\./g)].map((m) => m[1]);
    expect(lines[0]).toBe(CURRENT_RELEASE);
    expect(text).toContain(`Suede Sing changelog: everything new in ${CURRENT_RELEASE}`);
  });

  it("logs the December monthly window with the dates and prices checkout uses", () => {
    const eastern = (ms: number) =>
      new Date(ms).toLocaleDateString("en-US", { timeZone: "America/New_York", month: "long", day: "numeric", year: "numeric" });
    // The window opens on the logged day and its last day is the one named.
    expect(eastern(MONTHLY_SIGNUP_START)).toBe("December 2, 2026");
    expect(eastern(MONTHLY_SIGNUP_END - 1)).toBe("December 31, 2026");
    const from = text.indexOf("December 2026");
    expect(from).toBeGreaterThan(-1);
    const december = text.slice(from, text.indexOf("November 2026", from));
    expect(december).toContain(
      `Monthly Pro is open for new signups again: ${formatPrice(PRICING.monthly.amount)} a month, for signups through December 31, 2026 (Eastern time).`,
    );
    expect(december).toContain(`Lifetime access is unchanged at ${formatPrice(PRICING.lifetime.amount)} once.`);
    // A log entry, not a release: the newest release line is still the current one.
    expect(december).not.toMatch(/Suede Sing \d+\.\d+\./);
  });
});

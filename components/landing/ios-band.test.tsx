/**
 * The app strip must keep current product boundaries: browser practice has a
 * shared daily allowance, register analysis belongs to the iPhone companion,
 * and the strip must not revive diagnostic claims. Assertions run against the
 * rendered prose a visitor actually sees.
 */
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as freeWindow from "@/components/use-app-free-window";
import { PLAY_STORE_URL } from "@/lib/app-store";
import { IosBand } from "./ios-band";

const html = renderToStaticMarkup(<IosBand />);

/** Rendered markup with tags stripped, so assertions read the prose a visitor reads. */
const prose = html
  .replace(/<[^>]+>/g, " ")
  .replace(/&#x27;|&apos;/g, "'")
  .replace(/&amp;/g, "&")
  .replace(/\s+/g, " ")
  .trim();

describe("the iOS strip", () => {
  it("attributes register analysis to the iPhone companion", () => {
    expect(prose).toMatch(/iPhone app adds register analysis/i);
  });

  it("leaves the platform disclaimer to /voice", () => {
    expect(prose).not.toMatch(/features and purchase options can differ/i);
    expect(html).toContain('href="/voice"');
  });

  it("keeps the browser studio's own capabilities to what it measures", () => {
    expect(prose).toMatch(/web studio gives you live pitch and range testing with no daily clock/i);
    // The free plan's daily minutes are stated once, in the hero.
    expect(prose).not.toContain("free minutes of guided practice a day");
  });

  it("shows one real screenshot of the phone app it names, not the web room", () => {
    expect(html).toContain("%2Fvoice%2Fios-famous-ranges.jpg");
    expect(html).not.toMatch(/room-range\.png|shot-0\d/);
    expect(html).toMatch(/<figure /);
    expect(html.match(/<img /g)).toHaveLength(1); // the app screenshot; both stores are buttons
  });

  it("names no second Pro: the app's paid tier is its own in-app subscription", () => {
    expect(prose).not.toMatch(/\bPro subscription\b|monthly or annual/i);
    expect(prose).toContain("Its paid features are the phone app's own in-app subscription, separate from Suede Pro.");
  });

  it("does not revive clinical, fixed-threshold or unsupported passaggio claims", () => {
    expect(prose).not.toMatch(/clinical|H1|cepstral|[+]6 dB|exit frequency|entry and exit|TonePrint/i);
  });
});

describe("the Android claim", () => {
  /**
   * Android is publicly listed on Google Play. Keep the homepage heading and
   * direct install link aligned with the platform named in the app schema.
   */
  const appStoreSource = readFileSync(
    new URL("../../lib/app-store.ts", import.meta.url),
    "utf8",
  );
  const hasPlayListing = /play\.google\.com/.test(appStoreSource);

  it("names Android only once a Play Store listing exists to back it", () => {
    if (hasPlayListing) {
      expect(prose).toMatch(/Android/i);
      return;
    }
    expect(prose).not.toMatch(/Android/i);
  });

  it("gives Android a heading and a direct install link", () => {
    expect(html).toMatch(/<h2[^>]*>Singing app for iPhone and Android:/);
    expect(html).toContain(`href="${PLAY_STORE_URL}"`);
  });

  it("gives both stores the same button", () => {
    const store = (host: string) => html.match(new RegExp(`<a\\b[^>]*href="[^"]*${host}[^"]*"[^>]*>`))?.[0];
    const classOf = (tag?: string) => tag?.match(/class="([^"]+)"/)?.[1];
    expect(classOf(store("apps\\.apple\\.com"))).toBeDefined();
    expect(classOf(store("apps\\.apple\\.com"))).toBe(classOf(store("play\\.google\\.com")));
  });

  // An auto grid column gives a lazy image no width until it loads, so the
  // band used to grow 185px and push a focused link off the screen.
  it("holds the screenshot's width before the image loads", () => {
    expect(html).toMatch(/<figure class="[^"]*\bsm:w-\[220px\]/);
  });

  it("still points somewhere real for the companion it does name", () => {
    expect(html).toMatch(/apps\.apple\.com/);
  });
});

describe("the phone apps' free window", () => {
  afterEach(() => vi.restoreAllMocks());

  it("stays out of the static server HTML, which would outlive the date", () => {
    const spy = vi.spyOn(freeWindow, "useAppFreeWindow");
    expect(renderToStaticMarkup(<IosBand />)).not.toMatch(/December 31|January 1|free through/);
    expect(spy).toHaveBeenCalledWith(false);
  });

  it("is stated in the browser only while the window is open", () => {
    const spy = vi.spyOn(freeWindow, "useAppFreeWindow");
    const shown = () => renderToStaticMarkup(<IosBand />).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    spy.mockReturnValue(true);
    expect(shown()).toContain(
      "Every room in the iPhone and Android app is free through December 31, 2026. From January 1, the range test and results stay free; the rest needs Suede Voice Pro.",
    );
    spy.mockReturnValue(false);
    expect(shown()).not.toMatch(/December 31|January 1|free through/);
  });
});

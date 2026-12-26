import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { APP_STORE_URL, PLAY_STORE_URL } from "@/lib/app-store";
import { buildLlmsTxt } from "@/lib/llms-txt";

vi.mock("server-only", () => ({}));

import VoicePage, { metadata, revalidate } from "./page";

const html = renderToStaticMarkup(<VoicePage />);

/** The page as served at a moment on this machine's clock. */
function htmlAt(...date: [number, number, number, number?, number?]): string {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(...date));
  return renderToStaticMarkup(<VoicePage />);
}

afterEach(() => vi.useRealTimers());

/** Every `twitter: { … }` object literal in a source file, braces matched. */
function twitterBlocks(src: string): string[] {
  const blocks: string[] = [];
  for (const m of src.matchAll(/twitter:\s*\{/g)) {
    let depth = 0;
    const start = m.index + m[0].length - 1;
    for (let i = start; i < src.length; i++) {
      if (src[i] === "{") depth++;
      else if (src[i] === "}" && --depth === 0) {
        blocks.push(src.slice(start, i + 1));
        break;
      }
    }
  }
  return blocks;
}

describe("/voice, the app download page", () => {
  it("puts both store buttons in the hero, ahead of the link away to the browser test", () => {
    const appStore = html.indexOf(`href="${APP_STORE_URL}"`);
    const play = html.indexOf(`href="${PLAY_STORE_URL}"`);
    const test = html.indexOf('href="/range?mode=range#start"');
    expect(appStore).toBeGreaterThan(-1);
    expect(play).toBeGreaterThan(-1);
    expect(appStore).toBeLessThan(test);
    expect(play).toBeLessThan(test);
    // The phone row is hidden where the desktop card already sits beside the hero.
    expect(html).toMatch(/<div class="[^"]*\blg:hidden\b[^"]*"><a[^>]*href="https:\/\/apps\.apple\.com/);
  });

  it("states the free plan as every other page does", () => {
    expect(html).toContain("warmups, ear training, breath and songs for 5 free minutes of guided practice a day");
    expect(html).toContain("recorder and tools with no daily clock");
    expect(html).not.toContain("take recorder");
    expect(html).not.toContain("adds its own practice tools, on-device recordings");
  });

  it("says the app is free through December 31 beside the store buttons, on phones and desktop", () => {
    const open = htmlAt(2026, 11, 31, 23, 59);
    const line = "Every room in the app is free through December 31, 2026.";
    // Once under the phone buttons, once in the desktop store card.
    expect(open.split(line)).toHaveLength(3);
    expect(open).toMatch(/<p class="[^"]*lg:hidden[^"]*"><strong[^>]*>Every room in the app is free/);
    expect(open).toMatch(/<p class="[^"]*hidden lg:block[^"]*"><strong[^>]*>Every room in the app is free/);
    expect(open).toContain("No purchase, no trial, nothing to cancel. From January 1, the range test and results stay free; the rest needs Suede Voice Pro.");
    expect(open.indexOf(line)).toBeGreaterThan(open.indexOf(`href="${PLAY_STORE_URL}"`));
    // Nothing beside it reads as a payment needed today.
    expect(open).not.toContain("Suede Voice Pro adds the daily plan");
    expect(open).toContain("All of it is free through December 31, 2026.");
    expect(open).toContain("From January 1, an optional monthly or annual Suede Voice Pro subscription");
  });

  it("drops the free window at local midnight and leaves the free and Pro split", () => {
    const closed = htmlAt(2027, 0, 1, 0, 1);
    expect(closed).not.toMatch(/Every room in the app is free|through December 31|From January 1/);
    expect(closed).toContain("Optional monthly or annual Suede Voice Pro subscription unlocks guided practice.");
    expect(closed).toContain("Suede Voice Pro adds the daily plan and practice studio.");
    expect(closed).toContain("Free on iPhone");
    // The served HTML is rebuilt, so readers without scripts lose it too.
    expect(revalidate).toBe(3600);
  });

  it("keeps the dated line out of anything cached elsewhere", () => {
    const jsonLd = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1];
    for (const text of [JSON.stringify(metadata), jsonLd, buildLlmsTxt()]) {
      expect(text).not.toMatch(/Every room in the app is free|free through December 31/i);
    }
  });

  it("leaves twitter:image to the versioned file-convention card, with its alt and size", () => {
    // An explicit twitter.images switches off Next's copy of the og image, and
    // shipped a bare, unversioned URL with no twitter:image:alt.
    expect(metadata.twitter).toBeDefined();
    expect(metadata.twitter).not.toHaveProperty("images");
  });

  it("is not undone on another route: no app metadata hand-writes twitter.images", () => {
    // Next copies the file-convention og image into twitter:image only when
    // twitter.images is absent, so one hand-written array anywhere brings back
    // the bare, unversioned card with no alt text.
    const sources: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) walk(path);
        else if (/^(page|layout)\.tsx?$/.test(entry.name)) sources.push(path);
      }
    };
    walk(join(process.cwd(), "app"));
    expect(sources.length).toBeGreaterThan(10);
    let scanned = 0;
    for (const file of sources) {
      for (const block of twitterBlocks(readFileSync(file, "utf8"))) {
        scanned++;
        expect(block, file).not.toMatch(/\bimages\s*:/);
      }
    }
    // /, /voice, /range, /extension, /changelog and the voice-type table.
    expect(scanned).toBeGreaterThanOrEqual(6);
    // The scan sees through template-literal braces, as in the line it replaced.
    const old = "twitter: {\n  card: \"summary_large_image\",\n  images: [`${PAGE_URL}/opengraph-image`],\n},";
    expect(twitterBlocks(old).join("")).toMatch(/\bimages\s*:/);
  });
});

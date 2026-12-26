import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { HeroSplit } from "./hero-split";

describe("the Suede Sing homepage download links", () => {
  const storeLinks = [
    ["Download for iPhone", "https://apps.apple.com/us/app/suede-voice-singing-coach/id6767763231", "Test your range in Suede Voice"],
    ["Get it on Google Play", "https://play.google.com/store/apps/details?id=ai.suedeai.suedevoice", "Free vocal range test on Android"],
    ["Add to Chrome", "https://chromewebstore.google.com/detail/suede-sing-vocal-coach-pi/dbimnmcokgmibdenmonoafhmdbjhpicd", "See your pitch as you sing along"],
  ] as const;

  it.each(storeLinks)("links %s directly to its official listing and explains why to install", (label, url, benefit) => {
    const html = renderToStaticMarkup(<HeroSplit />);
    const anchors = [...html.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)].map(([anchor]) => anchor);
    const download = anchors.find((anchor) => anchor.includes(`>${label}<`));
    expect(download?.match(/\bhref="([^"]+)"/)?.[1]).toBe(url);
    const descriptionId = download?.match(/\baria-describedby="([^"]+)"/)?.[1];
    expect(descriptionId).toBeDefined();
    const descriptions = [...(download?.matchAll(/<span\b[^>]*id="([^"]+)"[^>]*>([^<]*)<\/span>/g) ?? [])];
    expect(descriptions.find(([, id]) => id === descriptionId)?.[2]).toBe(benefit);
  });

  it("offers browser practice before the store links", () => {
    const html = renderToStaticMarkup(<HeroSplit />);
    const downloads = html.indexOf('aria-label="App downloads"');
    expect(downloads).toBeGreaterThan(0);
    for (const label of ["Start singing", "Find my vocal range"]) {
      const action = html.indexOf(`>${label}</a>`);
      expect(action).toBeGreaterThan(0);
      expect(action).toBeLessThan(downloads);
    }
  });

  it("hides the Chrome link on phones, where the extension cannot be installed, and only that one", () => {
    const html = renderToStaticMarkup(<HeroSplit />);
    const nav = html.slice(html.indexOf('aria-label="App downloads"'), html.indexOf("</nav>"));
    const hidden = [...nav.matchAll(/<a\b[^>]*>/g)].map(([tag]) => tag).filter((tag) => tag.includes("max-sm:hidden"));
    expect(hidden).toHaveLength(1);
    expect(hidden[0]).toContain("chromewebstore.google.com");
  });
});

describe("the hero's example", () => {
  const html = renderToStaticMarkup(<HeroSplit />);

  it("reads out one sung note against its target, labelled as an example, right after the actions", () => {
    const trace = html.indexOf('role="img"');
    expect(html).toMatch(/aria-label="Example[^"]*twelve cents sharp[^"]*Sample data, not your voice\."/);
    for (const words of [">C4<", "cents</span>", "In tune", "Example</span>"]) expect(html).toContain(words);
    expect(trace).toBeGreaterThan(html.indexOf(">Find my vocal range</a>"));
    expect(trace).toBeLessThan(html.indexOf('aria-label="App downloads"'));
  });

  it("draws at phone size, so its 12px labels are not scaled down to nothing", () => {
    expect(html).toContain('viewBox="0 0 360 ');
    const sizes = [...html.matchAll(/font-size="([\d.]+)"/g)].map((m) => Number(m[1]));
    expect(sizes.length).toBeGreaterThan(0);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(12);
  });

  it("puts no photograph behind the text and preloads none", () => {
    expect(html).not.toMatch(/rel="preload"|bg-gradient|linear-gradient/);
    const images = html.match(/<img\b[^>]*>/g) ?? [];
    expect(images).toHaveLength(1);
    expect(images[0]).toContain('width="48"');
    expect(images[0]).toContain('loading="lazy"');
  });
});

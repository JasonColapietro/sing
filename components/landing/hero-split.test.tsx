import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { HeroSplit } from "./hero-split";

describe("the Suede Sing homepage download links", () => {
  const storeLinks = [
    ["Download for iPhone", "https://apps.apple.com/us/app/suede-voice-singing-coach/id6767763231", "Test your range in Suede Voice"],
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
});

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { HeroSplit } from "./hero-split";

describe("the Suede Sing homepage download links", () => {
  const storeLinks = [
    ["Download for iPhone", "https://apps.apple.com/us/app/suede-voice-singing-coach/id6767763231"],
    ["Add to Chrome", "https://chromewebstore.google.com/detail/suede-sing-vocal-coach-pi/dbimnmcokgmibdenmonoafhmdbjhpicd"],
  ] as const;

  it.each(storeLinks)("links %s directly to its official listing", (label, url) => {
    const html = renderToStaticMarkup(<HeroSplit />);
    const anchors = [...html.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)].map(([anchor]) => anchor);
    const download = anchors.find((anchor) => anchor.endsWith(`>${label}</a>`));
    expect(download?.match(/\bhref="([^"]+)"/)?.[1]).toBe(url);
  });
});

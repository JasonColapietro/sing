import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ChromaticStrip } from "./chromatic-strip";

describe("the chromatic strip's endpoint labels", () => {
  // "C2" and "C7" sit on the outermost keys, which are narrower than the
  // labels: the first and last letters were cut at the edge of the drawing.
  it.each([
    [36, 96],
    [36, 60],
    [38, 95],
    [37, 108],
    [24, 108],
  ])("fits both labels of %i–%i inside the drawing", (low, high) => {
    const html = renderToStaticMarkup(<ChromaticStrip low={low} high={high} />);
    const [, left, width] = html.match(/viewBox="(\S+) 0 (\S+) /)!.map(Number);
    const labels = [...html.matchAll(/<text x="([^"]+)"[^>]*font-size="([^"]+)"[^>]*>([^<]+)</g)];
    expect(labels.length).toBeGreaterThanOrEqual(2);
    for (const [, x, size, text] of labels) {
      const half = (text.length * Number(size) * 0.6) / 2;
      expect(Number(x) - half, text).toBeGreaterThanOrEqual(left);
      expect(Number(x) + half, text).toBeLessThanOrEqual(left + width);
    }
  });
});

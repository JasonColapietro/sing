import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EMPTY_DOSE } from "@/lib/audio/vocal-dose";
import AnalyzeClient from "./analyze-client";
import { TONE_SAMPLE, sampleToneLevel } from "./tone";
import { VOCAL_LOAD_SAMPLE, VocalLoad, vocalLoadShowsSample } from "./vocal-load";

const html = () => renderToStaticMarkup(<AnalyzeClient />).replace(/<!-- -->/g, "");

describe("the analyzer before the mic is on", () => {
  it("captions its sample spectrogram visibly, not only in the aria-label", () => {
    expect(html()).toMatch(/<p[^>]*>Sample · not your voice<\/p>/);
  });

  it("shows the Tone card's example values, labelled, instead of 0.0%", () => {
    const page = html();
    expect(page).toContain(`Sample · Ring band <span class="text-violet-ink">${TONE_SAMPLE.ring}</span>`);
    expect(page).not.toContain(">0.0%<");
    expect(page).toContain(`${TONE_SAMPLE.note} · sample`);
  });

  it("shows the Vocal load card's example values, labelled", () => {
    const page = html();
    expect(page).toContain('data-sample="vocal-load"');
    expect(page).toContain("Voiced today · example");
    expect(page).toContain("Last 7 days · example");
  });

  it("folds its header on a phone only while the mic is on", () => {
    expect(html()).not.toContain("data-live-room");
    const src = readFileSync(new URL("./analyze-client.tsx", import.meta.url), "utf8");
    expect(src).toMatch(/<PageShell\s+live=\{listening\}/);
  });

  it("offers Sing again, not Start again, after a run", () => {
    const src = readFileSync(new URL("./analyze-client.tsx", import.meta.url), "utf8");
    expect(src).toContain("enableLabel={everListened ? ROUTINE_LABELS.singAgain");
    expect(src).not.toContain('"Start again"');
  });

  it("clears the XP note's timer on unmount (R7)", () => {
    const src = readFileSync(new URL("./analyze-client.tsx", import.meta.url), "utf8");
    expect(src).toContain("useEffect(() => () => window.clearTimeout(noteTimer.current), []);");
  });
});

describe("the samples themselves", () => {
  it("are real once the mic has run or the week has a voice on record", () => {
    expect(vocalLoadShowsSample(EMPTY_DOSE, false)).toBe(true);
    expect(vocalLoadShowsSample(EMPTY_DOSE, true)).toBe(false);
    const live = renderToStaticMarkup(
      <VocalLoad state={EMPTY_DOSE} running={false} secRef={{ current: null }} cyclesRef={{ current: null }} />,
    );
    expect(live).not.toContain("example");
    expect(VOCAL_LOAD_SAMPLE.week).toHaveLength(7);
  });

  it("draw the sung A3's harmonics, strongest at the fundamental", () => {
    expect(sampleToneLevel(220)).toBeGreaterThan(sampleToneLevel(440));
    expect(sampleToneLevel(220)).toBeGreaterThan(sampleToneLevel(300));
  });
});

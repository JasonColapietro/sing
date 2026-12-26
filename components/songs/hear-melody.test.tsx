import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  now: 0,
  tones: [] as Array<{ midi: number; at: number; dur: number; out?: unknown; time: number }>,
  groups: [] as Array<{ node: object; cancel: ReturnType<typeof vi.fn> }>,
  log: vi.fn(),
  pro: false,
}));
vi.mock("@/lib/audio/context", () => ({ audioNow: () => h.now, getAudioContext: () => ({ sampleRate: 48000 }) }));
vi.mock("@/lib/audio/latency", () => ({ liveLags: () => ({ outputLag: 0.2 }) }));
vi.mock("@/lib/audio/synth", () => ({
  createToneGroup() {
    const group = { node: {}, cancel: vi.fn() };
    h.groups.push(group);
    return group;
  },
  playTone(midi: number, opts: { at: number; dur: number; out?: unknown }) {
    h.tones.push({ midi, ...opts, time: h.now + opts.at });
  },
}));
vi.mock("@/lib/progress", async (original) => ({
  ...(await original<typeof import("@/lib/progress")>()),
  logSession: h.log,
}));

vi.mock("./data", async (original) => ({
  ...(await original<typeof import("./data")>()),
  isProSong: () => h.pro,
}));
vi.mock("server-only", () => ({}));

import SongPage from "@/app/songs/[slug]/page";
import { SONGS } from "./data";
import { HearMelody, playMelody } from "./hear-melody";
import type { SongNote } from "./types";

// 60 bpm: a beat is a second. A pickup, a held note, a rest, then the last.
const notes: SongNote[] = [
  { midi: 60, startBeat: 3, durBeats: 1, lyric: "a" },
  { midi: 64, startBeat: 4, durBeats: 2, lyric: "b" },
  { midi: 67, startBeat: 7, durBeats: 1, lyric: "c" },
];

/** Moves the audio clock and the scheduler's timer on together. */
function advance(to: number) {
  while (h.now < to - 1e-9) {
    h.now = Math.min(to, h.now + 0.09);
    vi.advanceTimersByTime(90);
  }
}

beforeEach(() => {
  vi.useFakeTimers();
  h.now = 0;
  h.tones = [];
  h.groups = [];
  h.log.mockClear();
});
afterEach(() => vi.useRealTimers());

describe("hearing a song page's melody", () => {
  it("plays every note at the song's tempo, from its first note, then ends once", () => {
    const heard: number[] = [];
    const onEnd = vi.fn();
    playMelody(notes, 60, { onNote: (i) => heard.push(i), onEnd });
    advance(6);
    expect(h.tones.map((t) => t.midi)).toEqual([60, 64, 67]);
    const [a, b, c] = h.tones.map((t) => t.time);
    expect(b - a).toBeCloseTo(1);
    expect(c - a).toBeCloseTo(4);
    expect(h.tones[1].dur).toBeCloseTo(2 * 0.92);
    // The rest between the second and third notes lights nothing.
    expect(heard).toEqual([0, 1, -1, 2, -1]);
    expect(onEnd).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("falls silent on stop: the scheduled tones too, and nothing after", () => {
    const onNote = vi.fn();
    const onEnd = vi.fn();
    const stop = playMelody(notes, 60, { onNote, onEnd });
    advance(0.5);
    stop();
    expect(h.groups[0].cancel).toHaveBeenCalledOnce();
    expect(h.tones.every((t) => t.out === h.groups[0].node)).toBe(true);
    const played = h.tones.length;
    const calls = onNote.mock.calls.length;
    advance(9);
    expect(h.tones).toHaveLength(played);
    expect(onNote).toHaveBeenCalledTimes(calls);
    expect(onEnd).not.toHaveBeenCalled();
  });

  it("logs no session, so it earns nothing and spends no free minutes", () => {
    playMelody(notes, 60, { onNote: () => {}, onEnd: () => {} });
    advance(9);
    expect(h.log).not.toHaveBeenCalled();
    const src = readFileSync(new URL("./hear-melody.tsx", import.meta.url), "utf8");
    expect(src).not.toMatch(/from "@\/lib\/(progress|free-cap)"/);
  });

  it("is a quiet button under the drawing, which stays in the server's HTML", () => {
    const html = renderToStaticMarkup(
      <HearMelody notes={notes} bpm={60} caption="The melody as written">
        <svg data-drawing="" />
      </HearMelody>,
    );
    expect(html.indexOf("data-drawing")).toBeGreaterThan(-1);
    expect(html.indexOf("Hear the melody")).toBeGreaterThan(html.indexOf("The melody as written"));
    expect(html).not.toMatch(/<button[^>]*bg-(violet|rec)/);
  });

  it("is offered on free songs only", async () => {
    const page = async () =>
      renderToStaticMarkup(await SongPage({ params: Promise.resolve({ slug: SONGS[0].slug }) }));
    expect(await page()).toContain("Hear the melody");
    h.pro = true;
    const paid = await page();
    h.pro = false;
    expect(paid).not.toContain("Hear the melody");
    expect(paid).toContain("The melody as written");
  });
});

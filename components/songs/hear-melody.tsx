"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui";
import { audioNow, getAudioContext } from "@/lib/audio/context";
import { liveLags } from "@/lib/audio/latency";
import { createToneGroup, playTone } from "@/lib/audio/synth";
import { IconPlay, IconStop } from "@/components/icons";
import { secPerBeat } from "./lib";
import type { SongNote } from "./types";

/** The gain and note length the song room's guide melody plays at. */
const GAIN = 0.2;
const NOTE_FILL = 0.92;
/** Notes are committed this far ahead, so a stop leaves little to silence. */
const HORIZON_SEC = 0.35;
const TICK_MS = 90;

/**
 * Plays a melody once through and returns its stop. Sound only: it logs no
 * session, earns no XP and spends none of the day's free minutes, which all
 * come from logSession in a practice run.
 *
 * `onNote` is called with the index of the note being heard, -1 between notes;
 * `onEnd` once, when the melody plays out. Neither is called after a stop.
 */
export function playMelody(
  notes: readonly SongNote[],
  bpm: number,
  { onNote, onEnd }: { onNote: (index: number) => void; onEnd: () => void },
): () => void {
  const spb = secPerBeat(bpm, 1);
  const first = Math.min(...notes.map((n) => n.startBeat));
  const lastBeat = Math.max(...notes.map((n) => n.startBeat + n.durBeats));
  const group = createToneGroup();
  // No pitch is read here, so the analyser size behind the other lags is moot.
  const { outputLag } = liveLags(getAudioContext().sampleRate, 0);
  const t0 = audioNow() + 0.1;
  const startOf = (n: SongNote) => t0 + (n.startBeat - first) * spb;
  const order = notes.map((_, i) => i).sort((a, b) => notes[a].startBeat - notes[b].startBeat);
  let next = 0;
  let shown = -1;
  let done = false;

  const stop = () => {
    if (done) return;
    done = true;
    clearInterval(timer);
    group.cancel();
  };

  const tick = () => {
    const now = audioNow();
    while (next < order.length && startOf(notes[order[next]]) <= now + HORIZON_SEC) {
      const n = notes[order[next++]];
      playTone(n.midi, {
        at: Math.max(0, startOf(n) - now),
        dur: n.durBeats * spb * NOTE_FILL,
        gain: GAIN,
        out: group.node,
      });
    }
    // The speaker runs behind the audio clock (well behind, on Bluetooth).
    const heardBeat = first + (now - outputLag - t0) / spb;
    const at = notes.findIndex((n) => heardBeat >= n.startBeat && heardBeat < n.startBeat + n.durBeats);
    if (at !== shown) {
      shown = at;
      onNote(at);
    }
    if (heardBeat >= lastBeat) {
      stop();
      onEnd();
    }
  };
  const timer = setInterval(tick, TICK_MS);
  tick();
  return stop;
}

/**
 * The melody's drawing with its caption row, and in it the button that plays
 * the melody. The drawing is the server's (`children`): each note in it carries
 * data-note, and the one being heard is marked data-playing here.
 */
export function HearMelody({
  notes,
  bpm,
  caption,
  children,
}: {
  notes: readonly SongNote[];
  bpm: number;
  caption: string;
  children: ReactNode;
}) {
  const [playing, setPlaying] = useState(false);
  const stopRef = useRef<(() => void) | null>(null);
  const drawingRef = useRef<HTMLDivElement>(null);

  const mark = useCallback((index: number) => {
    const drawing = drawingRef.current;
    drawing?.querySelector("[data-playing]")?.removeAttribute("data-playing");
    drawing?.querySelector(`[data-note="${index}"]`)?.setAttribute("data-playing", "");
  }, []);

  const stop = useCallback(() => {
    stopRef.current?.();
    stopRef.current = null;
    mark(-1);
    setPlaying(false);
  }, [mark]);

  useEffect(() => {
    if (!playing) return;
    const onVisibility = () => {
      if (document.visibilityState === "hidden") stop();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [playing, stop]);

  useEffect(() => () => stopRef.current?.(), []);

  return (
    <>
      <div ref={drawingRef} className="p-4 [&_[data-playing]]:fill-violet-ink [&_[data-playing]]:stroke-violet-ink">
        {children}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line px-4 py-2">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-dim">{caption}</p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            if (playing) {
              stop();
              return;
            }
            setPlaying(true);
            stopRef.current = playMelody(notes, bpm, { onNote: mark, onEnd: stop });
          }}
        >
          {playing ? <IconStop /> : <IconPlay />}
          {/* Both labels hold the width, so the button does not resize. */}
          <span className="inline-grid text-left">
            <span className={`col-start-1 row-start-1 ${playing ? "invisible" : ""}`}>Hear the melody</span>
            <span className={`col-start-1 row-start-1 ${playing ? "" : "invisible"}`}>Stop</span>
          </span>
        </Button>
      </div>
    </>
  );
}

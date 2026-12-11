"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Stat } from "@/components/ui";
import {
  type DoseState,
  fmtCycles,
  recentDays,
  today,
} from "@/lib/audio/vocal-dose";

const noopSubscribe = () => () => {};

/** "0s", "4m 20s", "1h 12m". */
function fmtTime(sec: number): string {
  const s = Math.round(sec);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${String(s % 60).padStart(2, "0")}s`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
}

const WEEKDAY = ["S", "M", "T", "W", "T", "F", "S"];

/**
 * What the card shows before the mic has ever run and with nothing on record:
 * labelled example values, so the two figures and the week read as something
 * before the first note. About four minutes around A3.
 */
export const VOCAL_LOAD_SAMPLE = {
  phonationSec: 220,
  cycles: 220 * 220,
  week: [0.35, 0.6, 0, 0.8, 0.45, 0.7, 1],
} as const;

/** Whether the card shows the sample: the mic has not run this visit and the week is empty. */
export function vocalLoadShowsSample(state: DoseState, everListened: boolean): boolean {
  return !everListened && recentDays(state, 7).every((d) => d.cycles === 0);
}

/**
 * Today's dose, plus the week behind it.
 *
 * The live figures are written straight into the DOM by the analysis loop —
 * `liveRef` is handed the two spans — because at 60 fps a setState per frame
 * would re-render this subtree sixty times a second to change two numbers.
 * State here only carries the history, which changes when a session ends.
 */
export function VocalLoad({
  state,
  running,
  secRef,
  cyclesRef,
  sample = false,
}: {
  state: DoseState;
  running: boolean;
  /** Example values, labelled, in place of today's zeroes (vocalLoadShowsSample). */
  sample?: boolean;
  secRef: React.RefObject<HTMLSpanElement | null>;
  cyclesRef: React.RefObject<HTMLSpanElement | null>;
}) {
  // The strip is derived, not stored. `tick` exists only to recompute it once a
  // minute while a session runs, so today's bar grows without the analysis loop
  // having to touch React at frame rate.
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setTick((n) => n + 1), 60_000);
    return () => window.clearInterval(id);
  }, [running]);

  // The page is prerendered, so the server's "last 7 days" are the build's.
  // Name the days only once mounted, or hydration on any later day renders
  // different weekday text (React #418).
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const days = recentDays(state, 7);
  const t = today(state);
  const peak = Math.max(1, ...days.map((d) => d.cycles));

  return (
    <div>
      {sample ? (
        // No refs: the analysis loop writes only once the mic runs, which ends the sample.
        <div className="grid grid-cols-2 gap-4" data-sample="vocal-load">
          <Stat
            label="Voiced today · example"
            value={fmtTime(VOCAL_LOAD_SAMPLE.phonationSec)}
            sub="time your voice was actually sounding"
          />
          <Stat
            label="Cycle dose · example"
            value={fmtCycles(VOCAL_LOAD_SAMPLE.cycles)}
            tone="violet"
            sub="vocal-fold vibrations, pitch × time"
          />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          <Stat
            label="Voiced today"
            value={<span ref={secRef}>{fmtTime(t.phonationSec)}</span>}
            sub="time your voice was actually sounding"
          />
          <Stat
            label="Cycle dose"
            value={<span ref={cyclesRef}>{fmtCycles(t.cycles)}</span>}
            tone="violet"
            sub="vocal-fold vibrations, pitch × time"
          />
        </div>
      )}

      <div className="mt-6">
        <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-dim">
          Last 7 days{sample ? " · example" : ""}
        </div>
        <div className="mt-3 flex items-end gap-1.5" aria-hidden>
          {days.map((d, i) => (
            <div key={d.day} className="flex flex-1 flex-col items-center gap-1.5">
              <div
                className={sample ? "w-full rounded-sm bg-violet/30" : "w-full rounded-sm bg-violet/70"}
                style={{
                  height: `${Math.max(2, (sample ? VOCAL_LOAD_SAMPLE.week[i] : d.cycles / peak) * 56)}px`,
                }}
              />
              <span className="font-mono text-[10px] text-dim">
                {mounted ? WEEKDAY[new Date(`${d.day}T12:00:00`).getDay()] : "\u00a0"}
              </span>
            </div>
          ))}
        </div>
        <ul className="sr-only">
          {mounted && days.map((d) => (
            <li key={d.day}>
              {d.day}: {fmtTime(d.phonationSec)} voiced, {fmtCycles(d.cycles)} cycles
            </li>
          ))}
        </ul>
      </div>

      <p className="mt-5 text-xs text-mut">
        Cycle dose counts how many times your vocal folds opened and closed:
        pitch multiplied by the time you were actually sounding. An hour spent
        high in your range puts the folds through far more cycles than an hour
        spent low, which is why a stopwatch alone tends to understate a
        soprano&rsquo;s day. Cycles ignore loudness, though: an hour sung
        loudly and an hour sung softly at the same pitch count the same.
      </p>
    </div>
  );
}

export { fmtTime };

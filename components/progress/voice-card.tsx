"use client";

import type { VocalRange } from "@/lib/progress";
import { isNarrowRange, midiToLabel, voiceFitLabel } from "@/lib/audio/notes";
import { Card, EmptyState, LinkButton, Pill } from "@/components/ui";
import { rangeTestHref } from "@/lib/site";
import { recoveryRangeLine } from "@/components/practice/program-range-note";
import {
  AMBER_INK,
  DIM,
  LINE,
  MONO,
  STRIP_BLACK,
  STRIP_WHITE,
} from "@/lib/chart-colors";

const STRIP_LOW = 36; // C2
const STRIP_HIGH = 84; // C6
const BLACK_PCS = new Set([1, 3, 6, 8, 10]);

function isBlack(midi: number): boolean {
  return BLACK_PCS.has(((midi % 12) + 12) % 12);
}

/** Compact keyboard strip, C2..C6, with an violet band over the sung range. */
function MiniKeyboard({ low, high }: { low: number; high: number }) {
  const CW = 9;
  const KH = 38;
  const LABEL_H = 18;
  const n = STRIP_HIGH - STRIP_LOW + 1;
  const W = n * CW;
  const clamp = (m: number) => Math.max(STRIP_LOW, Math.min(STRIP_HIGH, m));
  const lo = clamp(low);
  const hi = clamp(high);
  const x = (m: number) => (m - STRIP_LOW) * CW;

  return (
    <svg
      viewBox={`0 0 ${W} ${KH + LABEL_H}`}
      className="h-auto w-full"
      role="img"
      aria-label={`Keyboard strip from C2 to C6 with your range highlighted from ${midiToLabel(low)} to ${midiToLabel(high)}.`}
    >
      {Array.from({ length: n }, (_, i) => {
        const m = STRIP_LOW + i;
        const black = isBlack(m);
        return (
          <rect
            key={m}
            x={x(m) + 0.5}
            y={0.5}
            width={CW - 1}
            height={(black ? KH * 0.62 : KH) - 1}
            rx={1.5}
            fill={black ? STRIP_BLACK : STRIP_WHITE}
            stroke={LINE}
            strokeWidth={1}
          />
        );
      })}
      <rect
        x={x(lo)}
        y={0}
        width={x(hi) - x(lo) + CW}
        height={KH}
        rx={2}
        fill="rgba(197, 150, 66, 0.24)"
        stroke="rgba(197, 150, 66, 0.6)"
        strokeWidth={1}
      />
      {/* `new Set` because lo and hi are the same note for a zero-semitone
          range, and for any range that clamps to the same end of the strip —
          two <text> elements with the same key, drawn at identical coordinates,
          so the label rendered doubled over itself. */}
      {[...new Set([lo, hi])].map((m) => (
        <text
          key={m}
          x={x(m) + CW / 2}
          y={KH + 13}
          textAnchor="middle"
          fontSize={12}
          fontWeight={600}
          fontFamily={MONO}
          fill={AMBER_INK}
        >
          {midiToLabel(m)}
        </text>
      ))}
      {Array.from({ length: n }, (_, i) => STRIP_LOW + i)
        .filter((m) => m % 12 === 0 && m !== lo && m !== hi)
        .map((m) => (
          <text
            key={`oct-${m}`}
            x={x(m) + CW / 2}
            y={KH + 13}
            textAnchor="middle"
            fontSize={8}
            fontFamily={MONO}
            fill={DIM}
          >
            {midiToLabel(m)}
          </text>
        ))}
    </svg>
  );
}

export function VoiceCard({
  range,
  recovering = null,
  fresh = false,
}: {
  range: VocalRange;
  /** An empty record: FreshStart already carries the page's one range-test button. */
  fresh?: boolean;
  /**
   * Recovery week's name while it runs (components/practice/program-day.ts
   * recoveryWeekOf), or null. The week asks for no range test, as the coach
   * on the same page says, so the card offers none either.
   */
  recovering?: string | null;
}) {
  if (range.lowMidi === undefined || range.highMidi === undefined) {
    return (
      <Card pad={false}>
        <EmptyState
          title="No range on file"
          hint={
            recovering
              ? recoveryRangeLine(recovering)
              : "Take the 2-minute range test to find the lowest and highest clear notes you can sing today, plus a voice-type estimate."
          }
          action={recovering || fresh ? undefined : <LinkButton href={rangeTestHref()}>Take the range test</LinkButton>}
        />
      </Card>
    );
  }

  const semitones = range.highMidi - range.lowMidi;
  const octaves = (semitones / 12).toFixed(1);
  const tested = range.testedAt
    ? new Date(range.testedAt).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : null;

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg">Your voice</h2>
        {/* An estimate from one test, worded the way the result screen words
            it, never a classification. Worked out from the notes rather than
            the stored label, which names one band where the result screen
            names two when the other set of bands fits about as well. */}
        <Pill tone="violet">
          {isNarrowRange(range.lowMidi, range.highMidi)
            ? "Voice type: too early to tell"
            : `Closest fit: ${voiceFitLabel(range.lowMidi, range.highMidi)}`}
        </Pill>
      </div>
      <div className="tabular mt-3 font-mono text-2xl text-ink">
        {midiToLabel(range.lowMidi)}
        <span className="mx-2 text-dim">–</span>
        {midiToLabel(range.highMidi)}
      </div>
      <p className="mt-1 text-xs text-mut">
        {semitones} semitones, about {octaves} octaves.
        {tested && ` Tested ${tested}.`}
      </p>
      <div className="mt-4">
        <MiniKeyboard low={range.lowMidi} high={range.highMidi} />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {/* No retest offered while Recovery week runs: it would save a
            tired reading as the range every warmup and song fits to. */}
        {!recovering && (
          <LinkButton href={rangeTestHref()} variant="outline" size="sm">
            Retake test
          </LinkButton>
        )}
        <LinkButton href="/singers" prefetch={false} variant="ghost" size="sm">
          See yourself among famous voices →
        </LinkButton>
      </div>
    </Card>
  );
}

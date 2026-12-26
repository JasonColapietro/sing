import { midiToLabel } from "@/lib/audio/notes";
import { AMBER, AMBER_INK, LINE, PANEL2 } from "@/lib/chart-colors";
import type { SongNote } from "@/components/songs/types";

const W = 600;
const LANE = 10;
/** Beats drawn at most: a long arrangement shows its opening, labelled as such. */
const MAX_BEATS = 32;

const LABEL = "tabular font-mono text-xs leading-none text-dim";

/**
 * The song's own transcribed notes as a piano roll: one block per note, its
 * height the pitch and its width the duration, in the songs room's palette.
 * The blocks are SVG from the song data, so they are in the HTML a crawler
 * reads and draw this song, never a sample. The words around them are HTML: in
 * the drawing they shrank with it, to about 5px on a phone. For the same
 * reason a phone keeps the lanes at full height and only narrows the beats.
 * Each block carries its index in `notes` as data-note (HearMelody lights it).
 */
export function PhraseRoll({ notes, title }: { notes: readonly SongNote[]; title: string }) {
  const start = notes.length ? Math.min(...notes.map((n) => n.startBeat)) : 0;
  const shown = notes
    .map((note, index) => ({ note, index }))
    .filter(({ note }) => note.startBeat - start < MAX_BEATS);
  if (!shown.length) return null;
  const end = Math.max(...shown.map(({ note }) => note.startBeat + note.durBeats));
  const beats = Math.min(MAX_BEATS, end - start);
  const low = Math.min(...shown.map(({ note }) => note.midi));
  const high = Math.max(...shown.map(({ note }) => note.midi));
  const lanes = high - low + 1;
  const H = lanes * LANE;
  const x = (beat: number) => ((beat - start) / beats) * W;
  const y = (midi: number) => (high - midi) * LANE;
  const truncated = shown.length < notes.length;

  return (
    <div>
      <div className="flex gap-2">
        <div aria-hidden="true" className={`${LABEL} flex w-7 shrink-0 flex-col justify-between text-right`}>
          <span>{midiToLabel(high)}</span>
          {low !== high && <span>{midiToLabel(low)}</span>}
        </div>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={`Piano roll of “${title}”${truncated ? ", opening bars" : ""}: ${shown.length} notes from ${midiToLabel(low)} to ${midiToLabel(high)}.`}
          style={{ "--roll-h": `${H}px` } as React.CSSProperties}
          className="block h-[var(--roll-h)] w-full min-w-0 flex-1 sm:h-auto"
        >
          {Array.from({ length: lanes }, (_, i) => high - i).map((m) => (
            <rect
              key={`lane-${m}`}
              x={0}
              y={y(m)}
              width={W}
              height={LANE}
              fill={[1, 3, 6, 8, 10].includes(((m % 12) + 12) % 12) ? PANEL2 : "transparent"}
              opacity={0.6}
            />
          ))}
          {Array.from({ length: Math.floor(beats) + 1 }, (_, i) => i).map((b) => (
            <line
              key={`beat-${b}`}
              x1={x(start + b)}
              y1={0}
              x2={x(start + b)}
              y2={H}
              stroke={LINE}
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {shown.map(({ note: n, index }) => (
            <rect
              key={index}
              data-note={index}
              x={x(n.startBeat) + 1}
              y={y(n.midi) + 1}
              width={Math.max(2, x(n.startBeat + Math.min(n.durBeats, start + beats - n.startBeat)) - x(n.startBeat) - 2)}
              height={LANE - 2}
              rx={2}
              fill={AMBER}
              stroke={AMBER_INK}
              strokeWidth={0.75}
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
      </div>
      <p className={`${LABEL} mt-2 ml-9`}>{truncated ? `First ${beats} beats` : `${beats} beats`}</p>
    </div>
  );
}

import { midiToLabel } from "@/lib/audio/notes";
import { AMBER, AMBER_INK, DIM, LINE, MONO, PANEL2 } from "@/lib/chart-colors";
import type { SongNote } from "@/components/songs/types";

const W = 640;
const LANE = 10;
const X0 = 44;
const X1 = W - 8;
const PAD = 8;
/** Beats drawn at most: a long arrangement shows its opening, labelled as such. */
const MAX_BEATS = 32;

/**
 * The song's own transcribed notes as a piano roll: one block per note, its
 * height the pitch and its width the duration, in the songs room's palette.
 * Pure SVG from the song data, so it is in the HTML a crawler reads and it
 * draws this song, never a sample.
 */
export function PhraseRoll({ notes, title }: { notes: readonly SongNote[]; title: string }) {
  const start = notes.length ? Math.min(...notes.map((n) => n.startBeat)) : 0;
  const shown = notes.filter((n) => n.startBeat - start < MAX_BEATS);
  if (!shown.length) return null;
  const end = Math.max(...shown.map((n) => n.startBeat + n.durBeats));
  const beats = Math.min(MAX_BEATS, end - start);
  const low = Math.min(...shown.map((n) => n.midi));
  const high = Math.max(...shown.map((n) => n.midi));
  const lanes = high - low + 1;
  const H = lanes * LANE + PAD * 2 + 14;
  const x = (beat: number) => X0 + ((beat - start) / beats) * (X1 - X0);
  const y = (midi: number) => PAD + (high - midi) * LANE;
  const truncated = shown.length < notes.length;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`Piano roll of “${title}”${truncated ? ", opening bars" : ""}: ${shown.length} notes from ${midiToLabel(low)} to ${midiToLabel(high)}.`}
      className="block h-auto w-full"
    >
      {Array.from({ length: lanes }, (_, i) => high - i).map((m) => (
        <rect
          key={`lane-${m}`}
          x={X0}
          y={y(m)}
          width={X1 - X0}
          height={LANE}
          fill={[1, 3, 6, 8, 10].includes(((m % 12) + 12) % 12) ? PANEL2 : "transparent"}
          opacity={0.6}
        />
      ))}
      {Array.from({ length: Math.floor(beats) + 1 }, (_, i) => i).map((b) => (
        <line key={`beat-${b}`} x1={x(start + b)} y1={PAD} x2={x(start + b)} y2={PAD + lanes * LANE} stroke={LINE} strokeWidth={1} />
      ))}
      {[high, low].map((m) => (
        <text key={`label-${m}`} x={X0 - 6} y={y(m) + LANE - 2} textAnchor="end" fontSize={10} fontFamily={MONO} fill={DIM}>
          {midiToLabel(m)}
        </text>
      ))}
      {shown.map((n, i) => (
        <rect
          key={i}
          x={x(n.startBeat) + 1}
          y={y(n.midi) + 1}
          width={Math.max(2, x(n.startBeat + Math.min(n.durBeats, start + beats - n.startBeat)) - x(n.startBeat) - 2)}
          height={LANE - 2}
          rx={2}
          fill={AMBER}
          stroke={AMBER_INK}
          strokeWidth={0.75}
        />
      ))}
      <text x={X0} y={H - 3} fontSize={10} fontFamily={MONO} fill={DIM}>
        {truncated ? `First ${beats} beats` : `${beats} beats`}
      </text>
    </svg>
  );
}

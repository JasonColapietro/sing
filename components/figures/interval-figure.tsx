import { AMBER, AMBER_INK, AMBER_SOFT, DIM, INK, KEY_BLACK, KEY_WHITE, LINE2, MONO, PANEL } from "@/lib/chart-colors";
import { ExampleChip, cn } from "./chip";

const W = 480;
const H = 168;
const KEY_TOP = 62;
const KEY_H = 90;
const WHITE_W = 40;
const LEFT = (W - 8 * WHITE_W) / 2;
/** C4 to C5: eight white keys, five black ones after these white indexes. */
const WHITES = ["C", "D", "E", "F", "G", "A", "B", "C"];
const BLACK_AFTER = [0, 1, 3, 4, 5];
/** The example round: C4, then G4, a perfect fifth (seven semitones) up. */
const LOW = 0;
const HIGH = 4;

const keyX = (i: number) => LEFT + i * WHITE_W;
const keyMid = (i: number) => keyX(i) + WHITE_W / 2;

/**
 * What an Interval ID round plays: two notes on a keyboard, C4 then G4, and
 * the answer it asks for. A static example for the ear room's landing, worn
 * like every gate figure with the Example chip.
 */
export function IntervalFigure({ className }: { className?: string }) {
  const lowX = keyMid(LOW);
  const highX = keyMid(HIGH);
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label="Example Interval ID round: C4 then G4 lit on a one-octave keyboard, joined by an arc labeled perfect fifth, seven semitones. Sample data, not your answers."
      className={cn("block h-auto w-full", className)}
    >
      <rect x="0" y="0" width={W} height={H} fill={PANEL} />
      {/* The leap the round plays, and the answer it wants. */}
      <path
        d={`M${lowX} ${KEY_TOP - 6} Q${(lowX + highX) / 2} ${KEY_TOP - 40} ${highX} ${KEY_TOP - 6}`}
        fill="none"
        stroke={AMBER}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <text x={(lowX + highX) / 2} y={KEY_TOP - 30} textAnchor="middle" fontFamily={MONO} fontSize="11" fontWeight="700" fill={AMBER_INK}>
        PERFECT FIFTH · 7 SEMITONES
      </text>
      {WHITES.map((name, i) => {
        const lit = i === LOW || i === HIGH;
        return (
          <g key={i}>
            <rect
              x={keyX(i) + 1}
              y={KEY_TOP}
              width={WHITE_W - 2}
              height={KEY_H}
              rx="3"
              fill={lit ? AMBER_SOFT : KEY_WHITE}
              stroke={LINE2}
            />
            <text
              x={keyMid(i)}
              y={KEY_TOP + KEY_H - 8}
              textAnchor="middle"
              fontFamily={MONO}
              fontSize="10"
              fill={lit ? INK : DIM}
            >
              {name}
              {i === 7 ? "5" : "4"}
            </text>
          </g>
        );
      })}
      {BLACK_AFTER.map((i) => (
        <rect
          key={`b${i}`}
          x={keyX(i + 1) - 12}
          y={KEY_TOP}
          width="24"
          height={KEY_H * 0.58}
          rx="2"
          fill={KEY_BLACK}
        />
      ))}
      {[LOW, HIGH].map((i, n) => (
        <text key={i} x={keyMid(i)} y={KEY_TOP + KEY_H * 0.58 + 16} textAnchor="middle" fontFamily={MONO} fontSize="10" fontWeight="700" fill={INK}>
          {n + 1}
        </text>
      ))}
      <ExampleChip right={W - 8} top={8} />
    </svg>
  );
}

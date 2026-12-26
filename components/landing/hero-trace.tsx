import { COOL, DIM, LINE, MONO, OK, OK_INK } from "@/lib/chart-colors";

/*
 * Drawn 360 wide, about the width it gets on a phone, so its labels paint at
 * 12px there. The studio's own TraceFigure is 640 wide and its labels shrink
 * to about 6px in this slot.
 */
const W = 360;
const H = 158;
const X0 = 38;
const X1 = 348;
const LANE_H = 26;
/** One lane a semitone, highest first; C4 is the target. */
const LANES = ["D4", "", "C4", "", "A♯3"];
const TOP = 4;
const TARGET = LANES.indexOf("C4");
const BAND_TOP = TOP + TARGET * LANE_H;
const CENTER = BAND_TOP + LANE_H / 2;
const AXIS_Y = TOP + LANES.length * LANE_H;
/** The example's cents above the target, drawn to the lanes' scale. */
const CENTS = 12;
const HELD = CENTER - (CENTS / 100) * LANE_H;

/** Starts under the note, slides up past it, then holds twelve cents sharp. */
function tracePoints(): string {
  const pts: string[] = [];
  for (let x = X0; x <= 334; x += 4) {
    let y: number;
    if (x < 122) {
      const t = (x - X0) / 84;
      const ease = t * t * (3 - 2 * t);
      y = CENTER + 46 - ease * (46 + CENTER - HELD + 15) + 5 * (1 - t) * Math.sin((x - X0) / 6);
    } else if (x < 182) {
      y = HELD - 7.5 - 7.5 * Math.cos(((x - 122) / 60) * Math.PI);
    } else {
      y = HELD + 1.6 * Math.sin((x - 182) / 5);
    }
    pts.push(`${x},${y.toFixed(1)}`);
  }
  return pts.join(" ");
}

const TRACE = tracePoints();
const LAST = TRACE.split(" ").at(-1)!.split(",").map(Number) as [number, number];

/**
 * The hero's picture of the product: one sung note against its target, read
 * out the way the pitch meter reads it. Sample data, and labelled as such.
 * The same story as TraceFigure (C4, twelve cents sharp). The line draws in
 * once; app/globals.css shows it whole under reduced motion.
 */
export function HeroTrace() {
  return (
    <div className="figure overflow-hidden rounded-2xl border border-line bg-panel">
      <div className="flex items-center gap-x-2.5 px-4 pt-3 sm:gap-x-3">
        <p className="flex min-w-0 items-baseline gap-x-2.5 font-mono max-[359px]:flex-col sm:gap-x-3">
          <span className="text-[2.75rem] font-semibold leading-none tracking-[-0.03em] text-ok-ink">C4</span>
          <span className="tabular whitespace-nowrap text-sm text-ink sm:text-base">+{CENTS} cents</span>
        </p>
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-ok/15 px-2 py-1 text-[13px] font-semibold text-ok-ink">
          <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2 6.5 4.8 9.2 10 3.2" />
          </svg>
          In tune
        </span>
        <span className="ml-auto self-start rounded-full border border-line px-2 py-0.5 font-mono text-xs uppercase tracking-[0.04em] text-dim">
          Example
        </span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="Example of one sung note: a teal line starts below the green C4 band, slides just past it, then settles inside it, twelve cents sharp and in tune. Sample data, not your voice."
        className="mt-1.5 block h-auto w-full"
      >
        {LANES.map((label, i) => (
          <g key={i}>
            <line x1={X0} y1={TOP + i * LANE_H} x2={X1} y2={TOP + i * LANE_H} stroke={LINE} strokeWidth="1" />
            {label && (
              <text
                x={X0 - 8}
                y={TOP + (i + 0.5) * LANE_H + 4}
                textAnchor="end"
                fontFamily={MONO}
                fontSize="12"
                fontWeight={i === TARGET ? 700 : 400}
                fill={i === TARGET ? OK_INK : DIM}
              >
                {label}
              </text>
            )}
          </g>
        ))}
        <line x1={X0} y1={AXIS_Y} x2={X1} y2={AXIS_Y} stroke={LINE} strokeWidth="1" />
        <rect x={X0} y={BAND_TOP} width={X1 - X0} height={LANE_H} fill={OK} opacity="0.2" />
        <line x1={X0} y1={CENTER} x2={X1} y2={CENTER} stroke={OK} strokeWidth="1" strokeDasharray="3 5" />
        <text x={X0} y={AXIS_Y + 16} fontFamily={MONO} fontSize="12" fill={OK_INK}>
          target note
        </text>
        <text x={X1} y={AXIS_Y + 16} textAnchor="end" fontFamily={MONO} fontSize="12" fill={COOL}>
          sung note
        </text>
        <polyline
          points={TRACE}
          fill="none"
          stroke={COOL}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={1000}
          className="pro-visual-spark"
        />
        <circle cx={LAST[0]} cy={LAST[1]} r="4" fill={COOL} />
      </svg>
    </div>
  );
}

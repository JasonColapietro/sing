"use client";

import {
  AMBER,
  DIM,
  INK,
  LINE,
  LINE2,
  MONO,
  MUT,
  OK,
  PANEL2,
} from "@/lib/chart-colors";

/**
 * VU-meter-style cents dial. Needle rotates -50..+50 degrees for -50..+50
 * cents; green zone marks ±15 cents on the arc.
 */

const CX = 120;
const CY = 122;

function pt(deg: number, r: number): readonly [number, number] {
  const rad = (deg * Math.PI) / 180;
  return [CX + r * Math.sin(rad), CY - r * Math.cos(rad)] as const;
}

function arc(a: number, b: number, r: number): string {
  const [x1, y1] = pt(a, r);
  const [x2, y2] = pt(b, r);
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

const TICKS = [-50, -40, -30, -20, -10, 0, 10, 20, 30, 40, 50];

export function CentsGauge({
  cents,
  verdictCents = cents,
  className,
}: {
  /** Where the needle points: this frame's offset. */
  cents: number | null;
  /**
   * What the dial's accessible name reads: the held note's averaged offset
   * (lib/audio/centred-pitch), the same verdict the tuner prints, so vibrato
   * does not change it on every swing. Defaults to `cents`.
   */
  verdictCents?: number | null;
  /**
   * The dial's own box, for a room that has to fit it beside other things.
   * The scale's type steps up below sm, where the dial is drawn smaller.
   */
  className?: string;
}) {
  const active = cents !== null;
  const angle = active ? Math.max(-50, Math.min(50, cents)) : 0;
  const said = verdictCents ?? cents;
  const label =
    said !== null
      ? `${said > 0 ? "+" : ""}${said} cents${Math.abs(said) <= 15 ? ", in tune" : said > 0 ? " sharp" : " flat"}`
      : "No note detected";

  return (
    <svg
      viewBox="0 0 240 148"
      role="img"
      aria-label={`Cents dial: ${label}`}
      className={`mx-auto w-full max-w-[320px]${className ? ` ${className}` : ""}`}
    >
      {/* dial face */}
      <path d={arc(-50, 50, 95)} fill="none" stroke={PANEL2} strokeWidth={14} strokeLinecap="round" />
      <path d={arc(-50, 50, 95)} fill="none" stroke={LINE} strokeWidth={1} />
      {/* green zone ±15 cents */}
      <path d={arc(-15, 15, 95)} fill="none" stroke={OK} strokeOpacity={0.55} strokeWidth={14} />
      {/* ticks */}
      {TICKS.map((t) => {
        const major = t === 0 || Math.abs(t) === 50 || Math.abs(t) === 25;
        const [x1, y1] = pt(t, major ? 82 : 86);
        const [x2, y2] = pt(t, 101);
        return (
          <line
            key={t}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={t === 0 ? INK : DIM}
            strokeWidth={t === 0 ? 1.5 : 1}
          />
        );
      })}
      {/* scale labels */}
      {[-50, 0, 50].map((t) => {
        const [x, y] = pt(t, 112);
        return (
          <text
            key={t}
            x={x}
            y={y}
            textAnchor="middle"
            fontSize={10}
            className="max-sm:text-[15px]"
            fill={MUT}
            fontFamily={MONO}
          >
            {t > 0 ? `+${t}` : t}
          </text>
        );
      })}
      <text
        x={CX}
        y={CY + 20}
        textAnchor="middle"
        fontSize={9}
        className="max-sm:text-[13px]"
        fill={DIM}
        fontFamily={MONO}
        letterSpacing={2}
      >
        CENTS
      </text>
      {/* needle */}
      <g
        style={{
          transform: `rotate(${angle}deg)`,
          transformOrigin: `${CX}px ${CY}px`,
          transition: "transform 120ms ease-out, opacity 200ms ease",
          opacity: active ? 1 : 0.25,
        }}
      >
        <line x1={CX} y1={CY + 10} x2={CX} y2={CY - 88} stroke={AMBER} strokeWidth={2.5} strokeLinecap="round" />
      </g>
      {/* pivot */}
      <circle cx={CX} cy={CY} r={7} fill={PANEL2} stroke={LINE2} strokeWidth={1.5} />
      <circle cx={CX} cy={CY} r={2.5} fill={AMBER} opacity={active ? 1 : 0.3} />
    </svg>
  );
}

"use client";

import { useEffect, useRef } from "react";
import type { PitchFrame } from "@/lib/audio/use-pitch";
import { freqToMidiFloat, midiToLabel } from "@/lib/audio/notes";
import { FOLD_SILENCE_MS, stickyFold, traceBreaks } from "@/components/warmups/voice-fold";
import type { SongNote } from "./data";
import { TOLERANCE_CENTS, displayMidi, noteIndexAtBeat, sungOctaveTag } from "./lib";
import {
  AMBER,
  BG,
  DIM,
  INK,
  LINE,
  LINE2,
  MUT,
  OK,
  monoFontStack,
} from "@/lib/chart-colors";

const BEATS_WINDOW = 6;
/** Width of the note-name column. Nothing in the plot is drawn over it. */
const GUTTER = 46;
/** Note names, and the least vertical room one takes. */
const LABEL_PX = 13;
/** The name of the note being sung, read from further away. */
const TARGET_LABEL_PX = 17;
const LYRIC_PX = 12;
const PLAYHEAD_FRAC = 0.3;

const C = {
  bg: BG,
  lane: "rgba(32, 32, 29, 0.025)",
  // The note being sung, in the violet the lyric band wipes with
  // (--color-violet-ink): a tint for its block and lane, solid for its outline
  // and its name in the gutter.
  now: "#6d28d9",
  nowFill: "rgba(109, 40, 217, 0.18)",
  nowLane: "rgba(109, 40, 217, 0.07)",
  line: LINE,
  line2: LINE2,
  ink: INK,
  mut: MUT,
  dim: DIM,
  voice: AMBER,
  ok: OK,
} as const;

interface TraceSample {
  pos: number;
  midi: number | null;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/**
 * Scrolling piano roll: horizontal semitone lanes with mono labels on the
 * left, target notes as outlined blocks with the lyric syllable inside,
 * playhead fixed near 30% width, timeline scrolls right-to-left in beat time.
 * The note under the playhead takes a violet tint and a heavier outline, and
 * its lane is lit. The live pitch trace overlays; note blocks fill ok-green as
 * the singer holds them in tune. Before the run starts the first note waits at
 * the playhead, where the run picks it up.
 *
 * When either octave counts, the trace and dot are drawn in the octave the
 * pass is scored in (displayMidi), as the warm-ups draw the voice, so a lower
 * voice singing a treble-written song an octave down lands on the notes it is
 * credited for instead of below the roll, and the dot is judged on the
 * scorer's tolerance in the octave the scorer measures in. The lanes still
 * name the written notes, so a pass drawn from another octave carries a tag
 * saying so (sungOctaveTag).
 */
export function PianoRoll({
  notes,
  totalBeats,
  spanStartBeat,
  spanEndBeat,
  positionBeatsRef,
  hitRatioRef,
  latest,
  showLive,
  octaveAgnostic,
  passOctaveRef,
  className,
}: {
  notes: SongNote[];
  totalBeats: number;
  /**
   * The span of the song actually being sung, when a section is being drilled.
   * Notes outside it are neither played nor scored, so they are not drawn, and
   * the wrap-around preview shows the section repeating rather than the rest of
   * the arrangement. Passed as two numbers rather than an object so the render
   * loop's effect does not restart on every parent re-render.
   */
  spanStartBeat?: number;
  spanEndBeat?: number;
  /** Beats elapsed within the current phrase loop, or null while idle/count-in. */
  positionBeatsRef: React.RefObject<number | null>;
  /** 0..1 hit fraction per note, same order as `notes`. */
  hitRatioRef: React.RefObject<number[]>;
  latest: React.RefObject<PitchFrame>;
  showLive: boolean;
  /** Whether either octave counts — the player's "Any octave". */
  octaveAgnostic: boolean;
  /**
   * The current pass's octave (createPassOctave). Read every frame, because the
   * player replaces it at each loop line.
   */
  passOctaveRef: React.RefObject<{ readonly shift: number | null }>;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const samplesRef = useRef<TraceSample[]>([]);
  const prevPosRef = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;

    const spanStart = spanStartBeat ?? 0;
    const spanEnd = spanEndBeat ?? totalBeats;
    const inSpan = (note: SongNote) =>
      note.startBeat >= spanStart && note.startBeat < spanEnd;
    const drawn = notes.filter(inSpan);
    // The next thing on screen after the last note is the span repeating, so the
    // preview offset is the span's length, not the whole song's.
    const wrapBeats = Math.max(0.001, spanEnd - spanStart);

    const midis = (drawn.length > 0 ? drawn : notes).map((n) => n.midi);
    const lo = Math.min(...midis) - 2;
    const hi = Math.max(...midis) + 2;
    const lanes = Math.max(1, Math.round(hi - lo) + 1);
    // Before an octave leads, a frame between notes folds toward the last note
    // sung (the first note, before any), as the warm-ups fold a gap.
    let foldTarget: number | null = drawn[0]?.midi ?? notes[0]?.midi ?? null;
    // The octave the tag names: the last pass octave that led, held through the
    // moment each new pass takes to settle one, so the tag does not blink off at
    // every loop line. Cleared while idle, so a new session starts without one.
    let tagShift: number | null = null;
    // The octave last drawn before one leads, held while the voice carries on
    // (stickyFold). Folded frame by frame, a steady A3 jumped an octave at
    // every note of the melody. Drawing only: the score folds for itself.
    const fold = { shift: null as number | null, heardAt: 0 };

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w === 0 || h === 0) return;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const laneH = h / lanes;
      const pxPerBeat = (w - GUTTER) / BEATS_WINDOW;
      const playheadX = GUTTER + (w - GUTTER) * PLAYHEAD_FRAC;

      const pos = positionBeatsRef.current;
      if (pos !== null && prevPosRef.current !== null && pos < prevPosRef.current - 0.5) {
        samplesRef.current = []; // loop wrapped back to the start
      }
      prevPosRef.current = pos;

      const viewPos = pos ?? spanStart;
      const yFor = (midi: number) => (hi - midi) * laneH;
      const xFor = (beat: number) => playheadX + (beat - viewPos) * pxPerBeat;
      const activeIdx = noteIndexAtBeat(notes, viewPos);
      const activeNote = activeIdx >= 0 && inSpan(notes[activeIdx]) ? notes[activeIdx] : null;

      ctx.fillStyle = C.bg;
      ctx.fillRect(0, 0, w, h);

      // Everything that moves is clipped to the plot, so a note scrolling off
      // the left never runs over the note names. The gutter is painted last.
      ctx.save();
      ctx.beginPath();
      ctx.rect(GUTTER, 0, w - GUTTER, h);
      ctx.clip();

      // Semitone lanes.
      for (let i = 0; i < lanes; i++) {
        const midi = hi - i;
        const yTop = i * laneH;
        if (midi % 2 === 0) {
          ctx.fillStyle = C.lane;
          ctx.fillRect(GUTTER, yTop, w - GUTTER, laneH);
        }
        ctx.strokeStyle = C.line;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(GUTTER, Math.round(yTop) + 0.5);
        ctx.lineTo(w, Math.round(yTop) + 0.5);
        ctx.stroke();
      }
      if (activeNote) {
        ctx.fillStyle = C.nowLane;
        ctx.fillRect(GUTTER, yFor(activeNote.midi), w - GUTTER, laneH);
      }

      // Target note blocks — draw the current loop and a preview of the next.
      const hitRatios = hitRatioRef.current;
      // Inside its block where the lane holds the text. A wide song on a short
      // roll has lanes too thin for it, and the outline struck the words
      // through, so there each sits just above its own block.
      const lyricInside = laneH >= LYRIC_PX + 2;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      notes.forEach((n, i) => {
        if (!inSpan(n)) return;
        for (const off of [0, wrapBeats]) {
          const x0 = xFor(n.startBeat + off);
          const x1 = xFor(n.startBeat + off + n.durBeats);
          if (x1 < GUTTER || x0 > w) continue;
          const y0 = yFor(n.midi) + 2;
          const bh = Math.max(4, laneH - 4);
          const bw = Math.max(2, x1 - x0 - 3);
          const active = off === 0 && n === activeNote;

          if (active) {
            ctx.fillStyle = C.nowFill;
            roundRect(ctx, x0 + 1.5, y0, bw, bh, 5);
            ctx.fill();
          }
          const ratio = Math.min(1, Math.max(0, hitRatios?.[i] ?? 0));
          if (ratio > 0) {
            ctx.globalAlpha = 0.85;
            ctx.fillStyle = C.ok;
            roundRect(ctx, x0 + 1.5, y0, bw * ratio, bh, 5);
            ctx.fill();
          }
          ctx.globalAlpha = active ? 1 : 0.8;
          ctx.strokeStyle = active ? C.now : C.ink;
          ctx.lineWidth = active ? 2.5 : 1.4;
          roundRect(ctx, x0 + 1.5, y0, bw, bh, 5);
          ctx.stroke();
          ctx.globalAlpha = 1;

          if (bw > 14) {
            ctx.fillStyle = C.ink;
            ctx.font = `${LYRIC_PX}px ${monoFontStack()}`;
            const lyricY = lyricInside ? y0 + bh / 2 + 0.5 : y0 - LYRIC_PX / 2 - 1.5;
            ctx.fillText(n.lyric, x0 + bw / 2 + 1.5, lyricY, Math.max(4, bw - 4));
          }
        }
      });

      // Playhead, under the voice so the dot stays whole on it.
      ctx.strokeStyle = C.line2;
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(Math.round(playheadX) + 0.5, 0);
      ctx.lineTo(Math.round(playheadX) + 0.5, h);
      ctx.stroke();
      ctx.setLineDash([]);

      // Live pitch trace + leading dot.
      if (pos === null) tagShift = null;
      if (showLive && pos !== null) {
        const f = latest.current;
        const idx = noteIndexAtBeat(notes, pos);
        const target = idx >= 0 ? notes[idx].midi : null;
        if (target !== null) foldTarget = target;
        const passShift = octaveAgnostic ? passOctaveRef.current.shift : null;
        if (passShift !== null) tagShift = passShift;
        let midiFloat: number | null = null;
        if (f.freq !== null) {
          const sungMidi = freqToMidiFloat(f.freq);
          let shift = passShift;
          if (octaveAgnostic && shift === null && foldTarget !== null) {
            const held = now - fold.heardAt <= FOLD_SILENCE_MS ? fold.shift : null;
            shift = stickyFold(sungMidi, foldTarget, held);
          }
          fold.shift = shift;
          fold.heardAt = now;
          midiFloat = displayMidi(sungMidi, foldTarget, octaveAgnostic, shift);
        }
        const samples = samplesRef.current;
        samples.push({ pos, midi: midiFloat });
        while (samples.length > 400) samples.shift();

        ctx.strokeStyle = C.voice;
        ctx.lineWidth = 2.5;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        ctx.beginPath();
        let prev: number | null = null;
        for (const s of samples) {
          if (s.midi === null) {
            prev = null;
            continue;
          }
          const x = xFor(s.pos);
          if (x < GUTTER - 10) {
            prev = null;
            continue;
          }
          const y = yFor(s.midi) + laneH / 2;
          // An octave change starts a new line: joined, it drew a full-height
          // spike across the notes and the words.
          if (traceBreaks(prev, s.midi)) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
          prev = s.midi;
        }
        ctx.stroke();

        if (midiFloat !== null) {
          const inTune =
            target !== null && Math.abs((midiFloat - target) * 100) <= TOLERANCE_CENTS;
          ctx.fillStyle = inTune ? C.ok : C.voice;
          ctx.strokeStyle = C.bg;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(playheadX, yFor(midiFloat) + laneH / 2, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Top right, in the two empty lanes above the highest note: the lanes
        // name the written notes, so say when the voice on them was sung in
        // another octave.
        const tag = octaveAgnostic ? sungOctaveTag(tagShift) : null;
        if (tag !== null) {
          ctx.font = `12px ${monoFontStack()}`;
          ctx.textAlign = "right";
          ctx.textBaseline = "top";
          const tw = ctx.measureText(tag).width;
          ctx.globalAlpha = 0.85;
          ctx.fillStyle = C.bg;
          ctx.fillRect(w - 10 - tw, 1, tw + 8, 16);
          ctx.globalAlpha = 1;
          ctx.fillStyle = C.mut;
          ctx.fillText(tag, w - 6, 3);
        }
      }

      ctx.restore();

      // The gutter. Every lane is named where its label fits; in a tight roll
      // only naturals are, and only as many as clear each other.
      ctx.strokeStyle = C.line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(GUTTER - 1.5, 0);
      ctx.lineTo(GUTTER - 1.5, h);
      ctx.stroke();
      ctx.font = `${LABEL_PX}px ${monoFontStack()}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = C.dim;
      const roomy = laneH >= LABEL_PX;
      const activeY = activeNote ? yFor(activeNote.midi) + laneH / 2 : null;
      let lastY = Number.NEGATIVE_INFINITY;
      for (let i = 0; i < lanes; i++) {
        const midi = hi - i;
        const y = (i + 0.5) * laneH;
        if (!roomy && midiToLabel(midi).includes("#")) continue;
        if (y - lastY < LABEL_PX - 0.5 || y < LABEL_PX / 2 || y > h - LABEL_PX / 2) continue;
        // The target's larger name takes the room of its neighbours'.
        if (activeY !== null && Math.abs(y - activeY) < (LABEL_PX + TARGET_LABEL_PX) / 2) continue;
        ctx.fillText(midiToLabel(midi), 5, y);
        lastY = y;
      }
      if (activeNote && activeY !== null) {
        ctx.font = `600 ${TARGET_LABEL_PX}px ${monoFontStack()}`;
        ctx.fillStyle = C.now;
        ctx.fillText(midiToLabel(activeNote.midi), 5, activeY);
      }
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [
    notes,
    totalBeats,
    spanStartBeat,
    spanEndBeat,
    positionBeatsRef,
    hitRatioRef,
    latest,
    showLive,
    octaveAgnostic,
    passOctaveRef,
  ]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label="Scrolling piano roll of the melody with your live pitch trace"
      className={className}
    />
  );
}

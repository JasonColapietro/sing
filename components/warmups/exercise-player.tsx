"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  buildSegments,
  computeRootLadder,
  descentWalk,
  ladderWalk,
  type Segment,
  type WarmupExercise,
} from "./exercises";
import { PITCH_FFT_SIZE, type UsePitchResult } from "@/lib/audio/use-pitch";
import { freqToMidiFloat, midiToLabel } from "@/lib/audio/notes";
import { frameDelta, isFrameFresh } from "@/lib/audio/frame-clock";
import { audioNow, getAudioContext } from "@/lib/audio/context";
import { clickAt, createToneGroup, type ToneGroup } from "@/lib/audio/synth";
import { liveLags } from "@/lib/audio/latency";
import { createOffsetCentre, trackOffset, type OffsetCentre } from "@/lib/audio/centred-pitch";
import { logSession, type VocalRange, type WarmupMode } from "@/lib/progress";
import { tallyFromScores } from "@/lib/analytics";
import { createPracticeClock } from "@/lib/practice-clock";
import { useFreeCap } from "@/lib/free-cap";
import {
  IconChevron,
  IconMetronome,
  IconMinus,
  IconPlay,
  IconPlus,
  IconSkip,
  IconStop,
} from "./icons";
import { HighwayCanvas, type TracePoint } from "./highway-canvas";
import { CountIn } from "@/components/practice/count-in";
import {
  SESSION_FOCUS,
  SessionButton,
  SessionShell,
} from "@/components/practice/session-shell";
import { ROUTINE_LABELS } from "@/components/practice/step-intro";
import {
  EMPTY_GUIDE_TRACE,
  bestRep,
  governedGuideAudible,
  guideHeard,
  mergeGuide,
  playGuide,
  repAvgScore,
  segmentIndexAt,
  sungReps,
  targetMidiAt,
  traceGuide,
  type GuideTrace,
  type RepResult,
  type SessionSummaryData,
} from "./lib";
import { COUNT_IN_CLICKS, clickTimes, leadSec, planRep, type RepPlan } from "./timeline";
import { createRepScorer, referenceMidiAt, type RepScorer } from "./scoring";
import { FOLD_SILENCE_MS, stickyFold } from "./voice-fold";
import {
  createF0Recorder,
  readVibrato,
  vibratoDetail,
  vibratoHeadline,
  type VibratoReading,
} from "./vibrato-feedback";
import { MODE_LABELS, setClick, setGuidePct, setWarmupMode, useWarmupPrefs } from "./prefs";

// 0.5x matches the songs room: the room most likely to need slow is the one
// that previously would not go slow.
const TEMPOS = [0.5, 0.75, 1, 1.25] as const;
const MAX_TRANSPOSE = 12;
const MIN_VOLUME = 0.006;
/** Guide gain with the level at 100 — the gain the teach pass has always used. */
const GUIDE_MAX_GAIN = 0.22;
/** Seconds between scheduling a rep and its first event, so nothing lands in the past. */
const SCHEDULE_LEAD_SEC = 0.2;
/**
 * Consecutive reps without a single voiced frame before the walk ends itself.
 * The ladder never stops on its own, so silence is the only signal that the
 * singer has left: two reps of quiet is generous enough for catching a breath,
 * tight enough that an abandoned tab stops almost at once.
 */
const MAX_UNSUNG_REPS = 2;

/** Where in one rep's timeline the loop currently is. */
type Stage = "teach" | "lead" | "sing";

/**
 * What an unsung rep means for the endless walk: "continue" (between breaths),
 * "finish" (log only the sung reps), or "exit" (nothing was ever sung).
 */
export function unsungRepAction(
  unsungStreak: number,
  sungRepCount: number,
): "continue" | "finish" | "exit" {
  if (unsungStreak < MAX_UNSUNG_REPS) return "continue";
  return sungRepCount > 0 ? "finish" : "exit";
}

/**
 * Seconds of practice to log, ending at the last scored rep. Both timestamps
 * must come from the active practice clock: hidden time and the silent tail
 * after the final sung rep must never be billed as singing.
 */
export function practicedDurationSec(
  sessionStart: number,
  lastScoredAt: number | null,
): number {
  return Math.max(
    1,
    Math.round(((lastScoredAt ?? sessionStart) - sessionStart) / 1000),
  );
}

/**
 * Whether the endless walk has used up today's free minutes at a rep boundary:
 * `leftSec` is what was left when the exercise started (Infinity on Pro), and
 * the practice billed so far is what finalize would log now. The walk never
 * ends on its own, so a free singer who starts it with a minute left would
 * otherwise sing on without limit; the cap rule (lib/free-cap.ts) is never
 * mid-rep, so it is asked only as a rep closes.
 */
export function walkCapReached(leftSec: number, lastScoredActiveMs: number | null): boolean {
  if (!Number.isFinite(leftSec)) return false;
  if (lastScoredActiveMs === null) return false;
  return practicedDurationSec(0, lastScoredActiveMs) >= leftSec;
}

/**
 * How long, in ms, a note has to be sung before the live readout gives it a
 * number: the scoop into a note is not where the voice is.
 */
export const READOUT_SETTLE_MS = 150;

/**
 * The live readout's cents for one frame: the offset from the guide's note
 * (`referenceMidi`, referenceMidiAt) averaged over the last CENTRE_WINDOW_MS
 * on this note (lib/audio/centred-pitch trackOffset), as the pitch meter
 * and /studio read a voice, so an in-tune vibrato reads near 0 instead of
 * swinging from -20 to +43 every cycle. `key` names the note (rep and
 * segment) and starts the window over when it changes, as does a gap in the
 * voice. Null, read as a dash, between notes, when unvoiced, and for the
 * first READOUT_SETTLE_MS of each note.
 */
export function centredReadoutCents(
  centre: OffsetCentre,
  key: string,
  tMs: number,
  sungMidi: number | null,
  referenceMidi: number | null,
): number | null {
  const off = sungMidi !== null && referenceMidi !== null ? (sungMidi - referenceMidi) * 100 : null;
  const c = trackOffset(centre, key, tMs, off);
  return c && c.sungMs >= READOUT_SETTLE_MS ? Math.round(c.cents) : null;
}

/**
 * The live "how far off" readout. Null cents (no voice, or the cursor between
 * two notes, where there is nothing to be off from) is a dash, never 0, which
 * reads as perfect. Under a semitone it is cents; from a semitone up it is
 * whole semitones and the way to move, since "+411" means nothing at arm's
 * length.
 */
export function centsReadout(cents: number | null): {
  label: string;
  value: string;
  unit: string;
  hint: string | null;
} {
  if (cents === null) return { label: "Cents off", value: "—", unit: "", hint: null };
  if (Math.abs(cents) < 100) {
    return { label: "Cents off", value: `${cents > 0 ? "+" : ""}${cents}`, unit: "¢", hint: null };
  }
  const st = Math.round(Math.abs(cents) / 100);
  return {
    label: "Off by",
    value: String(st),
    unit: `${st === 1 ? "semitone" : "semitones"} ${cents > 0 ? "high" : "low"}`,
    hint: cents > 0 ? "Sing lower" : "Sing higher",
  };
}

/**
 * Height in the ladder as 0..100: the bottom rung reads 0, the top reads 100.
 * A one-rung ladder has no height to travel, so it stays at 0 rather than
 * reporting a permanent 100 on an exercise that never completes.
 */
export function ladderHeightPct(ladderIndex: number, rungs: number): number {
  if (rungs <= 1) return 0;
  return (ladderIndex / (rungs - 1)) * 100;
}

/** A frame is scorable when it has a pitch, is loud enough to be a voice, and is recent (a hidden tab leaves stale frames). */
export function isScorableFrame(
  frame: { freq: number | null; volume: number; t: number },
  now: number,
): boolean {
  return (
    frame.freq !== null &&
    frame.volume >= MIN_VOLUME &&
    isFrameFresh(frame.t, now)
  );
}

/**
 * Whether the rep at `repIndex` was reached by climbing. `LadderStep.ascending`
 * answers a different question — where the walk heads *after* this rep — so
 * using it as a label would call the top rung "Descending" while it is still
 * being sung. Compare against the previous rep instead; rep 0 starts the climb,
 * and a one-rung ladder that never travels keeps that same starting label.
 */
export function repAscending(roots: number[], repIndex: number): boolean {
  if (repIndex <= 0) return true;
  return ladderWalk(roots, repIndex).index >= ladderWalk(roots, repIndex - 1).index;
}

/** The root rep `repIndex` sings and its rung: a bounded "down" step walks descentWalk (never turns), everything else ladderWalk's triangle. */
export function walkRep(
  roots: number[],
  repIndex: number,
  { down, bounded }: { down: boolean; bounded: boolean },
): { root: number; index: number; climbing: boolean } {
  if (down && bounded) {
    const { root, index } = descentWalk(roots, repIndex);
    return { root, index, climbing: false };
  }
  const { root, index } = ladderWalk(roots, repIndex);
  const up = repAscending(roots, repIndex);
  return { root, index, climbing: down ? !up : up };
}

/**
 * Whether a rep counts any octave of its targets. Without a saved range every
 * ladder is fitted to NOMINAL_RANGE, a placeholder span, so a higher voice
 * singing it an octave up is singing it right, and the lane draws her voice in
 * the octave she is matching. With a saved range the ladder is fitted to the
 * singer, and the octave is part of the target.
 */
export function scoresEitherOctave(range: VocalRange): boolean {
  return range.lowMidi === undefined || range.highMidi === undefined;
}

/**
 * Shown beside the root while either octave counts. The root is printed in
 * the nominal ladder's octave (C#3, say), and a higher voice reading it
 * should know her own octave is the right answer, not a note to reach down for.
 */
export const ANY_OCTAVE_NOTE = "Any octave counts";

/**
 * What a routine tells the player about the step it is running. With bounds
 * the step completes itself after `reps` reps, sung or skipped, and the header
 * counts reps instead of ladder height; the runner owns the session, so the
 * Exit button goes away and End becomes "Finish step". Without bounds the
 * exercise is the endless walk a plain deep link still opens.
 */
export interface ExerciseBounds {
  reps: number;
  stepIndex: number;
  stepCount: number;
  /**
   * A set rep count on one exercise outside any routine, such as a program
   * row's `?exercise=<id>&reps=<n>` link. It still finishes itself after
   * `reps`, but the header names the reps rather than "Step 1 of 1", and End
   * stays End.
   */
  standalone?: boolean;
  /**
   * The header's step line in place of "Step N of M": a routine's warm-in
   * (warmInStep) is not one of its numbered steps.
   */
  label?: string;
}

export function ExercisePlayer({
  ex,
  pitch,
  range,
  bounds,
  initialTempo = 1,
  onFinish,
  onExit,
}: {
  ex: WarmupExercise;
  pitch: UsePitchResult;
  range: VocalRange;
  bounds?: ExerciseBounds;
  initialTempo?: (typeof TEMPOS)[number];
  onFinish: (summary: SessionSummaryData) => void;
  /**
   * Leaving with nothing to report. "silent" when the player ended itself
   * because it heard nothing for MAX_UNSUNG_REPS reps, so the room can say
   * why the exercise closed instead of dropping the singer back on its home
   * as if they had pressed End.
   */
  onExit: (reason?: "silent") => void;
}) {
  // A "down" exercise walks the same band from the top: Singeo's raspberries
  // and hoo start high and drop a half-step a rep, and the walk's triangle
  // wave handles a reversed ladder without knowing it was reversed.
  const roots = useMemo(() => {
    const band = computeRootLadder(ex, range.lowMidi, range.highMidi);
    return ex.ladder === "down" ? [...band].reverse() : band;
  }, [ex, range.lowMidi, range.highMidi]);
  // A routine step on a "down" ladder heads down and stays down (walkRep).
  const descends = ex.ladder === "down";
  const bounded = bounds !== undefined;
  // Inside a routine: the labels speak of steps. A standalone set count does not.
  const inRoutine = bounded && !bounds.standalone;
  const endLabel = inRoutine ? ROUTINE_LABELS.finishStep : "End";
  const stepLine = !bounds
    ? null
    : (bounds.label ??
      (bounds.standalone
        ? `${bounds.reps} ${bounds.reps === 1 ? "rep" : "reps"}`
        : `Step ${bounds.stepIndex + 1} of ${bounds.stepCount}`));
  const eitherOctave = scoresEitherOctave(range);

  const { mode, guidePct, click } = useWarmupPrefs();
  const guideSliderId = useId();

  const [repIndex, setRepIndex] = useState(0);
  const [tempo, setTempo] = useState<(typeof TEMPOS)[number]>(initialTempo);
  const [transpose, setTranspose] = useState(0);
  const [stage, setStage] = useState<Stage>("lead");
  const [results, setResults] = useState<RepResult[]>([]);
  // The last rep that closed: "silent" shows the no-sound pill, "scored" the
  // score pill. Rendered in place while the next rep is already running, so
  // the ladder never stops to grade anyone.
  const [lastOutcome, setLastOutcome] = useState<"scored" | "silent" | null>(null);
  // A vibrato drill's reading of the last hold, shown beside its score.
  const [lastVibrato, setLastVibrato] = useState<VibratoReading | null>(null);
  const [cursorSec, setCursorSec] = useState<number | null>(null);
  const [hitSec, setHitSec] = useState<number[]>([]);
  const [trace, setTrace] = useState<TracePoint[]>([]);
  const [liveMidiFloat, setLiveMidiFloat] = useState<number | null>(null);
  /** The live readout's centred cents (centredReadoutCents), null for a dash. */
  const [currentCents, setCurrentCents] = useState<number | null>(null);
  const readoutCentreRef = useRef(createOffsetCentre());
  // Which count-in beat is sounding, 1-based; 0 outside the lead stage. The
  // wait before a scored window used to be silent and invisible, which is what
  // made it feel arbitrary — now it is drawn as beats filling.
  const [leadBeat, setLeadBeat] = useState(0);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const adjustId = useId();

  // The direction that produced this rep, not the one the walk turns to next.
  const { index: ladderIndex, root: walkRoot } = walkRep(roots, repIndex, { down: descends, bounded });
  const currentRoot = Math.max(24, Math.min(96, walkRoot + transpose));
  const { segs, totalSec } = useMemo(
    () => buildSegments(ex, currentRoot, tempo),
    [ex, currentRoot, tempo],
  );
  const lastResult = results[results.length - 1] ?? null;

  // The loop's working set. The rAF tick must see the rep that is actually
  // scheduled on the audio clock, not whatever render last committed, so
  // everything it reads lives in refs that scheduleRep writes synchronously.
  const planRef = useRef<RepPlan | null>(null);
  const scorerRef = useRef<RepScorer | null>(null);
  // The current hold's f0 trace, for a vibrato drill. Filled only while the
  // scored window is open, so the teach pass and the count-in never reach it.
  const f0Ref = useRef(createF0Recorder());
  const groupRef = useRef<ToneGroup | null>(null);
  // The gain node the governed guide pass plays through, so the slider is
  // live mid-rep: the pass is scheduled at full gain and this node carries
  // the level, the way the songs mixer's guidePct works.
  const guideGainRef = useRef<GainNode | null>(null);
  // Whether this rep's governed pass was scheduled (the level was above Off
  // as it was laid out), what of it was heard this rep, and what was heard
  // across the scored reps: the summary says what the score measured from
  // these, not from the slider as it stands at End.
  const guideScheduledRef = useRef(false);
  const repGuideRef = useRef<GuideTrace>(EMPTY_GUIDE_TRACE);
  const sessionGuideRef = useRef<GuideTrace>(EMPTY_GUIDE_TRACE);
  const modeRef = useRef<WarmupMode>(mode);
  const guidePctRef = useRef(guidePct);
  const clickRef = useRef(click);
  const patternSecRef = useRef(0);
  // The scheduled rep's segments, and the last target the lane folded the
  // voice toward, for drawing an either-octave take where it is scored.
  const segsRef = useRef<Segment[]>([]);
  const foldTargetRef = useRef(48);
  // The octave the voice was last drawn in, and when: the lane holds it
  // rather than flipping between two equally near ones (./voice-fold).
  const foldRef = useRef<{ shift: number | null; heardAt: number }>({ shift: null, heardAt: 0 });
  const noteDurRef = useRef(0.55);
  const leadBeatRef = useRef(0);
  const rootRef = useRef(48);
  const repIndexRef = useRef(0);
  const tempoRef = useRef<(typeof TEMPOS)[number]>(initialTempo);
  const transposeRef = useRef(0);
  const resultsRef = useRef<RepResult[]>([]);
  const traceRef = useRef<TracePoint[]>([]);
  const stageRef = useRef<Stage>("lead");
  const lagsRef = useRef({ pitchLag: 0, outputLag: 0, scoreLag: 0 });
  const unsungRepsRef = useRef(0);
  const lastScoredActiveMsRef = useRef<number | null>(null);
  // Today's free seconds as they stood when the exercise opened: nothing logs
  // until it ends, so the live value is that, or Infinity once Pro arrives.
  const cap = useFreeCap();
  const capLeftRef = useRef(cap.leftSec);
  useEffect(() => {
    capLeftRef.current = cap.leftSec;
  }, [cap.leftSec]);
  const [practiceClock] = useState(() => createPracticeClock());
  const lastTickRef = useRef(0);
  const rafRef = useRef(0);
  // Set once the session has handed off (finish, exit, or unmount): the loop
  // stops scheduling and every handler becomes a no-op.
  const finishedRef = useRef(false);

  // The handlers below write these refs synchronously before touching the
  // store, so the loop never waits a render for a control change; this effect
  // only catches a preference changed somewhere else (another tab).
  useEffect(() => {
    modeRef.current = mode;
    guidePctRef.current = guidePct;
    clickRef.current = click;
  }, [mode, guidePct, click]);
  function finalize(finalResults: RepResult[], opts: { capStopped?: boolean } = {}) {
    const avgScore = repAvgScore(finalResults);
    const best = bestRep(finalResults);
    const durationSec = practicedDurationSec(0, lastScoredActiveMsRef.current);
    const log = logSession({
      type: "warmup",
      durationSec,
      score: avgScore,
      detail: ex.title,
      // Fixed at the first scored rep, so one session is one mode is one score.
      mode: modeRef.current,
      // The ladder sings the same shape at rising roots, so one exercise
      // covers many notes — fold every rep into a single per-note tally.
      notes: tallyFromScores(
        finalResults.flatMap((rep) => (rep.skipped ? [] : (rep.notes ?? []))),
      ),
    });
    const guide = guideHeard(sessionGuideRef.current);
    onFinish({
      ex,
      results: finalResults,
      avgScore,
      best,
      xpGained: log.xpGained,
      newAchievements: log.newAchievements,
      mode: modeRef.current,
      ...(guide ? { guide } : {}),
      ...(opts.capStopped ? { capStopped: true } : {}),
    });
  }

  /**
   * Put rep `repIdx` on the audio clock starting at `t0`: cancel whatever the
   * previous rep still had scheduled, lay the plan out, and schedule its
   * sounds into a fresh cancellable group — the teach pass when the plan has
   * one, the count-in clicks, and the under-voice guide for sing-along.
   */
  function scheduleRep(repIdx: number, t0: number, opts?: { teach?: boolean }) {
    groupRef.current?.cancel();
    const ladderRoot = walkRep(roots, repIdx, { down: descends, bounded }).root;
    const root = Math.max(24, Math.min(96, ladderRoot + transposeRef.current));
    const { segs, totalSec, noteDur } = buildSegments(ex, root, tempoRef.current);
    const plan = planRep({
      mode: modeRef.current,
      // A forced teach replays the guide-alone pass without moving the walk:
      // rep 0 is the one index every mode teaches at.
      repIndex: opts?.teach ? 0 : repIdx,
      t0,
      patternSec: totalSec,
      noteDur,
    });

    const group = createToneGroup();
    const now = audioNow();
    // The level the slider governs plays through its own gain node, scheduled
    // at full gain, so dragging the slider mid-rep is heard mid-rep. In
    // sing-along that is the under-voice pass and the teach pass stays at
    // full (a reference should be audible); in call-and-response it is the
    // reference itself, which is the only guide that mode has.
    const guideNode = getAudioContext().createGain();
    guideNode.gain.value = guidePctRef.current / 100;
    guideNode.connect(group.node);
    guideGainRef.current = guideNode;

    if (plan.guideAt !== null) {
      const governed = modeRef.current === "call-response";
      if (!governed || guidePctRef.current > 0) {
        playGuide(ex, root, tempoRef.current, {
          at: plan.t0 + plan.guideAt - now,
          gain: GUIDE_MAX_GAIN,
          out: governed ? guideNode : group.node,
        });
      }
    }
    if (clickRef.current) {
      clickTimes(plan, noteDur).forEach((time, i) => clickAt(time, i === 0, group.node));
    }
    if (plan.guideUnderVoice && guidePctRef.current > 0) {
      playGuide(ex, root, tempoRef.current, {
        at: plan.t0 + plan.singAt - now,
        gain: GUIDE_MAX_GAIN,
        out: guideNode,
      });
    }
    // The governed pass, as scheduled just above: under the voice in
    // sing-along, the reference itself in call-and-response.
    guideScheduledRef.current =
      guidePctRef.current > 0 && (plan.guideUnderVoice || plan.guideAt !== null);
    repGuideRef.current = EMPTY_GUIDE_TRACE;

    planRef.current = plan;
    groupRef.current = group;
    scorerRef.current = eitherOctave
      ? createRepScorer(segs, { octaveAgnostic: true })
      : createRepScorer(segs);
    segsRef.current = segs;
    foldTargetRef.current = segs[0]?.startMidi ?? root;
    foldRef.current = { shift: null, heardAt: 0 };
    f0Ref.current.reset();
    patternSecRef.current = totalSec;
    noteDurRef.current = noteDur;
    rootRef.current = root;
    repIndexRef.current = repIdx;
    traceRef.current = [];
    setRepIndex(repIdx);
    setTrace([]);
    setHitSec(segs.map(() => 0));
    setCursorSec(null);
  }

  /** In a routine, whether this step has used every rep it was given. */
  function stepComplete(): boolean {
    return bounds !== undefined && resultsRef.current.length >= bounds.reps;
  }

  /** Close the rep whose window just ended, then keep walking. */
  function closeRep() {
    const plan = planRef.current;
    const scorer = scorerRef.current;
    if (!plan || !scorer) return;

    const res = scorer.result(rootRef.current);
    if (res === null) {
      // Not one voiced frame all window: nobody sang this rep. Recording it
      // would fold a 0 into the logged average, and the walk never stops on
      // its own — so record nothing and end the session once the silence
      // stops looking like a breath.
      unsungRepsRef.current += 1;
      const action = unsungRepAction(unsungRepsRef.current, sungReps(resultsRef.current).length);
      if (action === "finish") {
        finishedRef.current = true;
        groupRef.current?.cancel();
        finalize(resultsRef.current);
        return;
      }
      if (action === "exit") {
        finishedRef.current = true;
        groupRef.current?.cancel();
        onExit("silent");
        return;
      }
      setLastOutcome("silent");
    } else {
      unsungRepsRef.current = 0;
      sessionGuideRef.current = mergeGuide(sessionGuideRef.current, repGuideRef.current);
      lastScoredActiveMsRef.current = practiceClock.elapsedMs();
      resultsRef.current = [...resultsRef.current, res];
      setResults(resultsRef.current);
      setLastOutcome("scored");
      if (ex.vibrato) {
        setLastVibrato(
          readVibrato(f0Ref.current.frames(), ex.vibrato, {
            windowSec: PITCH_FFT_SIZE / getAudioContext().sampleRate,
          }),
        );
      }
    }
    // The endless walk on the free plan ends itself once the reps sung so far
    // use up today's free minutes, at this rep boundary, never mid-rep. A
    // bounded run is sized before it starts (a routine checks between steps).
    if (!bounded && walkCapReached(capLeftRef.current, lastScoredActiveMsRef.current)) {
      finishedRef.current = true;
      groupRef.current?.cancel();
      finalize(resultsRef.current, { capStopped: true });
      return;
    }
    // A bounded step ends itself: the routine, not the singer, decides when
    // this exercise is done. At least one rep was sung to get here.
    if (stepComplete()) {
      finishedRef.current = true;
      groupRef.current?.cancel();
      finalize(resultsRef.current);
      return;
    }
    scheduleRep(repIndexRef.current + 1, plan.t0 + plan.repDur);
  }

  // The one loop. Reps chain edge to edge on the audio clock; the tick derives
  // the stage from where the clock sits in the current plan, draws the lane
  // where the singer *hears* the guide, and feeds the scorer the pattern
  // position the frame in hand actually describes.
  useEffect(() => {
    finishedRef.current = false;
    if (document.visibilityState !== "hidden") practiceClock.resume();
    lagsRef.current = liveLags(getAudioContext().sampleRate, PITCH_FFT_SIZE);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- seeds the rep whose audio the effect just scheduled, same as the old listen effect
    scheduleRep(0, audioNow() + SCHEDULE_LEAD_SEC);
    lastTickRef.current = performance.now();

    const tick = () => {
      if (finishedRef.current) return;
      const plan = planRef.current;
      const scorer = scorerRef.current;
      if (!plan || !scorer) return;

      const nowPerf = performance.now();
      // Shared cap, not a local one: a hidden tab stops rAF while the wall
      // clock keeps running, so the first frame back would otherwise carry the
      // whole absence. See lib/audio/frame-clock.
      const dt = frameDelta(nowPerf, lastTickRef.current) / 1000;
      lastTickRef.current = nowPerf;
      const elapsed = audioNow() - plan.t0;
      const { outputLag, scoreLag } = lagsRef.current;
      const patternSec = patternSecRef.current;

      const stageNow: Stage =
        elapsed >= plan.singAt
          ? "sing"
          : plan.guideAt !== null && elapsed < plan.leadAt
            ? "teach"
            : "lead";
      // What of the governed guide this frame let the singer hear.
      const guideAudible = governedGuideAudible({
        underVoice: plan.guideUnderVoice,
        stage: stageNow,
        scheduled: guideScheduledRef.current,
        pct: guidePctRef.current,
      });
      if (guideAudible !== null) repGuideRef.current = traceGuide(repGuideRef.current, guideAudible);

      if (stageNow !== stageRef.current) {
        stageRef.current = stageNow;
        setStage(stageNow);
        if (stageNow !== "lead" && leadBeatRef.current !== 0) {
          leadBeatRef.current = 0;
          setLeadBeat(0);
        }
      }

      const frame = pitch.latest.current;
      const scorable = isScorableFrame(frame, nowPerf);
      const sungMidi = scorable && frame.freq !== null ? freqToMidiFloat(frame.freq) : null;

      if (stageNow === "sing") {
        // Drawn where the guide is heard; scored where the voice actually was.
        // The two corrections differ by the pitch-report lag, and neither is
        // the raw clock — see lib/audio/latency.
        const drawSec = Math.min(patternSec, Math.max(0, elapsed - plan.singAt - outputLag));
        // When either octave counts, draw the voice in the octave the scorer
        // credits it to: the octave leading the rep once one leads
        // (RepScorer.octaveShift), so a top note dropped an octave is drawn
        // where it was sung; before that, folded toward the target (in a
        // gap, toward the last target), holding the octave last drawn.
        let midiFloat = sungMidi;
        if (eitherOctave && sungMidi !== null) {
          const target = targetMidiAt(segsRef.current, drawSec);
          if (target !== null) foldTargetRef.current = target;
          const fold = foldRef.current;
          const held = nowPerf - fold.heardAt <= FOLD_SILENCE_MS ? fold.shift : null;
          const shift = scorer.octaveShift ?? stickyFold(sungMidi, foldTargetRef.current, held);
          // Redrawn in another octave, the voice is a new offset from the note.
          // Averaged with the old one, a line drawn 7 high and then 5 low read
          // "1 semitone low", so the readout starts over with the line.
          if (fold.shift !== null && fold.shift !== shift) {
            readoutCentreRef.current = createOffsetCentre();
          }
          foldRef.current = { shift, heardAt: nowPerf };
          midiFloat = sungMidi - 12 * shift;
        }
        setCursorSec(drawSec);
        setLiveMidiFloat(midiFloat);
        // Measured the way the scorer measures it: a glide against its ramp
        // window, not one instant of the ramp, so an eased siren that scores
        // well does not read hundreds of cents off on the way. Between two
        // notes there is no reference, and the readout says so: the live
        // pitch measured against itself used to read 0, "perfect", there.
        setCurrentCents(
          centredReadoutCents(
            readoutCentreRef.current,
            `${repIndexRef.current}:${segmentIndexAt(segsRef.current, drawSec)}`,
            nowPerf,
            midiFloat,
            midiFloat !== null ? referenceMidiAt(segsRef.current, drawSec, midiFloat) : null,
          ),
        );
        scorer.feed(
          elapsed - plan.singAt - scoreLag,
          scorable && frame.freq !== null ? frame.freq : null,
          dt,
        );
        traceRef.current = [...traceRef.current, { t: drawSec, midi: midiFloat }].slice(-260);
        // Stamped with the pitch frame's own time, not this tick's: vibrato is
        // read off the spacing of the frames. A frame already seen is dropped
        // by its timestamp, and one the scorer would refuse counts as unvoiced.
        if (ex.vibrato && frame.t > 0) {
          f0Ref.current.push(frame.t, scorable ? frame.freq : null);
        }
        setTrace(traceRef.current);
        setHitSec(scorer.hitSec());
      } else if (stageNow === "teach") {
        setCursorSec(Math.min(patternSec, Math.max(0, elapsed - outputLag)));
        setLiveMidiFloat(null);
        setCurrentCents(null);
      } else {
        setCursorSec(null);
        setLiveMidiFloat(null);
        setCurrentCents(null);
        // The beat that is sounding now, from the same arithmetic clickTimes
        // schedules with, so the dots and the clicks cannot drift apart.
        const beatLen = leadSec(noteDurRef.current) / COUNT_IN_CLICKS;
        const beat = Math.min(
          COUNT_IN_CLICKS,
          Math.max(0, Math.floor((elapsed - plan.leadAt) / beatLen) + 1),
        );
        if (beat !== leadBeatRef.current) {
          leadBeatRef.current = beat;
          setLeadBeat(beat);
        }
      }

      if (elapsed >= plan.repDur) {
        closeRep();
        if (finishedRef.current) return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);

    // A hidden tab must go quiet and stall cleanly: rAF stops on its own, but
    // the tone group would keep playing whatever was already scheduled — one
    // full guide melody, out loud, to an empty room. Cancel it, and rebuild
    // the current rep from the clock when the singer comes back.
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        practiceClock.pause();
        groupRef.current?.cancel();
        cancelAnimationFrame(rafRef.current);
      } else if (!finishedRef.current) {
        practiceClock.resume();
        lastTickRef.current = performance.now();
        scheduleRep(repIndexRef.current, audioNow() + SCHEDULE_LEAD_SEC);
        rafRef.current = requestAnimationFrame(tick);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      finishedRef.current = true;
      practiceClock.pause();
      document.removeEventListener("visibilitychange", onVisibility);
      cancelAnimationFrame(rafRef.current);
      groupRef.current?.cancel();
    };
    // Everything the loop reads lives in refs precisely so this runs once per
    // exercise: reps chain inside the loop, and control changes reschedule
    // through scheduleRep rather than by re-running the effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ex]);

  /** Cancel the current rep's sounds and rebuild it from the clock. */
  function restartCurrentRep(opts?: { teach?: boolean }) {
    if (finishedRef.current) return;
    scheduleRep(repIndexRef.current, audioNow() + SCHEDULE_LEAD_SEC, opts);
  }

  function skipRep() {
    if (finishedRef.current) return;
    // A skipped rung is an abstention: recorded so the summary can list it,
    // never scored. Tapping skip is a sign of life, so the silence streak
    // starts over.
    groupRef.current?.cancel();
    unsungRepsRef.current = 0;
    const result: RepResult = { root: rootRef.current, score: 0, avgCentsErr: 0, skipped: true };
    resultsRef.current = [...resultsRef.current, result];
    setResults(resultsRef.current);
    setLastOutcome("scored");
    if (stepComplete()) {
      finishedRef.current = true;
      cancelAnimationFrame(rafRef.current);
      // Skips are abstentions: a step of nothing but skips is not a session.
      if (sungReps(resultsRef.current).length === 0) onExit();
      else finalize(resultsRef.current);
      return;
    }
    scheduleRep(repIndexRef.current + 1, audioNow() + SCHEDULE_LEAD_SEC);
  }

  function endExercise() {
    if (finishedRef.current) return;
    finishedRef.current = true;
    groupRef.current?.cancel();
    cancelAnimationFrame(rafRef.current);
    // Skips are abstentions, so a session of nothing but skips has nothing to
    // report: logging it would write a 0% warmup for singing that never
    // happened, the same way an abandoned tab used to.
    if (sungReps(resultsRef.current).length === 0) {
      onExit();
    } else {
      finalize(resultsRef.current);
    }
  }

  function changeTempo(tv: (typeof TEMPOS)[number]) {
    tempoRef.current = tv;
    setTempo(tv);
    restartCurrentRep();
  }

  function nudgeTranspose(delta: number) {
    // ±12 matches the songs room's clamp.
    const next = Math.max(-MAX_TRANSPOSE, Math.min(MAX_TRANSPOSE, transposeRef.current + delta));
    if (next === transposeRef.current) return;
    transposeRef.current = next;
    setTranspose(next);
    restartCurrentRep();
  }

  // The mode is what separates the two scoring rulers, so it locks the moment
  // a rep has been scored: one session is one mode is one score.
  const modeLocked = sungReps(results).length > 0;

  function changeMode(next: WarmupMode) {
    if (finishedRef.current || modeLocked || next === modeRef.current) return;
    modeRef.current = next;
    setWarmupMode(next);
    restartCurrentRep();
  }

  function changeGuidePct(pct: number) {
    guidePctRef.current = pct;
    setGuidePct(pct);
    // Level is monitoring, not scoring, so it moves mid-rep: the governed pass
    // is scheduled at full gain through this node precisely so the slider can
    // reach a rep that is already sounding.
    guideGainRef.current?.gain.setTargetAtTime(pct / 100, audioNow(), 0.03);
  }

  function toggleClick() {
    const next = !clickRef.current;
    clickRef.current = next;
    setClick(next);
  }

  const singing = stage === "sing";

  // Everything both views read, derived once. The session view is a different
  // room, not a different exercise: it must never compute a rep count, a
  // progress figure or a stage word its own way.
  const progressPct = bounds
    ? (results.length / bounds.reps) * 100
    : ladderHeightPct(ladderIndex, roots.length);
  const repLabel = bounds
    ? `Rep ${Math.min(results.length + 1, bounds.reps)} of ${bounds.reps}`
    : `Rep ${repIndex + 1}`;
  const readout = centsReadout(currentCents);
  const stageWord = singing ? "Sing" : stage === "teach" ? "Listen" : "Breathe";
  // Only beside a sung rep: a skip or a silent window has no hold to read.
  const vibratoReading =
    ex.vibrato && lastOutcome === "scored" && lastResult && !lastResult.skipped
      ? lastVibrato
      : null;

  const segGroup =
    "flex items-center gap-1 rounded-2xl border border-[var(--s-line)] bg-[var(--s-bg)] p-1";
  const segItem = (on: boolean) =>
    `min-h-[44px] rounded-xl px-3 font-mono text-xs transition-colors disabled:opacity-40 ${SESSION_FOCUS} ${
      on
        ? "bg-[var(--s-over)] text-[var(--s-ink)]"
        : "text-[var(--s-mut)] hover:text-[var(--s-ink)]"
    }`;

  const panelLabel =
    "font-mono text-xs uppercase tracking-[0.08em] text-[var(--s-mut)]";

  const sessionBottom = (
    <div className="space-y-3">
      {adjustOpen && (
        <div
          id={adjustId}
          // Scrolls inside itself on a phone on its side, where the whole
          // panel is taller than the screen and the shell never scrolls. Held low
          // enough there that the lane being adjusted stays in view; the root is
          // already in the header.
          className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl border border-[var(--s-line)] bg-[var(--s-bg)] p-3 [@media(max-height:500px)]:max-h-[30dvh] [@media(max-height:500px)]:overflow-y-auto"
        >
          <p className="basis-full text-sm text-[var(--s-mut)] [@media(max-height:500px)]:hidden">
            Root {midiToLabel(currentRoot)}
            {eitherOctave && `. ${ANY_OCTAVE_NOTE}.`}
          </p>
          <div
            className={segGroup}
            title={
              modeLocked
                ? "The mode is fixed once a rep has been scored, so one session is one score. End the exercise to switch."
                : undefined
            }
          >
            {(Object.keys(MODE_LABELS) as WarmupMode[]).map((m) => (
              <button
                key={m}
                type="button"
                disabled={modeLocked}
                onClick={() => changeMode(m)}
                aria-pressed={mode === m}
                className={segItem(mode === m)}
              >
                {MODE_LABELS[m]}
              </button>
            ))}
          </div>

          <div className="flex min-w-[220px] flex-1 items-center gap-3">
            <label htmlFor={guideSliderId} className={`shrink-0 ${panelLabel}`}>
              {mode === "call-response" ? "Reference" : "Guide"}
            </label>
            <input
              id={guideSliderId}
              type="range"
              min={0}
              max={100}
              step={5}
              value={guidePct}
              aria-valuetext={guidePct === 0 ? "Off" : `${guidePct} percent`}
              onChange={(e) => changeGuidePct(Number(e.target.value))}
              className={`min-w-0 flex-1 cursor-pointer accent-[var(--s-ok)] ${SESSION_FOCUS}`}
            />
            <span className="tabular w-9 shrink-0 text-right font-mono text-xs text-[var(--s-mut)]">
              {guidePct === 0 ? "Off" : `${guidePct}%`}
            </span>
          </div>

          <button
            type="button"
            onClick={toggleClick}
            aria-pressed={click}
            title="Count-in clicks before every scored window"
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl border border-[var(--s-line2)] px-3 font-mono text-xs transition-colors ${SESSION_FOCUS} ${
              click
                ? "bg-[var(--s-over)] text-[var(--s-ink)]"
                : "text-[var(--s-mut)] hover:text-[var(--s-ink)]"
            }`}
          >
            <IconMetronome /> Click
          </button>

          <div className={segGroup}>
            <button
              type="button"
              aria-label="Transpose down a semitone"
              onClick={() => nudgeTranspose(-1)}
              className={`flex h-11 w-11 items-center justify-center rounded-xl text-[var(--s-mut)] transition-colors hover:text-[var(--s-ink)] ${SESSION_FOCUS}`}
            >
              <IconMinus />
            </button>
            <span className="tabular px-1 font-mono text-xs text-[var(--s-mut)]">
              Transpose{transpose !== 0 ? ` ${transpose > 0 ? "+" : ""}${transpose}` : ""}
            </span>
            <button
              type="button"
              aria-label="Transpose up a semitone"
              onClick={() => nudgeTranspose(1)}
              className={`flex h-11 w-11 items-center justify-center rounded-xl text-[var(--s-mut)] transition-colors hover:text-[var(--s-ink)] ${SESSION_FOCUS}`}
            >
              <IconPlus />
            </button>
          </div>

          <div className={segGroup}>
            {TEMPOS.map((tv) => (
              <button
                key={tv}
                type="button"
                onClick={() => changeTempo(tv)}
                aria-pressed={tempo === tv}
                className={segItem(tempo === tv)}
              >
                {tv}×
              </button>
            ))}
          </div>
        </div>
      )}

      {/* The labels are read at arm's length, so they are 12px here, set
          close enough that the four still fit one row at 375px. On a phone on
          its side the bar is one 44px row, icon beside label: stacked, it took
          a quarter of the screen from the lane above it. */}
      <div className="flex items-center gap-2 [&_button]:px-2 sm:[&_button]:px-3 [&_button>span:last-child]:text-xs [&_button>span:last-child]:tracking-normal [@media(max-height:500px)]:-my-1 [@media(max-height:500px)]:[&_button]:flex-row [@media(max-height:500px)]:[&_button]:gap-2 [@media(max-height:500px)]:[&_button]:py-0 [@media(max-height:500px)]:[&_button]:px-3">
        <SessionButton
          label="Reference"
          onClick={() => restartCurrentRep({ teach: true })}
        >
          {/* 14px is the icon size for a page button; this strip is read and
              hit at arm's length, so every glyph in it steps up to 20. */}
          <IconPlay className="h-5 w-5" />
        </SessionButton>
        <SessionButton label="Skip rep" onClick={skipRep}>
          <IconSkip className="h-5 w-5" />
        </SessionButton>
        <SessionButton
          label="Adjust"
          onClick={() => setAdjustOpen((o) => !o)}
          pressed={adjustOpen}
          expanded={adjustOpen}
          controls={adjustId}
        >
          <IconChevron
            className={`h-5 w-5 transition-transform ${adjustOpen ? "rotate-180" : ""}`}
          />
        </SessionButton>
        <span className="flex-1" />
        <SessionButton
          label={endLabel}
          onClick={endExercise}
          tone="danger"
        >
          <IconStop className="h-5 w-5" />
        </SessionButton>
      </div>
    </div>
  );

  const sessionView = (
    <SessionShell
      title={ex.title}
      subtitle={stepLine ?? "Endless ladder"}
      progress={progressPct}
      onClose={endExercise}
      closeLabel={inRoutine ? ROUTINE_LABELS.finishStep : "Exit exercise"}
      topRight={
        <div className="whitespace-nowrap text-right leading-tight">
          <div className="tabular font-mono text-sm text-[var(--s-ink)] max-[374px]:text-xs">{repLabel}</div>
          {/* The octave rule is the same on every rep, so it is said with the
              exercise's description and in Adjust, not beside the count. A
              short screen has no description, so it is said here. */}
          <div className="mt-0.5 font-mono text-xs text-[var(--s-mut)]">
            Root {midiToLabel(currentRoot)}
            {eitherOctave && (
              <span className="hidden [@media(max-height:500px)]:inline"> · {ANY_OCTAVE_NOTE}</span>
            )}
          </div>
        </div>
      }
      bottom={sessionBottom}
    >
      {/*
       * The stage banner. "Listen" and "Sing" is the one state a singer has to
       * read correctly mid-exercise — sing over a teach pass and the rep is
       * wasted — so it is the largest thing on the screen after the highway,
       * in the editorial face, with the studio's blinking dot to mean "this is
       * recording you".
       */}
      <div className="flex shrink-0 items-start justify-between gap-4 px-4 pb-3 [@media(max-height:500px)]:pb-2 sm:px-5">
        <div className="min-w-0">
          <div className="flex min-h-10 items-center gap-3">
            {singing && (
              <span
                aria-hidden="true"
                className="animate-recblink inline-block h-3 w-3 shrink-0 rounded-full bg-[var(--s-rec)]"
              />
            )}
            <p
              aria-live="polite"
              className="font-display text-[clamp(1.75rem,4vw,2.5rem)] leading-none"
            >
              {stageWord}
            </p>
            {stage === "lead" && <CountIn beats={COUNT_IN_CLICKS} beat={leadBeat} />}
          </div>
          {/* Read before the first rep, not during the fifth: from the second
              on, a phone gives the space to the lane. */}
          <p
            className={`mt-2 max-w-md text-sm text-[var(--s-mut)] [@media(max-height:500px)]:hidden ${
              repIndex > 0 ? "max-sm:hidden" : ""
            }`}
          >
            {ex.tip}
            {eitherOctave && ` ${ANY_OCTAVE_NOTE}.`}
          </p>
          {ex.vibrato && (
            <VibratoPanel
              band={ex.vibrato}
              reading={vibratoReading}
              className="mt-3"
              labelClass={panelLabel}
              valueClass="text-[var(--s-ink)]"
              noteClass="text-[var(--s-mut)] [@media(max-height:500px)]:hidden"
            />
          )}
          {pitch.error && (
            <p className="mt-2 font-mono text-xs text-[var(--s-rec)]" role="alert">
              {pitch.error}
            </p>
          )}
        </div>
        <div className="shrink-0 text-right">
          {singing ? (
            // A semitone out or more, what to do comes first, at the size the
            // cents are read at, and how far is the small print. Two lines of
            // the same height either way, so the lane never moves mid-note.
            readout.hint ? (
              <>
                <div className="flex h-8 items-center justify-end gap-1.5 whitespace-nowrap text-2xl leading-none text-[var(--s-ink)]">
                  <DirectionArrow up={currentCents !== null && currentCents < 0} />
                  {readout.hint}
                </div>
                <div className="tabular mt-1 h-5 text-sm leading-5 text-[var(--s-mut)]">
                  {readout.value} {readout.unit}
                </div>
              </>
            ) : (
              <>
                <div className="tabular flex h-8 items-center justify-end font-mono text-[clamp(1.5rem,3.5vw,2rem)] leading-none text-[var(--s-ink)]">
                  {readout.value}
                  {readout.unit && (
                    <span className="ml-1 text-sm text-[var(--s-mut)] sm:text-base">{readout.unit}</span>
                  )}
                </div>
                <div className="mt-1 h-5 text-sm leading-5 text-[var(--s-mut)]">{readout.label}</div>
              </>
            )
          ) : lastOutcome === "silent" ? (
            <SessionPill tone="dim">No sound picked up</SessionPill>
          ) : lastOutcome === "scored" && lastResult ? (
            <SessionPill tone={lastResult.skipped ? "dim" : lastResult.score >= 80 ? "ok" : "amber"}>
              {lastResult.skipped ? "Skipped" : `Rep ${lastResult.score}%`}
            </SessionPill>
          ) : null}
        </div>
      </div>

      <HighwayCanvas
        segs={segs}
        totalSec={totalSec}
        hitSec={hitSec}
        // The count-in parks the pattern at its start, so the first bar sits
        // just right of the line and the singer can see what is coming while
        // they breathe. Null would draw the same frame, but saying 0 is what
        // this view actually means.
        cursorSec={stage === "lead" ? 0 : cursorSec}
        liveMidiFloat={liveMidiFloat}
        trace={trace}
        showLive={singing}
        // The lane takes what is left between the banner and the bar. The shell
        // never scrolls, so any floor here (it was 220px) put the lowest notes
        // under the controls: on a phone on its side, and on a 667px-tall one
        // with Adjust open.
        className="block w-full min-h-0 flex-1"
      />
    </SessionShell>
  );

  return sessionView;
}

/**
 * A vibrato drill's reading of the last hold. Before the first hold it says
 * what will be measured; after, the rate and width and where the rate sits
 * against the band. Both views render it, in their own tokens.
 */
function VibratoPanel({
  band,
  reading,
  className,
  labelClass,
  valueClass,
  noteClass,
}: {
  band: { minHz: number; maxHz: number };
  reading: VibratoReading | null;
  className: string;
  labelClass: string;
  valueClass: string;
  noteClass: string;
}) {
  return (
    <div
      className={className}
      data-testid="vibrato-reading"
      data-vibrato={reading?.kind ?? "pending"}
      data-reason={reading?.kind === "none" ? (reading.reason ?? undefined) : undefined}
      data-rate-hz={reading?.kind === "measured" ? reading.rateHz.toFixed(2) : undefined}
      data-extent-cents={reading?.kind === "measured" ? Math.round(reading.extentCents) : undefined}
      data-in-band={reading?.kind === "measured" ? String(reading.inBand) : undefined}
    >
      <div className={labelClass}>Vibrato · last hold</div>
      <p aria-live="polite" className={`tabular mt-1 font-mono text-lg ${valueClass}`}>
        {reading ? vibratoHeadline(reading) : "—"}
      </p>
      <p className={`mt-1 max-w-md text-xs ${noteClass}`}>
        {reading
          ? vibratoDetail(reading)
          : `After each hold: how fast the pitch wobbled and how wide. Target ${band.minHz}–${band.maxHz} Hz.`}{" "}
        It measures the wobble, not how it sounds.
      </p>
    </div>
  );
}

/** The way to move, drawn so it reads without the words beside it. */
function DirectionArrow({ up }: { up: boolean }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 text-[var(--s-amber)] ${up ? "" : "rotate-180"}`}
    >
      <path d="M12 20V5M5 12l7-7 7 7" />
    </svg>
  );
}

/** The session surface's read-only chip — Pill's shape in the dark tokens. */
function SessionPill({
  children,
  tone,
}: {
  children: React.ReactNode;
  tone: "dim" | "ok" | "amber";
}) {
  const tones = {
    dim: "border-[var(--s-line2)] text-[var(--s-mut)]",
    ok: "border-[var(--s-ok)]/45 text-[var(--s-ok)]",
    amber: "border-[var(--s-amber)]/45 text-[var(--s-amber)]",
  } as const;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-3 py-1 font-mono text-xs whitespace-nowrap ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

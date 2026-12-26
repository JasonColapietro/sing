"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Card, LinkButton, MicGate, PageShell, Pill, SectionLabel } from "@/components/ui";
import { AudioSetup } from "@/components/audio/audio-setup";
import { MicAlert } from "@/components/mic-alert";
import { ProInlineNudge } from "@/components/pro/gate";
import { logSession } from "@/lib/progress";
import { useFlushOnExit } from "@/lib/use-flush-on-exit";
import { focusIfDropped } from "@/lib/audio/mic-focus";
import { useAnalyser, type AnalyserFrame } from "@/lib/audio/use-analyser";
import {
  RING_HI_HZ,
  RING_LO_HZ,
} from "@/lib/audio/spectrum";
import {
  EMPTY_DOSE,
  type DoseState,
  accumulate,
  fmtCycles,
  load as loadDose,
  save as saveDose,
  useDose,
} from "@/lib/audio/vocal-dose";
import { emptyListenLog, listen, takeChunk, takeTail } from "./listen-log";
import { Spectrogram } from "./spectrogram";
import { SpectrogramFigure } from "@/components/figures";
import { Tone } from "./tone";
import { VocalLoad, fmtTime, vocalLoadShowsSample } from "./vocal-load";
import { TONE_SAMPLE } from "./tone";
import { ROUTINE_LABELS } from "@/components/practice/step-intro";

/** Log a practice session for every five minutes of listening. */
const CHUNK_SEC = 5 * 60;
/** Don't log scraps when leaving the page. */
const MIN_FLUSH_SEC = 15;
/** How often the accumulated dose is written to storage while listening. */
const SAVE_EVERY_MS = 10_000;

export default function AnalyzeClient() {
  // The store is the history; `doseRef` is the live total the analysis loop
  // accumulates into between saves, so a frame never goes through React.
  const dose = useDose();
  const doseRef = useRef<DoseState>(EMPTY_DOSE);
  const [xpNote, setXpNote] = useState<string | null>(null);

  const secRef = useRef<HTMLSpanElement | null>(null);
  const cyclesRef = useRef<HTMLSpanElement | null>(null);
  const ringRef = useRef<HTMLSpanElement | null>(null);

  const listenRef = useRef(emptyListenLog());
  /**
   * This run, start to stop: its listening seconds and whether any frame
   * carried a voice. A run of MIN_FLUSH_SEC or more that heard none ends on a
   * line saying why nothing was logged, as the studio's does.
   */
  const runRef = useRef({ sec: 0, heard: false });
  const [silentStop, setSilentStop] = useState(false);
  const sinceSaveRef = useRef(0);
  const noteTimer = useRef<number | undefined>(undefined);

  // localStorage is unreadable during the server render, so the live total
  // seeds from the store after mount.
  useEffect(() => {
    doseRef.current = loadDose();
  }, []);

  /**
   * Called by the analysis loop on every frame. Writes the two live figures
   * straight to the DOM: at 60 fps a setState here would re-render the page
   * sixty times a second to change two strings.
   */
  const onFrame = useCallback((frame: AnalyserFrame, dtSec: number) => {
    listen(listenRef.current, dtSec, frame.f0);
    runRef.current.sec += dtSec;
    if (frame.f0) runRef.current.heard = true;

    const next = accumulate(doseRef.current, {
      day: frame.day,
      f0: frame.f0,
      dtSec,
    });
    if (next !== doseRef.current) {
      doseRef.current = next;
      const t = next.days.find((d) => d.day === frame.day);
      if (t) {
        if (secRef.current) secRef.current.textContent = fmtTime(t.phonationSec);
        if (cyclesRef.current) cyclesRef.current.textContent = fmtCycles(t.cycles);
      }
    }

    sinceSaveRef.current += dtSec * 1000;
    if (sinceSaveRef.current >= SAVE_EVERY_MS) {
      sinceSaveRef.current = 0;
      saveDose(doseRef.current);
    }
  }, []);

  const { latest, listening, error, sampleRate, start, stop } = useAnalyser({
    onFrame,
  });

  // Whether the mic has run at all this visit. The nudge at the foot waits
  // for it: until then the only press worth making is the mic button, and an
  // offer on the same screen competes with the permission. Set during the
  // render that first sees `listening`, so it stays set once the mic stops.
  const [everListened, setEverListened] = useState(false);
  if (listening && !everListened) setEverListened(true);

  const showNote = useCallback((xp: number) => {
    setXpNote(`+${xp} XP · 5 min of analysis logged`);
    window.clearTimeout(noteTimer.current);
    noteTimer.current = window.setTimeout(() => setXpNote(null), 6000);
  }, []);

  // The note's timer goes with the page.
  useEffect(() => () => window.clearTimeout(noteTimer.current), []);

  // Log a practice chunk for every full five minutes of listening.
  useEffect(() => {
    if (!listening) return;
    const id = window.setInterval(() => {
      // A chunk with no voice heard in it is dropped, never logged.
      if (takeChunk(listenRef.current, CHUNK_SEC)) {
        const res = logSession({
          type: "analyze",
          durationSec: CHUNK_SEC,
          detail: "Voice analysis",
        });
        showNote(res.xpGained);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [listening, showNote]);

  /** Persist the dose and log the remaining listening time. Idempotent. */
  const flush = useCallback(() => {
    saveDose(doseRef.current);
    const sec = takeTail(listenRef.current, MIN_FLUSH_SEC);
    if (sec !== null) {
      logSession({ type: "analyze", durationSec: sec, detail: "Voice analysis" });
    }
  }, []);

  // A closed laptop or a swiped-away tab never fires unmount, so unmount
  // alone would lose the tail of every session.
  useFlushOnExit(flush);

  // A mic that goes away mid-session stops the room without the Stop button
  // (useAnalyser sets its error), and its listening time is logged the way
  // Stop logs it. Keyed on the error, not on listening alone: changing input
  // in the device picker also drops listening for a moment while the stream
  // reopens, and that is one session, not two. After Stop, or a refused
  // start, the flush has nothing left to log.
  useEffect(() => {
    if (listening || !error) return;
    flush();
  }, [listening, error, flush]);

  // Started from further down the page, the spectrogram would open above the
  // screen: bring the header, with Stop in it, back. Stop also takes the
  // focus the gate's button left behind (lib/audio/mic-focus.ts).
  const actionsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const header = actionsRef.current;
    if (listening) focusIfDropped(header?.querySelector("button"));
    // "nearest" moves nothing when it is in view, and counts the space under
    // the site's sticky bar (scroll-padding) as out of view. A moment later,
    // because with reduced motion on, every style change is a 0.01ms transition
    // (globals.css) and the header has not folded yet in this frame.
    if (!listening) return;
    const timer = window.setTimeout(() => header?.scrollIntoView({ block: "nearest" }), 60);
    return () => window.clearTimeout(timer);
  }, [listening]);

  const onStop = useCallback(() => {
    stop();
    flush();
    setSilentStop(runRef.current.sec >= MIN_FLUSH_SEC && !runRef.current.heard);
  }, [stop, flush]);

  const onStart = useCallback(async () => {
    // A session started before midnight and continued after it must not credit
    // yesterday; the frame carries its own day, so this only refreshes what the
    // idle readout shows.
    doseRef.current = loadDose();
    runRef.current = { sec: 0, heard: false };
    setSilentStop(false);
    await start();
  }, [start]);

  return (
    <PageShell
      live={listening}
      kicker="Voice analyzer"
      title="Live voice spectrogram and tone analyzer"
      subtitle="A voice analyzer for singers: sing into your microphone to see your harmonics on a live spectrogram, read your tone, and track estimated vocal load. Free, with no time limit."
      actions={
        <div ref={actionsRef} className="flex items-center gap-2">
          {/* On a phone the live header is one row, title and Stop, with no
              room for a sentence: the note sits on the spectrogram there. */}
          {xpNote && (
            <span className={listening ? "max-sm:hidden" : undefined}>
              <Pill tone="ok">{xpNote}</Pill>
            </span>
          )}
          {listening && (
            <Button variant="outline" onClick={onStop}>
              Stop mic
            </Button>
          )}
        </div>
      }
    >
      {listening && error && (
        <Card className="mb-6 border-rec/40">
          <MicAlert message={error} className="text-sm text-rec" />
        </Card>
      )}

      {!listening && (
        <MicGate
          className="mb-6"
          title="See your tone"
          description={
            silentStop ? (
              <span role="status">
                No voice was heard, so nothing was logged. Sing a little louder or closer to the mic, or
                check the input under Audio below.
              </span>
            ) : (
              "Sing any note to draw its harmonics, read your tone and track today's vocal load."
            )
          }
          enableLabel={everListened ? ROUTINE_LABELS.singAgain : "Enable microphone"}
          onEnable={() => void onStart()}
          error={error}
          audioSetup={<AudioSetup />}
          secondary={
            everListened ? (
              <>
                <LinkButton href="/recorder" variant="outline" size="lg">
                  Record a take
                </LinkButton>
                <LinkButton href="/warmups" variant="ghost" size="lg">
                  Warm up
                </LinkButton>
              </>
            ) : undefined
          }
        />
      )}

      <div className="grid gap-6">
        <Card pad={false} className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-line bg-panel2/60 px-4 py-2.5">
            <SectionLabel>Spectrogram</SectionLabel>
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-dim">
              {RING_LO_HZ / 1000}–{RING_HI_HZ / 1000}k marked
            </span>
          </div>
          {/* A sample painted into the canvas's space until the mic has run once. */}
          {everListened || listening ? (
            <div className="relative">
              <Spectrogram
                latest={latest}
                running={listening}
                sampleRate={sampleRate}
                className="block h-[260px] w-full sm:h-[320px]"
              />
              {xpNote && listening && (
                <span className="absolute bottom-2 left-2 rounded-full bg-panel sm:hidden">
                  <Pill tone="ok">{xpNote}</Pill>
                </span>
              )}
            </div>
          ) : (
            // The caption sits on the sample, so the card is the same height live.
            <div className="relative">
              <SpectrogramFigure className="h-[260px] sm:h-[320px]" />
              <p className="absolute bottom-2 left-2 rounded-full border border-line bg-panel px-2.5 py-0.5 font-mono text-[11px] uppercase tracking-[0.14em] text-dim">
                Sample · not your voice
              </p>
            </div>
          )}
          <p className="max-w-prose border-t border-line px-4 py-3 text-xs text-mut">
            Time runs left to right, pitch bottom to top. Stacked lines are the
            harmonics of one note; the stack jumping is a register change, and a
            steady ripple is vibrato.
          </p>
          <p className="max-w-prose px-4 pb-3 text-xs text-mut">
            Try holding one note and changing from “oo” to “ah” at the same
            volume. If the pitch stays steady, the lines stay level. Watch which
            ones darken as the vowel changes. Those harmonics are getting
            stronger, changing the tone color, or timbre, you hear.
          </p>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <div className="mb-4 flex items-center justify-between">
              <SectionLabel>Tone</SectionLabel>
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-dim">
                {!everListened && "Sample · "}Ring band{" "}
                <span ref={ringRef} className="text-violet-ink">{everListened ? "0.0%" : TONE_SAMPLE.ring}</span>
              </span>
            </div>
            <Tone
              latest={latest}
              running={listening}
              sampleRate={sampleRate}
              ringRef={ringRef}
              sample={!everListened}
              className="block"
            />
            <p className="mt-3 text-xs text-mut">
              The gold column is the singer&rsquo;s formant, the cluster around
              3 kHz that lets a trained voice sit on top of an orchestra playing
              louder than it. The percentage is that band&rsquo;s share of the
              plotted energy. Compare it against your own takes rather than
              against a target.
            </p>
          </Card>

          <Card>
            <div className="mb-4">
              <SectionLabel>Vocal load</SectionLabel>
            </div>
            <VocalLoad
              state={dose}
              running={listening}
              secRef={secRef}
              cyclesRef={cyclesRef}
              sample={vocalLoadShowsSample(dose, everListened)}
            />
          </Card>
        </div>
      </div>

      <p className="mt-6 text-xs text-dim">
        Time spent listening counts toward your practice XP once the mic
        hears your voice. A stretch in which it hears no voice is not logged.
        Sessions log automatically every 5 minutes and when you leave the page.
      </p>
      {everListened && (
        <div className="mt-3">
          <ProInlineNudge>
            Pro analyzes the pitch of every recorded take and removes the guided-practice limit
          </ProInlineNudge>
        </div>
      )}
    </PageShell>
  );
}

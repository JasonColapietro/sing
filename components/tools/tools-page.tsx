"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { logSession } from "@/lib/progress";
import { useFlushOnExit } from "@/lib/use-flush-on-exit";
import { LinkButton, PageShell, Pill } from "@/components/ui";
import { Metronome } from "./metronome";
import { Piano } from "./piano";
import { Drone } from "./drone";
import { createToolClock } from "./tool-clock";

const CHUNK_SEC = 5 * 60;
/** Don't log tiny scraps of use when leaving the page. */
const MIN_FLUSH_SEC = 15;

/**
 * Tracks cumulative "any tool active" time on a visible page (createToolClock).
 * Logs a session for every full 5 minutes of use, and flushes the remainder
 * whenever the page goes away.
 */
function useToolTime() {
  const [xpNote, setXpNote] = useState<string | null>(null);
  const noteTimer = useRef<number | undefined>(undefined);
  const [clock] = useState(() =>
    createToolClock(typeof document !== "undefined" && document.visibilityState === "hidden"),
  );

  const showNote = useCallback((xp: number, minutes: number) => {
    setXpNote(`+${xp} XP · ${minutes} min of tool time logged`);
    window.clearTimeout(noteTimer.current);
    noteTimer.current = window.setTimeout(() => setXpNote(null), 6000);
  }, []);

  // The note's timer goes with the page.
  useEffect(() => () => window.clearTimeout(noteTimer.current), []);

  const report = useCallback(
    (tool: string, active: boolean) => clock.report(tool, active, performance.now()),
    [clock],
  );

  // A hidden tab is not tool time: the clock stops while it is, and restarts
  // on return if a tool is still running.
  useEffect(() => {
    const onVisibility = () => clock.setHidden(document.visibilityState === "hidden", performance.now());
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [clock]);

  // Log a chunk after every full 5 minutes of cumulative use.
  useEffect(() => {
    const id = window.setInterval(() => {
      if (!clock.takeChunk(CHUNK_SEC, performance.now())) return;
      const res = logSession({
        type: "tools",
        durationSec: CHUNK_SEC,
        detail: "Practice tools",
      });
      showNote(res.xpGained, 5);
    }, 1000);
    return () => window.clearInterval(id);
  }, [clock, showNote]);

  /** Bank the time since the last chunk and log it. Idempotent. */
  const flush = useCallback(() => {
    const sec = clock.takeRemainder(MIN_FLUSH_SEC, performance.now());
    if (sec > 0) logSession({ type: "tools", durationSec: sec, detail: "Practice tools" });
  }, [clock]);

  // Unmount alone would lose the remainder: a closed tab or a backgrounded
  // PWA never fires it.
  useFlushOnExit(flush);

  return { xpNote, report };
}

export default function ToolsClient() {
  const { xpNote, report } = useToolTime();

  const onMetronomeActive = useCallback(
    (a: boolean) => report("metronome", a),
    [report],
  );
  const onPianoActive = useCallback((a: boolean) => report("piano", a), [report]);
  const onDroneActive = useCallback((a: boolean) => report("drone", a), [report]);

  return (
    <PageShell
      kicker="Tools"
      title="Singing practice tools"
      subtitle="Keep time with a metronome, play an online piano or hold a drone for pitch reference. All three are free with no time limit and need no mic."
      actions={xpNote ? <Pill tone="ok">{xpNote}</Pill> : undefined}
    >
      <nav aria-label="Microphone tools" className="-mt-3 mb-6 flex flex-wrap gap-2">
        <LinkButton href="/recorder" variant="outline">
          Recorder
        </LinkButton>
        <LinkButton href="/analyze" variant="outline">
          Voice analyzer
        </LinkButton>
      </nav>
      <div className="grid gap-6 lg:grid-cols-2">
        <Metronome onActive={onMetronomeActive} />
        <Drone onActive={onDroneActive} />
      </div>
      <div className="mt-6">
        <Piano onActive={onPianoActive} />
      </div>
      <p className="mt-6 text-xs text-dim">
        Time spent with a tool running counts toward your practice XP. Sessions
        log automatically every 5 minutes and when you leave the page.
      </p>
    </PageShell>
  );
}

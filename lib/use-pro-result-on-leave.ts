"use client";

import { useEffect, useRef } from "react";
import { emitProResult } from "./pro-signal";

/**
 * Announces a completed result when the singer leaves it, for a result that
 * sits in the page rather than on a full-screen results screen.
 *
 * A full-screen results screen holds the scroll lock, and the one-time Pro
 * moment (components/pro/moments.tsx) waits for it to be let go, so the
 * singer reads the result before anything covers it. A result in the page
 * holds no lock, so a signal sent as it appeared opened the modal over a
 * score nobody had read yet. Sent on the way out instead (the result
 * unmounts, or `active` turns false), the modal follows the result here as it
 * does everywhere else.
 *
 * Deferred a tick, so a route change has already moved the address the
 * moment's gate reads (/pro, sign-in). Not sent when the way out was straight
 * into another session: that session ends on a result of its own, which sends
 * the signal when the singer leaves it. A session that takes the scroll lock
 * says so by itself; one that runs in the page (the song player outside Stage
 * mode) holds no lock, so the result marks the way out with `intoRun`, set
 * just before it starts the next run. Without it the modal opened over the
 * count-in of a run the singer had just asked for. A timer left by React's
 * development-only rehearsal unmount is cleared when the effect runs again, so
 * the rehearsal sends nothing.
 */
export function useProResultOnLeave(
  active: boolean,
  intoRun?: { readonly current: boolean },
): void {
  const pending = useRef<number | null>(null);
  useEffect(() => {
    if (!active) return;
    // Read when the timer fires, not now: the mark is set by the press that
    // leaves, after this effect ran.
    const mark = intoRun;
    if (pending.current !== null) {
      window.clearTimeout(pending.current);
      pending.current = null;
    }
    return () => {
      pending.current = window.setTimeout(() => {
        pending.current = null;
        if (mark?.current) return;
        if (document.body.style.overflow === "hidden") return;
        emitProResult();
      }, 0);
    };
  }, [active, intoRun]);
}

/**
 * Starts the next run from a result, marking the way out for
 * useProResultOnLeave's `intoRun`. `start` resolves true once the run has
 * started; anything else (a capped press, a microphone that would not open)
 * left the result up, so the mark is cleared and leaving it later still
 * counts.
 */
export function leaveIntoRun(
  intoRun: { current: boolean },
  start: () => void | Promise<boolean>,
): void {
  intoRun.current = true;
  // A start that throws, or whose promise rejects, did not start a run: both
  // clear the mark, and neither is left unhandled.
  let pending: void | Promise<boolean>;
  try {
    pending = start();
  } catch {
    intoRun.current = false;
    return;
  }
  void Promise.resolve(pending).then(
    (started) => {
      if (started !== true) intoRun.current = false;
    },
    () => {
      intoRun.current = false;
    },
  );
}

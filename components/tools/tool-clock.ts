/**
 * The practice tools' play clock: seconds with at least one tool running and
 * the page visible. Pure, on a clock the caller passes (performance.now() in
 * the room), so the rules can be tested without a browser.
 *
 * A hidden tab does not count. The drone or metronome keeps sounding in a
 * background tab, but nobody is practising with it an hour later, and the
 * room used to go on logging five-minute chunks (XP and a streak day) all
 * that time. The studio pauses its clock the same way.
 */
export interface ToolClock {
  /** A tool started (`on`) or stopped. */
  report(tool: string, on: boolean, now: number): void;
  /** The page was hidden (true) or shown again. */
  setHidden(hidden: boolean, now: number): void;
  /** Seconds not yet logged, the running stretch included. */
  total(now: number): number;
  /** Takes one `chunkSec` off the total when there is that much: true when a chunk is due. */
  takeChunk(chunkSec: number, now: number): boolean;
  /** Takes the whole remainder when it is at least `minSec` and returns it, else 0. Idempotent. */
  takeRemainder(minSec: number, now: number): number;
}

export function createToolClock(hidden = false): ToolClock {
  const active = new Set<string>();
  let banked = 0;
  let since: number | null = null;
  let isHidden = hidden;

  const bank = (now: number) => {
    if (since === null) return;
    banked += Math.max(0, now - since) / 1000;
    since = null;
  };
  const resume = (now: number) => {
    if (since === null && !isHidden && active.size > 0) since = now;
  };

  return {
    report(tool, on, now) {
      if (on) active.add(tool);
      else active.delete(tool);
      if (active.size === 0) bank(now);
      else resume(now);
    },
    setHidden(h, now) {
      isHidden = h;
      if (h) bank(now);
      else resume(now);
    },
    total(now) {
      return banked + (since === null ? 0 : Math.max(0, now - since) / 1000);
    },
    takeChunk(chunkSec, now) {
      if (this.total(now) < chunkSec) return false;
      bank(now);
      banked -= chunkSec;
      resume(now);
      return true;
    },
    takeRemainder(minSec, now) {
      bank(now);
      resume(now);
      const sec = Math.round(banked);
      if (sec < minSec) return 0;
      banked = 0;
      return sec;
    },
  };
}

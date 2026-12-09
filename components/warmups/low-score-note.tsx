import Link from "next/link";
import type { ReactNode } from "react";

/** Under this average a result gets a coaching note, not only a score. */
export const LOW_SCORE = 40;

/**
 * What a low score usually means and what to do about it, ahead of any
 * offer: the singer decides here whether to come back tomorrow. Shared by the
 * routine results and the single-exercise summary, so a first session reached
 * from the exercise list or a daily pick gets the same coaching as a routine.
 * Not for a capped singer: the ear room it points to is closed until midnight
 * too. `children` adds a line of the caller's own (the routine's lean).
 */
export function LowScoreNote({
  className = "",
  children,
}: {
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div className={`space-y-2 rounded-2xl bg-panel p-4 text-sm text-mut sm:p-5 ${className}`}>
      <p className="font-medium text-ink">What a low score usually means</p>
      <p>
        Most often the voice was on a different note from the guide, not that
        it was badly sung. When an exercise starts, press Reference and hum its
        first note until it matches, then sing.
      </p>
      <p>
        If finding the note still feels like guessing, a couple of minutes of{" "}
        <Link
          href="/ear-training"
          className="text-violet-ink underline decoration-violet/50 underline-offset-4 hover:decoration-violet"
        >
          Pitch match in ear training
        </Link>{" "}
        trains exactly that.
      </p>
      {children}
    </div>
  );
}

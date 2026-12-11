import type { ReactNode } from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// Capture the X the game's top bar is given.
const shell = vi.hoisted(() => ({ onClose: null as null | (() => void), closeLabel: "" }));
vi.mock("@/components/practice/session-shell", () => ({
  SESSION_FOCUS: "",
  SessionShell: ({ children, onClose, closeLabel }: { children: ReactNode; onClose: () => void; closeLabel: string }) => {
    shell.onClose = onClose;
    shell.closeLabel = closeLabel;
    return <div>{children}</div>;
  },
}));

import { RoutineStepContext } from "@/components/practice/step-intro";
import { GameShell, earCloseAction, earLoggedScore, earSessionDone, type EarSession } from "./session";

function fakeSession(played: number) {
  const finishEarly = vi.fn();
  const results = Array.from({ length: played }, (_, i) => i % 2 === 0);
  const session: EarSession = {
    round: Math.min(played + 1, 10),
    score: results.filter(Boolean).length * 10,
    streak: 0,
    bestStreak: 1,
    results,
    done: false,
    endedEarly: false,
    record: () => {},
    finishEarly,
    markHeard: () => {},
    wasHeard: () => true,
    reset: () => {},
  };
  return { session, finishEarly };
}

function pressX(played: number, inRoutine: boolean) {
  const { session, finishEarly } = fakeSession(played);
  const onExit = vi.fn();
  renderToStaticMarkup(
    <RoutineStepContext.Provider value={inRoutine}>
      <GameShell game="pitch-match" difficulty="easy" session={session} onExit={onExit}>
        <p>round</p>
      </GameShell>
    </RoutineStepContext.Provider>,
  );
  shell.onClose?.();
  return { finishEarly, onExit, label: shell.closeLabel };
}

describe("Finish step inside an ear routine (R1)", () => {
  it("ends the game on the rounds played, so they are logged, instead of closing with nothing", () => {
    const { finishEarly, onExit, label } = pressX(3, true);
    expect(label).toBe("Finish step");
    expect(finishEarly).toHaveBeenCalledTimes(1);
    expect(onExit).not.toHaveBeenCalled();
  });

  it("closes the step as skipped when no round was played", () => {
    const { finishEarly, onExit } = pressX(0, true);
    expect(onExit).toHaveBeenCalledTimes(1);
    expect(finishEarly).not.toHaveBeenCalled();
  });

  it("leaves a lone game's Exit game as it was", () => {
    const { finishEarly, onExit, label } = pressX(3, false);
    expect(label).toBe("Exit game");
    expect(onExit).toHaveBeenCalledTimes(1);
    expect(finishEarly).not.toHaveBeenCalled();
  });

  it("makes a game ended early done, which is the path that logs it (StepDone)", () => {
    expect(earSessionDone(3, true)).toBe(true);
    expect(earSessionDone(0, true)).toBe(false);
    expect(earSessionDone(3, false)).toBe(false);
    expect(earSessionDone(10, false)).toBe(true);
    expect(earCloseAction(true, 3)).toBe("finish");
    expect(earCloseAction(true, 0)).toBe("exit");
    expect(earCloseAction(false, 3)).toBe("exit");
  });

  it("scores the rounds played on the 0-100 scale, not as a full game's points", () => {
    expect(earLoggedScore([true, true, true], true)).toBe(100);
    expect(earLoggedScore([true, false, true, false], true)).toBe(50);
    expect(earLoggedScore(Array(10).fill(true), false)).toBe(100);
    expect(earLoggedScore([true, true, true, ...Array(7).fill(false)], false)).toBe(30);
  });

  it("hands the logged score up, so the results row shows a score and not skipped", () => {
    const src = readFileSync(new URL("./session.tsx", import.meta.url), "utf8");
    expect(src).toContain("score: log.score,");
    expect(src).toContain("const score = earLoggedScore(session.results, session.endedEarly);");
  });
});

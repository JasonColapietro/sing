import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Button, LinkButton, MicGate, PageShell } from "./ui";
import { MIC_BLOCKED_ACTION, MIC_BLOCKED_MESSAGE } from "@/lib/audio/mic-blocked";

describe("shared touch targets", () => {
  it.each(["sm", "md", "lg"] as const)("keeps %s controls at least 44px tall", (size) => {
    expect(renderToStaticMarkup(<Button size={size}>Start</Button>)).toContain("min-h-11");
    expect(renderToStaticMarkup(<LinkButton href="/range" size={size}>Test</LinkButton>)).toContain("min-h-11");
  });
});

describe("PageShell", () => {
  const shell = (live?: boolean) =>
    renderToStaticMarkup(
      <PageShell kicker="Studio" title="Pitch" subtitle="About" actions={<i />} live={live}>
        <p>room</p>
      </PageShell>,
    );

  it("renders the page header it always did until the room is live", () => {
    const before =
      '<main class="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6"><div class="mb-8 flex flex-wrap items-end justify-between gap-4"><div class="max-w-2xl"><span class="inline-block rounded border bg-panel px-2 py-0.5 font-mono text-label uppercase tracking-[0.1em] border-violet/35 text-violet-ink mb-3">Studio</span><h1 class="text-4xl sm:text-5xl">Pitch</h1><p class="mt-3 max-w-prose text-mut">About</p></div><div class="flex flex-wrap items-center gap-2"><i></i></div></div><p>room</p></main>';
    expect(shell()).toBe(before);
    expect(shell(false)).toBe(before);
  });

  it("folds the header on a phone while live, words still in the DOM", () => {
    const html = shell(true);
    expect(html).toMatch(/<span class="[^"]*max-sm:hidden[^"]*">Studio</);
    expect(html).toMatch(/<p class="[^"]*max-sm:hidden[^"]*">About</);
    expect(html).toMatch(/<h1 class="text-4xl sm:text-5xl max-sm:text-2xl">/);
    // What app/globals.css keeps an open email card away by.
    expect(html).toMatch(/^<main [^>]*data-live-room=""/);
    // Every class it adds is a phone one, so nothing moves from sm up.
    const added = (html.match(/class="([^"]*)"/g) ?? []).join(" ").match(/\S*(?:py-3|mb-3|nowrap|min-w-0|shrink-0|gap-3|text-2xl|hidden)\b/g) ?? [];
    for (const name of added.filter((n) => n !== "mb-3")) expect(name).toContain("max-sm:");
  });
});

describe("shared button motion", () => {
  it("drops the press scale under prefers-reduced-motion", () => {
    expect(renderToStaticMarkup(<Button>Start</Button>)).toContain("motion-reduce:active:scale-100");
    expect(renderToStaticMarkup(<LinkButton href="/range">Test</LinkButton>)).toContain(
      "motion-reduce:active:scale-100",
    );
  });
});

describe("MicGate retry action", () => {
  const gate = (error: string | null, tone: "page" | "session" = "page") =>
    renderToStaticMarkup(
      <MicGate title="Sing" description="Mic" onEnable={() => {}} error={error} tone={tone} />,
    );

  it.each(["page", "session"] as const)("adds a reload beside Try again once the mic is blocked (%s)", (tone) => {
    const html = gate(MIC_BLOCKED_MESSAGE, tone);
    expect(html).toContain(MIC_BLOCKED_ACTION);
    // A dismissed prompt reports the same error, and there Try again re-asks.
    expect(html).toContain("Try again");
  });

  it("keeps Try again for any other mic failure", () => {
    const html = gate("No microphone was found.");
    expect(html).toContain("Try again");
    expect(html).not.toContain(MIC_BLOCKED_ACTION);
  });
});

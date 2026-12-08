import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Button, LinkButton, MicGate } from "./ui";
import { MIC_BLOCKED_ACTION, MIC_BLOCKED_MESSAGE } from "@/lib/audio/mic-blocked";

describe("shared touch targets", () => {
  it.each(["sm", "md", "lg"] as const)("keeps %s controls at least 44px tall", (size) => {
    expect(renderToStaticMarkup(<Button size={size}>Start</Button>)).toContain("min-h-11");
    expect(renderToStaticMarkup(<LinkButton href="/range" size={size}>Test</LinkButton>)).toContain("min-h-11");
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

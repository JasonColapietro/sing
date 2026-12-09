/**
 * The blocked-mic reload beside the two main start buttons (the range test's
 * "Start free range test" and the warmups "Start here" card). Pressing an
 * unchanged start button again after a remembered Block fails at once, so the
 * reload has to be right there; any other mic error keeps the start button
 * alone, since it can ask again.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { isValidElement, type ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MicBlockedReload } from "./mic-alert";
import { ContinueCard, PathList } from "./practice/learn-home";
import { MIC_BLOCKED_ACTION, MIC_BLOCKED_MESSAGE } from "@/lib/audio/mic-blocked";

vi.mock("@/lib/pro", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/pro")>(),
  useIsPro: () => false,
}));

const OTHER = "No microphone was found. Plug one in and try again.";
const noop = () => {};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("MicBlockedReload", () => {
  it("renders an outline reload only for the blocked message", () => {
    const html = renderToStaticMarkup(<MicBlockedReload error={MIC_BLOCKED_MESSAGE} />);
    expect(html).toMatch(new RegExp(`^<button[^>]*>${MIC_BLOCKED_ACTION}</button>$`));
    expect(html).toContain("border-field");
    expect(html).not.toContain("bg-rec");
    for (const error of [null, undefined, "", OTHER]) {
      expect(renderToStaticMarkup(<MicBlockedReload error={error} />), String(error)).toBe("");
    }
  });

  it("reloads the page when pressed", () => {
    const reload = vi.fn();
    vi.stubGlobal("window", { location: { reload } });
    const el = MicBlockedReload({ error: MIC_BLOCKED_MESSAGE });
    expect(isValidElement(el)).toBe(true);
    (el as ReactElement<{ onClick: () => void }>).props.onClick();
    expect(reload).toHaveBeenCalledOnce();
  });
});

describe("the Start here card with a blocked mic", () => {
  const card = (error: string | null) =>
    renderToStaticMarkup(
      <ContinueCard kicker="Start here" title="Morning reset" onStart={noop} micReady={false} error={error} streakDays={0} />,
    );

  it("keeps the start button and puts the reload and the message straight after it", () => {
    const html = card(MIC_BLOCKED_MESSAGE);
    const start = html.indexOf("Enable mic and start");
    const reload = html.indexOf(`>${MIC_BLOCKED_ACTION}<`);
    const message = html.indexOf('role="alert"');
    expect(start).toBeGreaterThan(-1);
    expect(reload).toBeGreaterThan(start);
    expect(message).toBeGreaterThan(reload);
    // Ordered with the button on a phone, where the card is one column.
    expect(html.slice(start, message)).toMatch(/class="[^"]*order-2[^"]*"[^>]*>Reload after allowing/);
  });

  it("offers no reload for an error a second press can fix", () => {
    const html = card(OTHER);
    expect(html).toContain(OTHER);
    expect(html).not.toContain(MIC_BLOCKED_ACTION);
    expect(card(null)).not.toContain(MIC_BLOCKED_ACTION);
  });
});

describe("a path row with a blocked mic", () => {
  it("puts the reload under the row's message", () => {
    const html = renderToStaticMarkup(
      <PathList
        micNoteId={null}
        levels={[{ title: "Level 1", items: [
          { id: "a", title: "Humming", stars: 0, mic: true, onSelect: noop, error: MIC_BLOCKED_MESSAGE },
          { id: "b", title: "Sirens", stars: 0, mic: true, onSelect: noop, error: OTHER },
        ] }]}
      />,
    );
    expect(html.split(`>${MIC_BLOCKED_ACTION}<`)).toHaveLength(2);
    expect(html.indexOf(MIC_BLOCKED_ACTION)).toBeGreaterThan(html.indexOf(MIC_BLOCKED_MESSAGE));
  });
});

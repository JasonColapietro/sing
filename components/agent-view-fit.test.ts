/**
 * The shared view switch's phone tab sat over the first letters of body copy
 * (31px wide on a 16px gutter). AgentViewFit narrows it from inside the
 * switch's open shadow root; these pin what it adds and that it adds it once.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AGENT_VIEW_FIT_CSS, fitAgentView } from "./agent-view-fit";

function fakeDoc(withHost: boolean) {
  const children: Array<{ attrs: Record<string, string>; textContent: string }> = [];
  const root = {
    children,
    querySelector: (sel: string) => (sel === "style[data-sing-fit]" ? children.find((c) => "data-sing-fit" in c.attrs) ?? null : null),
    appendChild: (node: (typeof children)[number]) => children.push(node),
  };
  const doc = {
    querySelector: (sel: string) => (withHost && sel === "suede-agent-view" ? { shadowRoot: root } : null),
    createElement: () => {
      const attrs: Record<string, string> = {};
      return { attrs, textContent: "", setAttribute: (k: string, v: string) => (attrs[k] = v) };
    },
  };
  return { doc: doc as unknown as Document, root };
}

describe("fitting the view switch to the page", () => {
  it("waits for the switch: nothing to fit before its host mounts", () => {
    expect(fitAgentView(fakeDoc(false).doc)).toBe(false);
  });

  it("adds its stylesheet to the switch's shadow root, once", () => {
    const { doc, root } = fakeDoc(true);
    expect(fitAgentView(doc)).toBe(true);
    expect(fitAgentView(doc)).toBe(true);
    expect(root.children).toHaveLength(1);
    expect(root.children[0].textContent).toBe(AGENT_VIEW_FIT_CSS);
  });

  it("narrows only the folded tab to inside the 16px gutter, up to 1240px, and keeps it 44px tall", () => {
    expect(AGENT_VIEW_FIT_CSS.startsWith("@media (max-width:1240px){")).toBe(true);
    const width = Number(/\.tab\{width:(\d+)px;height:44px/.exec(AGENT_VIEW_FIT_CSS)![1]);
    // Plus the pill's 1px right border; its left border is already off at the edge.
    expect(width + 1).toBeLessThan(16);
    // Opened, docked in the agent view, or focused from the keyboard, it is the switch as it ships.
    const narrow = /^@media \(max-width:1240px\)\{(.*?\})\}/.exec(AGENT_VIEW_FIT_CSS)![1];
    for (const rule of narrow.match(/\.pill[^{]*\{/g)!) expect(rule).toContain(":not(.open):not(.docked)");
    expect(AGENT_VIEW_FIT_CSS).toContain(".tab:focus-visible{width:28px}");
    // The switch sets its flush edge only up to 640px, so the rule carries it.
    expect(narrow).toContain("{left:0;padding:0;gap:0;border-left:0;border-radius:0 999px 999px 0}");
  });

  it("hides the switch while a practice session or a modal dialog is open", () => {
    const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
    expect(css).toMatch(
      /body:has\(\[data-session-shell\]\) suede-agent-view,\s*body:has\(\[role="dialog"\]\[aria-modal="true"\]\) suede-agent-view \{\s*display: none !important;/,
    );
    // The selector's other half: the session shell still carries the marker.
    const shell = readFileSync(new URL("./practice/session-shell.tsx", import.meta.url), "utf8");
    expect(shell).toContain("data-session-shell");
  });

  it("folds the switch to its tab wider than a phone too, so it stops covering page text", () => {
    const desktop = /@media not all and \(max-width:640px\)\{(.*)\}$/.exec(AGENT_VIEW_FIT_CSS)?.[1];
    expect(desktop).toBeDefined();
    // Folded: the options and info button hide, the tab shows.
    expect(desktop).toContain(".pill:not(.open):not(.docked) .seg,.pill:not(.open):not(.docked) .info{display:none}");
    // The tab stays when open, so keyboard focus on it survives the press.
    expect(desktop).toContain(".pill:not(.docked) .tab{display:flex}");
    // A keyboard pick keeps focus on the option, so the options stay shown while it has focus.
    expect(desktop).toContain(":has(.seg:focus-within) .seg{display:flex}");
    // Docked in the agent view it is the switch as it ships.
    for (const rule of desktop!.match(/\.pill[^{,]*[{,]/g)!) expect(rule).toContain(":not(.docked)");
  });
});

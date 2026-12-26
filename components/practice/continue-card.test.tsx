/**
 * The Lessons rooms' first card on a phone.
 *
 * /warmups, /ear-training and /breath open on ContinueCard, whose start
 * button used to sit under the tagline, chips and goal ring — on a 375×667
 * phone, under the tab bar. Below sm the card is one flex column that orders
 * the button straight under the title; DOM order (focus and reading order)
 * stays as it was, and from sm up the two columns are unchanged.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PREPAINT_KEYS } from "@/lib/prepaint";
import { ContinueCard } from "./learn-home";

const noop = () => {};

function classOf(html: string, marker: string): string {
  const at = html.indexOf(marker);
  expect(at, marker).toBeGreaterThan(-1);
  const open = html.lastIndexOf("<", at);
  return /class="([^"]*)"/.exec(html.slice(open, html.indexOf(">", open)))?.[1] ?? "";
}

describe("ContinueCard on a phone", () => {
  const html = renderToStaticMarkup(
    <ContinueCard kicker="Start here" title="First hum" tagline="A short first exercise."
      stepTitles={["Hum", "Slide", "Hold"]} goal={{ doneSec: 0, goalSec: 300 }}
      onStart={noop} micReady={false} error={null} streakDays={0} />,
  );

  it("orders the start button straight after the title, ahead of the tagline, chips and goal", () => {
    // The title's row, which the stars share.
    const titleRow = html.lastIndexOf("<div", html.indexOf(">First hum<"));
    expect(/class="([^"]*)"/.exec(html.slice(titleRow))?.[1]).toMatch(/\border-1\b/);
    expect(classOf(html, "Enable mic and start")).toMatch(/\border-2\b/);
    expect(classOf(html, ">A short first exercise.<")).toMatch(/\border-3\b/);
    expect(classOf(html, 'aria-label="What is inside"')).toMatch(/\border-3\b/);
    // The goal ring's row follows the chips on a phone and sits above the
    // button again from sm up.
    expect(html).toContain('class="order-3 mt-4 items-center gap-3 sm:order-none');
    expect(html.indexOf("Today&#x27;s goal")).toBeGreaterThan(html.indexOf('aria-label="What is inside"'));
  });

  it("keeps the order and spacing to phones: from sm up the columns lay out as before", () => {
    expect(classOf(html, "Enable mic and start")).toMatch(/\bsm:order-none\b/);
    expect(html.match(/class="contents sm:/g)).toHaveLength(2);
    // Under the full-width button on a phone the tagline gets a full step of
    // space; under the title from sm up it keeps its old mt-2.
    expect(classOf(html, ">A short first exercise.<")).toMatch(/\bmt-4\b.*\bsm:mt-2\b/);
  });

  it("leaves DOM order alone, so focus and reading order are unchanged", () => {
    expect(html.indexOf("A short first exercise.")).toBeLessThan(html.indexOf("Enable mic and start"));
  });

  // The prerender is a newcomer's, with no streak; a returning singer hydrates
  // to another kicker and a chip. When whether the pair took one line or two
  // depended on both texts, the title and start button under them moved at
  // hydration (0.085 at 375 on /ear-training). The row now holds one line for
  // both from 375px, and two below it, whether or not there is a chip.
  it("holds the kicker row at one height on a phone, with a streak or without", () => {
    const rowOf = (page: string) => {
      const open = page.lastIndexOf("<div", page.indexOf(">Start here<"));
      return { cls: /class="([^"]*)"/.exec(page.slice(open))?.[1] ?? "", row: page.slice(open, page.indexOf("<h2", open)) };
    };
    const streak = renderToStaticMarkup(
      <ContinueCard kicker="Start here" title="First hum" onStart={noop} micReady error={null} streakDays={4} />,
    );
    expect(rowOf(html).cls).toBe(rowOf(streak).cls);
    expect(rowOf(html).cls).toMatch(/\border-1\b/);
    expect(rowOf(html).cls).toMatch(/(^|\s)min-h-\[1\.625rem\](\s|$)/);
    expect(rowOf(html).cls).toContain("max-[374px]:min-h-[3.375rem]");
    // The chip is in that row, in its short form on a phone, and only once
    // there is a streak.
    expect(rowOf(streak).row).toContain("4-day streak");
    expect(rowOf(streak).row).toContain('<span class="sm:hidden">4 days');
    expect(html).not.toContain("streak");
  });

  it("keeps a lapsed singer's best streak off a phone's row, which has no room for the sentence", () => {
    const lapsed = renderToStaticMarkup(
      <ContinueCard kicker="Start here" title="First hum" onStart={noop} micReady error={null} streakDays={0} streakBest={12} />,
    );
    expect(lapsed).toMatch(/<span class="max-sm:hidden"><span[^>]*>Best streak 12 days, start a new one today</);
  });
});

/**
 * What a card shows for a record it can only guess at until hydration: the
 * prerender carries the returning singer's parts hidden, and the inline script
 * marks the card from the stored record before the first paint.
 */
describe("ContinueCard for a newcomer", () => {
  const html = renderToStaticMarkup(
    <ContinueCard kicker="Start here" title="Quick breath" tagline="Two drills." meta={<p>2 drills</p>}
      stepTitles={["Box", "Hiss"]} stars={0} started={false} goal={{ doneSec: 0, goalSec: 300 }}
      onStart={noop} micReady error={null} streakDays={0} streakBest={0} />,
  );
  /** The inline script, run against a stored record: the attributes it set. */
  const marks = (record: unknown): string[] => {
    const body = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1];
    expect(body).toBeDefined();
    const set: string[] = [];
    new Function("document", "localStorage", body!)(
      { currentScript: { parentElement: { setAttribute: (name: string) => set.push(name) } } },
      { getItem: (key: string) => (key === PREPAINT_KEYS.progress && record !== undefined ? JSON.stringify(record) : null) },
    );
    return set;
  };

  it("paints the name, the button, one line and the length, with nothing at zero", () => {
    expect(html).toContain(">Quick breath<");
    expect(html).toContain(">2 drills<");
    expect(html).not.toContain("0 of 3 stars");
    expect(html).not.toContain("Not started");
    expect(classOf(html, 'aria-label="What is inside"')).toContain("hidden group-data-[returning]/continue:flex");
    expect(html).toMatch(/hidden group-data-\[today\]\/continue:flex"><div[^>]*aria-label="0 of 5 minutes practiced today"/);
    expect(marks(undefined)).toEqual([]);
    expect(marks({ sessions: [] })).toEqual([]);
  });

  it("marks a returning singer's card before the first paint, and today's practice only for today", () => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    expect(marks({ sessions: [{ day: "2026-01-02" }] })).toEqual(["data-returning"]);
    expect(marks({ sessions: [{ day: "2026-01-02" }, { day: today }] })).toEqual(["data-returning", "data-today"]);
  });
});

describe("ContinueCard's star line", () => {
  const card = (stars: 0 | 1 | 3, started?: boolean) =>
    renderToStaticMarkup(
      <ContinueCard kicker="Back for more" title="Quick breath" stars={stars} started={started}
        onStart={noop} micReady error={null} streakDays={1} />,
    );

  it("says So far, not Not started, for a set done on stars that average under one", () => {
    expect(card(0, true)).toContain(">So far<");
    expect(card(0, true)).not.toContain("Not started");
  });

  it("shows stars only once something has been done", () => {
    for (const untouched of [card(0, false), card(0)]) {
      expect(untouched).not.toContain("Not started");
      expect(untouched).not.toContain("of 3 stars");
    }
    expect(card(1)).toContain(">So far<");
    expect(card(3, true)).toContain(">All three stars<");
  });
});

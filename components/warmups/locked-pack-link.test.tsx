import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { DEFAULT_PROGRESS } from "@/lib/progress-shape";
import { PRO_PACKS_ANCHOR } from "@/lib/pro-inventory";
import { RoutineGrid } from "./routine-home";
import { PRO_ROUTINES, ROUTINES } from "./routines";
import { lockedPackTarget } from "./warmups-client";

vi.mock("@/lib/pro", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/pro")>(),
  useIsPro: () => false,
}));

/**
 * A guide's "See the Belt prep pack" links to /warmups?routine=belt-prep. A
 * free visitor cannot start a Pro pack, so the room scrolls to that pack's
 * locked card instead (warmups-client, lockedLinkId). This checks the lookup
 * finds exactly that card in the grid a free visitor is served.
 */
const html = renderToStaticMarkup(
  <RoutineGrid progress={DEFAULT_PROGRESS} onStart={() => {}} error={null} errorRoutineId={null} />,
);
const labels = [...html.matchAll(/<a[^>]*aria-label="([^"]*)"/g)].map((m) => m[1].replace(/&amp;/g, "&"));

type Fake = { label?: string; id?: string; parentElement: Fake | null };

/** querySelector for the one selector shape the lookup uses, over the rendered labels. */
function fakeDoc(withCards = true) {
  const asked: string[] = [];
  const doc = {
    querySelector(selector: string) {
      asked.push(selector);
      const m = selector.match(/^a\[aria-label\^="(.*)"\]$/);
      if (!m || !withCards) return null;
      const prefix = m[1].replace(/\\(.)/g, "$1");
      const hits = labels.filter((l) => l.startsWith(prefix));
      if (hits.length !== 1) return hits.length ? ({ hits } as unknown as Fake) : null;
      return { label: hits[0], parentElement: { label: `card:${hits[0]}`, parentElement: null } } as Fake;
    },
    getElementById(id: string) {
      return id === PRO_PACKS_ANCHOR ? ({ id, parentElement: null } as Fake) : null;
    },
  };
  return { doc: doc as unknown as Parameters<typeof lockedPackTarget>[0], asked };
}

describe("a link to a Pro pack a free visitor cannot start", () => {
  it.each(PRO_ROUTINES.map((r) => [r.id, r]))("%s lands on its own locked card and focuses its link", (_id, routine) => {
    const { doc } = fakeDoc();
    const { card, link } = lockedPackTarget(doc, routine) as unknown as { card: Fake; link: Fake };
    expect(link.label).toMatch(new RegExp(`^${routine.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}: unlocks with Pro`));
    expect(card.label).toBe(`card:${link.label}`);
  });

  it("never matches a free routine, whose card is a start button", () => {
    for (const routine of ROUTINES) {
      const { doc } = fakeDoc();
      const { link } = lockedPackTarget(doc, routine);
      expect(link, routine.id).toBeNull();
    }
  });

  it("falls back to the top of the packs when the card is not on the page", () => {
    const { doc } = fakeDoc(false);
    const { card, link } = lockedPackTarget(doc, PRO_ROUTINES[0]) as unknown as { card: Fake; link: Fake | null };
    expect(card.id).toBe(PRO_PACKS_ANCHOR);
    expect(link).toBeNull();
  });
});

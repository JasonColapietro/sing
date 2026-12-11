import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Markdown } from "@/lib/markdown";

const html = (source: string) => renderToStaticMarkup(<Markdown source={source} />);

describe("Markdown numbered lists", () => {
  it("renders consecutive `1.` lines as one <ol>, not a run-on paragraph", () => {
    const out = html("Intro line.\n\n1. **Choose four chords.** Loop them.\n2. Sing nonsense first.\n3. Record everything.");
    expect(out.match(/<ol\b/g)).toHaveLength(1);
    expect(out.match(/<li\b/g)).toHaveLength(3);
    expect(out).toContain("<strong");
    expect(out).not.toMatch(/<p[^>]*>[^<]*1\. /);
  });

  it("keeps the first number when a list does not start at 1", () => {
    const out = html("4. Fourth\n5. Fifth");
    expect(out).toContain('start="4"');
    expect(out).toContain("4.</span>");
  });

  it("ends a numbered list at a bullet, heading or paragraph", () => {
    const out = html("1. One\n- bullet\n\n## Next\n\n2. Two");
    expect(out.match(/<ol\b/g)).toHaveLength(2);
    expect(out.match(/<ul\b/g)).toHaveLength(1);
  });

  it("leaves bullets alone", () => {
    expect(html("- a\n- b")).toContain("<ul");
  });
});

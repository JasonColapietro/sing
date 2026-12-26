import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import SiteFooter from "./site-footer";
import { CURRENT_RELEASE } from "@/lib/release";

describe("the footer's hub columns", () => {
  const html = renderToStaticMarkup(<SiteFooter />);

  it("set their headings in the mono label face, not the h2 serif", () => {
    for (const label of ["By voice type", "By genre"]) {
      const at = html.indexOf(`>${label}</h2>`);
      expect(at, label).toBeGreaterThan(-1);
      const tag = html.slice(html.lastIndexOf("<h2", at), at);
      expect(tag).toContain("font-mono");
      expect(tag).toContain("uppercase");
    }
  });

  it("keep the heading visible from sm up instead of hiding the summary once open", () => {
    expect(html).not.toContain("sm:group-open:hidden");
    expect(html.match(/<summary[^>]*sm:pointer-events-none/g)).toHaveLength(5);
  });

  // A phone footer was about 1,700px of links: every column now folds into
  // <details> there, with every link still in the HTML for crawlers.
  it("folds every column on a phone, links still in the HTML", () => {
    expect(html.match(/<details data-footer-hub/g)).toHaveLength(5);
    for (const heading of ["Reference", "Practice", "More from Suede", "By voice type", "By genre"]) {
      expect(html, heading).toMatch(new RegExp(`<summary[^>]*><h2[^>]*>${heading}</h2>`));
    }
    expect(html).toContain('href="/singers/records"');
    expect(html).toContain('href="https://courses.suedeai.app/"');
  });

  // The founder's AI Operator Series lives on suedeai.ai/books.
  it("links Suede Agent Studio and its four product clusters", () => {
    expect(html).toContain('href="https://suedeai.app/"');
    for (const cluster of ["find", "answer", "sell", "grow"]) {
      expect(html).toContain(`href="https://suedeai.app/features#product-sites-${cluster}"`);
    }
  });

  // suedeai.ai/network-links.js adds a blue-grey band of these two links to the
  // end of every page unless it finds this attribute.
  it("holds the Suede network links itself, in one marked list", () => {
    expect(html.match(/data-suede-network-links/g)).toHaveLength(1);
    const list = html.slice(html.indexOf("data-suede-network-links"));
    const own = list.slice(0, list.indexOf("</ul>"));
    expect(own).toMatch(/href="https:\/\/suedeai\.directory\/"[^>]*>Suede Skills Directory</);
    expect(own).toMatch(/href="https:\/\/github\.com\/JasonColapietro\/suede-creator-skills"[^>]*>Suede skills on GitHub</);
  });

  it("credits the founder's books on suedeai.ai/books once", () => {
    expect(html.match(/href="https:\/\/suedeai\.ai\/books"[^>]*>\s*Books on working with AI/g)).toHaveLength(1);
  });

  it("keeps the open-source credentials line", () => {
    expect(html).toContain("open-source contributor with 54 pull requests merged across 46");
    expect(html).toMatch(/href="https:\/\/suedeai\.ai\/seo\/evidence#open-source"[^>]*>\s*open-source contributor/);
  });

  // The phone footer's "All genres" lands on the genre list, not the top of a
  // /singers page whose genre section sits under the chart and the directory.
  it("sends All genres to the genre list on /singers", () => {
    expect(html).toMatch(/href="\/singers#genres"[^>]*>\s*All genres/);
    const page = readFileSync(new URL("../app/singers/page.tsx", import.meta.url), "utf8");
    expect(page).toMatch(/<section id="genres"[^>]*scroll-mt-20[^>]*>\s*<h2[^>]*>Browse by genre<\/h2>/);
  });
});

describe("the footer's changelog link", () => {
  it("names the release /changelog leads with", () => {
    const html = renderToStaticMarkup(<SiteFooter />);
    const link = html.match(/<a[^>]*href="\/changelog"[^>]*>([^<]*(?:<!-- -->[^<]*)*)<\/a>/);
    expect(link?.[1].replace(/<!-- -->/g, "").replace(/&#x27;|&apos;/g, "'")).toBe(`${CURRENT_RELEASE}: what we've changed`);
  });
});

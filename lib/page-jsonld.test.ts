import { describe, expect, it } from "vitest";
import { breadcrumbListJsonLd, faqPageJsonLd, webPageJsonLd } from "./page-jsonld";
import { SITE_URL } from "./site";

describe("page JSON-LD builders", () => {
  it("number a breadcrumb trail from 1 with absolute URLs", () => {
    expect(
      breadcrumbListJsonLd([
        { name: "Home", path: "/" },
        { name: "Singers", path: "/singers" },
      ]),
    ).toEqual({
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
        { "@type": "ListItem", position: 2, name: "Singers", item: `${SITE_URL}/singers` },
      ],
    });
  });

  it("build an FAQPage, with an @id only when given the page URL", () => {
    const items = [{ q: "What is the vocal range of Adele?", a: "About C3 to F5." }];
    const mainEntity = [
      { "@type": "Question", name: items[0].q, acceptedAnswer: { "@type": "Answer", text: items[0].a } },
    ];
    expect(faqPageJsonLd(items)).toEqual({ "@type": "FAQPage", mainEntity });
    expect(faqPageJsonLd(items, { url: `${SITE_URL}/x` })).toEqual({
      "@type": "FAQPage",
      "@id": `${SITE_URL}/x#faq`,
      url: `${SITE_URL}/x`,
      mainEntity,
    });
  });

  it("join a WebPage's FAQ to the page and omit an empty one", () => {
    const base = { path: "/progress", name: "Progress", description: "d" };
    const withFaq = webPageJsonLd({ ...base, faq: [{ q: "Q?", a: "A." }] });
    const faq = withFaq["@graph"].find((n) => n["@type"] === "FAQPage");
    expect(faq).toMatchObject({ "@id": `${SITE_URL}/progress#faq`, isPartOf: { "@id": `${SITE_URL}/progress#webpage` } });
    expect(webPageJsonLd({ ...base, faq: [] })["@graph"].some((n) => n["@type"] === "FAQPage")).toBe(false);
  });
});

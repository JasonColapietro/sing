/**
 * Shared structured-data builders: a WebPage (with an optional breadcrumb
 * trail and FAQ), a BreadcrumbList, an FAQPage and a book or atlas Chapter.
 * Each declares what the page is, under a name that is its visible <title> or
 * H1, joined to the site and publisher the rest of the estate already uses.
 * Nothing here states anything the page does not show. Emit the result with
 * jsonLdScriptProps from lib/json-ld.ts, which escapes it for a script tag.
 */
import { AUTHOR_NODE } from "@/lib/author";
import { ORG_ID, ORG_PUBLISHER_NODE } from "@/lib/organization";
import { SITE_URL } from "@/lib/site";

/** One step of a visible breadcrumb trail, as a site-relative path. */
export interface Crumb {
  name: string;
  path: string;
}

/**
 * A BreadcrumbList for a trail the page already renders. Only pages with a
 * visible breadcrumb nav should emit one, so the markup describes navigation a
 * reader can see rather than a hierarchy invented for the crawler.
 */
export function breadcrumbListJsonLd(crumbs: readonly Crumb[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: crumb.name,
      item: `${SITE_URL}${crumb.path}`,
    })),
  };
}

/** One visible question and its visible answer. */
export interface FaqItem {
  q: string;
  a: string;
}

/**
 * An FAQPage node for questions the page renders visibly, each under its own
 * heading. With `url` it carries `@id` `<url>#faq`, so a page's graph can
 * point at it; without, it is a bare node for a page's own `@graph`.
 */
export function faqPageJsonLd(items: readonly FaqItem[], { url }: { url?: string } = {}) {
  return {
    "@type": "FAQPage",
    ...(url ? { "@id": `${url}#faq`, url } : {}),
    mainEntity: items.map(({ q, a }) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a },
    })),
  };
}

export function webPageJsonLd(page: {
  path: string;
  name: string;
  description: string;
  /**
   * A hub that exists to list other pages is a CollectionPage; a page whose
   * job is telling readers how to reach the publisher is a ContactPage.
   */
  type?: "WebPage" | "CollectionPage" | "ContactPage";
  /** The page's visible breadcrumb trail, ending at this page. */
  breadcrumbs?: readonly Crumb[];
  /** ISO date the page's content last changed, for a page that dates itself. */
  dateModified?: string;
  /** Questions the page renders visibly, each under its own heading. */
  faq?: readonly FaqItem[];
}) {
  const url = `${SITE_URL}${page.path}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      ORG_PUBLISHER_NODE,
      {
        "@type": page.type ?? "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: page.name,
        description: page.description,
        isPartOf: { "@id": `${SITE_URL}/#website` },
        publisher: { "@id": ORG_ID },
        inLanguage: "en",
        ...(page.dateModified ? { dateModified: page.dateModified } : {}),
        ...(page.breadcrumbs ? { breadcrumb: breadcrumbListJsonLd(page.breadcrumbs) } : {}),
      },
      ...(page.faq && page.faq.length > 0
        ? [{ ...faqPageJsonLd(page.faq, { url }), isPartOf: { "@id": `${url}#webpage` } }]
        : []),
    ],
  };
}

/** A chapter page of one of the two books, tied to the Book node its index page emits. */
export function chapterJsonLd(chapter: {
  section: "atlas" | "book";
  bookTitle: string;
  slug: string;
  title: string;
  summary: string;
  order: number;
  free: boolean;
}) {
  const url = `${SITE_URL}/${chapter.section}/${chapter.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": "Chapter",
    "@id": `${url}#chapter`,
    url,
    name: chapter.title,
    ...(chapter.summary ? { description: chapter.summary } : {}),
    position: chapter.order,
    inLanguage: "en",
    isAccessibleForFree: chapter.free,
    author: AUTHOR_NODE,
    publisher: ORG_PUBLISHER_NODE,
    isPartOf: {
      "@type": "Book",
      "@id": `${SITE_URL}/${chapter.section}#book`,
      name: chapter.bookTitle,
      url: `${SITE_URL}/${chapter.section}`,
    },
  };
}

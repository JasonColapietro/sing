import { AUTHOR_ID, AUTHOR_NAME } from "@/lib/author";
import { bookActionPath, edition, LIBRARY_BOOKS } from "@/lib/library-schema";
import { ORG_ID, ORG_NAME } from "@/lib/organization";
import { isPlanOnSale, MONTHLY_SIGNUP_END, MONTHLY_SIGNUP_START, PRICING } from "@/lib/pro-shared";
import { SITE_URL } from "@/lib/site";

// Re-evaluate availability at fetch time, including the Eastern signup cutoff.
export const dynamic = "force-dynamic";

// Update when the catalog changes. A fetch alone does not modify the feed.
const CATALOG_UPDATED = Date.parse("2026-12-04T05:46:00Z");

function membershipOffers(now: number) {
  const common = {
    "@type": "Offer",
    priceCurrency: "USD",
    eligibleRegion: { "@type": "Country", name: "US" },
  };
  const lifetime = {
    ...common,
    category: "purchase",
    name: "Suede Pro lifetime access including all five PDFs",
    price: PRICING.lifetime.amount,
  };
  if (!isPlanOnSale("monthly", now)) return [lifetime];

  return [
    {
      ...common,
      category: "subscription",
      name: "Suede Pro monthly membership including all five PDFs",
      price: PRICING.monthly.amount,
      availabilityStarts: new Date(MONTHLY_SIGNUP_START).toISOString(),
      availabilityEnds: new Date(MONTHLY_SIGNUP_END).toISOString(),
    },
    lifetime,
  ];
}

export function GET() {
  const now = Date.now();
  const offers = membershipOffers(now);
  const lastUpdate = Math.max(
    CATALOG_UPDATED,
    ...[MONTHLY_SIGNUP_START, MONTHLY_SIGNUP_END].filter((date) => date <= now),
  );

  const dataFeedElement = LIBRARY_BOOKS.map((book) => {
    const href = "href" in book ? book.href : undefined;
    const pdf = edition(book.slug, href);
    const landing = `${SITE_URL}${bookActionPath(book.slug)}`;
    // Keep the edition IDs used in the on-page JSON-LD. The work is a
    // separate entity. These first-party PDFs have no known ISBN or library ID.
    return {
      "@context": "https://schema.org",
      "@type": "Book",
      "@id": `${landing}#work`,
      url: href ? pdf.url : landing,
      name: book.title,
      author: href
        ? { "@type": "Person", "@id": AUTHOR_ID, name: AUTHOR_NAME }
        : { "@type": "Organization", "@id": ORG_ID, name: ORG_NAME },
      description: book.description,
      image: pdf.image,
      workExample: [{
        ...pdf,
        url: landing,
        potentialAction: {
          "@context": "https://schema.org",
          "@type": "ReadAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: landing,
            actionPlatform: [
              "https://schema.org/DesktopWebPlatform",
              "https://schema.org/AndroidPlatform",
              "https://schema.org/IOSPlatform",
            ],
          },
          expectsAcceptanceOf: offers,
        },
      }],
    };
  });

  return Response.json({
    "@context": "https://schema.org",
    "@type": "DataFeed",
    dateModified: new Date(lastUpdate).toISOString(),
    dataFeedElement,
  }, { headers: { "Cache-Control": "no-store" } });
}

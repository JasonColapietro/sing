import { ProClient } from "@/components/pro/pro-client";
import { PackSample } from "@/components/pro/pack-sample";
import { AUTHOR_ID, AUTHOR_NODE } from "@/lib/author";
import { withCanonicalOpenGraph } from "@/lib/og";
import {
  getProFaq,
  isPlanOnSale,
  MONTHLY_SIGNUP_DEADLINE,
  MONTHLY_SIGNUP_END,
  PRICING,
  proHeadline,
  type CheckoutPlan,
} from "@/lib/pro-shared";
import { ORG_PUBLISHER_NODE } from "@/lib/organization";
import { SITE_URL } from "@/lib/site";
import { routeKeywords } from "@/lib/keywords";
import { LIBRARY_NODES, PRO_ID } from "@/lib/library-schema";
import { FREE_STUDIO_OFFER } from "@/lib/web-app-schema";
import { countWord, LIBRARY_LINE, LIBRARY_PDF_COUNT } from "@/lib/pro-inventory";

const PDFS = countWord(LIBRARY_PDF_COUNT);

const PRO_TITLE = "Online Vocal Coach for Singers: Suede Pro";
// Re-evaluate signup availability on the first request after the deadline.
export const dynamic = "force-dynamic";

export const metadata = withCanonicalOpenGraph({
  keywords: routeKeywords("/pro"),
  title: PRO_TITLE,
  // Under the 155-character budget (lib/meta-fit.ts), so it reaches search
  // whole, with the price. True all year: it names lifetime only, never the
  // holiday monthly offer, which a cached snippet would outlive.
  description: `Online vocal coach on top of the free studio: the full daily plan, per-note accuracy, take analysis and ${PDFS} PDFs to keep. ${proHeadline()}.`,
  alternates: { canonical: `${SITE_URL}/pro` },
  // Declared, with no `images`: the helper then leaves the sitewide card out
  // and Next attaches the route's own opengraph-image.tsx beside this file
  // (versioned URL, alt, size and type), copying it to twitter:image. Title
  // and description still come from the helper.
  openGraph: { type: "website" },
});

function offerFor(plan: CheckoutPlan, monthlyOpen: boolean) {
  const { amount } = PRICING[plan];
  // Schema wants a plain decimal string, so "79" is written "79.00" here even
  // though the page shows it without the cents.
  const price = amount.toFixed(2);
  return {
    "@type": "Offer",
    "@id": `${SITE_URL}/pro#offer-${plan}`,
    itemOffered: { "@id": PRO_ID },
    url: `${SITE_URL}/pro`,
    name:
      plan === "lifetime"
        ? "Suede Pro lifetime access"
        : "Suede Pro monthly",
    description: (
      plan === "lifetime"
        ? "One payment for lifetime access. No renewal."
        : monthlyOpen
          ? `Sign up through ${MONTHLY_SIGNUP_DEADLINE}. Billed monthly until canceled.`
          : "Monthly signups are closed. Existing subscribers keep their rate."
    ) + ` All ${PDFS} PDFs are included with every Pro plan.`,
    price,
    priceCurrency: "USD",
    availability:
      plan === "monthly" && !monthlyOpen
        ? "https://schema.org/SoldOut"
        : "https://schema.org/InStock",
    ...(plan === "monthly" && monthlyOpen ? { availabilityEnds: new Date(MONTHLY_SIGNUP_END).toISOString() } : {}),
  };
}

const proJsonLd = (monthlyOpen: boolean) => ({
  "@context": "https://schema.org",
  "@graph": [
    // The publisher, spelled out rather than pointed at. Every template on
    // this site referenced this @id without defining it, so a crawler
    // reading one page on its own resolved the pointer to nothing.
    ORG_PUBLISHER_NODE,
    {
      // The site the WebPage below says it is part of. Only the homepage
      // defined this node, so a crawler reading /pro on its own resolved the
      // pointer to nothing. Same shape as app/page.tsx's.
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: "Suede Sing",
      publisher: { "@id": "https://suedeai.ai/#organization" },
    },
    {
      "@type": "WebPage",
      "@id": `${SITE_URL}/pro#webpage`,
      url: `${SITE_URL}/pro`,
      name: PRO_TITLE,
      isPartOf: { "@id": `${SITE_URL}/#website` },
      publisher: { "@id": "https://suedeai.ai/#organization" },
      inLanguage: "en",
      mainEntity: { "@id": PRO_ID },
      // The page's own byline names the person who builds this; the node makes
      // that machine-readable instead of leaving the app unattributed.
      author: { "@id": AUTHOR_ID },
    },
    AUTHOR_NODE,
    ...LIBRARY_NODES,
    {
      // The free studio the paid tier is part of: the identifying properties
      // of the homepage's WebApplication node, so the `isPartOf` below
      // resolves on this page. Include the same free offer so a crawler can
      // understand the price without fetching the homepage's fuller node.
      "@type": "WebApplication",
      "@id": `${SITE_URL}/#app`,
      name: "Suede Sing",
      url: `${SITE_URL}/`,
      applicationCategory: "EducationalApplication",
      operatingSystem: "Web Browser",
      publisher: { "@id": "https://suedeai.ai/#organization" },
      offers: FREE_STUDIO_OFFER,
    },
    {
      // SoftwareApplication, not Product. A subscription is not a shippable
      // good: typing it Product is what enrols the page in Google's Merchant
      // listings report, which then demands shippingDetails and
      // hasMerchantReturnPolicy — fields that do not honestly exist for a
      // monthly plan, so the warnings would sit open forever. Matches the
      // free tier's node on the homepage and the rest of the Suede estate.
      "@type": "SoftwareApplication",
      "@id": PRO_ID,
      name: "Suede Pro",
      description:
        // Song scores and their trend are free, so they never describe the paid tier.
        `The coach's full daily practice plan, every step built from your own scores, per-note accuracy and range history, pitch analysis on every recorded take, pro warmup packs, no daily limit on guided practice, cloud sync, and ${LIBRARY_LINE}.`,
      applicationCategory: "EducationalApplication",
      operatingSystem: "Web Browser",
      publisher: { "@id": "https://suedeai.ai/#organization" },
      // isPartOf, not isRelatedTo: isRelatedTo only takes Product and Service
      // on both ends, and neither this node nor /#app is either one.
      isPartOf: { "@id": `${SITE_URL}/#app` },
      url: `${SITE_URL}/pro`,
      hasPart: LIBRARY_NODES.map((book) => ({ "@id": book["@id"] })),
      offers: [offerFor("monthly", monthlyOpen), offerFor("lifetime", monthlyOpen)],
    },
    {
      "@type": "FAQPage",
      "@id": `${SITE_URL}/pro#faq`,
      isPartOf: { "@id": `${SITE_URL}/pro#webpage` },
      mainEntity: getProFaq(monthlyOpen).map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: { "@type": "Answer", text: item.a },
      })),
    },
  ],
});

export default function ProPage() {
  const monthlyOpen = isPlanOnSale("monthly");
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(proJsonLd(monthlyOpen)).replace(/</g, "\\u003c") }}
      />
      {/* The pack card is rendered here, on the server, and handed in as a
          node: it reads the exercise catalogue, which the page's client
          bundle does not carry (components/pro/pack-sample.tsx). */}
      <ProClient pack={<PackSample />} initialMonthlyOpen={monthlyOpen} />
    </>
  );
}

import Link from "next/link";
import { CURRENT_RELEASE } from "@/lib/release";
import {
  HUB_GENRES,
  VOICE_KINDS,
  genreSlug,
  voiceTypeSlug,
} from "@/lib/singers";
import { PRICING, formatPrice } from "@/lib/pro-shared";
import { NotPro } from "@/components/pro/gate";
import { rangeTestHref } from "@/lib/site";

/**
 * Site-wide footer: a Server Component, so every link ships in the HTML of
 * every page. It is the crawl spine that reaches every hub (voice-type and
 * genre indexes, records, atlas) in one click, with descriptive anchor text.
 * Every internal link is prefetch={false}: secondary navigation on every page
 * must not fetch dozens of routes as it scrolls into view.
 */

type FooterLink = {
  href: string;
  label: string;
  /** A price clause after the label, hidden for a Pro browser (NotPro). */
  price?: string;
};

const REFERENCE: FooterLink[] = [
  { href: "/learn", label: "Learn to sing" },
  { href: "/guides", label: "Singing guides" },
  { href: "/singers", label: "Famous singers' vocal ranges" },
  { href: "/singers/records", label: "Widest, lowest & highest ranges" },
  { href: "/singers/methodology", label: "Singer range methodology" },
  { href: "/contact", label: "Suggest a correction" },
  { href: "/atlas", label: "The Voice Atlas" },
  { href: "/book", label: "The Measured Voice singing book" },
  {
    href: "/atlas/vocal-range-by-voice-type",
    label: "Vocal range by voice type",
  },
  { href: "/glossary", label: "Vocal glossary" },
  { href: "/songs", label: "Song library" },
  { href: "/can-you-sing", label: "Vocal ranges of popular songs" },
];

const PRACTICE: FooterLink[] = [
  { href: "/studio", label: "Vocal studio" },
  { href: "/warmups", label: "Guided warmups" },
  { href: "/programs", label: "Multi-week practice programs" },
  { href: rangeTestHref(), label: "Free vocal range test" },
  { href: "/voice", label: "Suede Voice for iPhone & Android" },
  { href: "/ear-training", label: "Ear training" },
  // Both rooms are live and were in no footer column, so neither had a
  // site-wide internal link.
  { href: "/breath", label: "Breath training" },
  { href: "/tools", label: "Metronome, keyboard and drone" },
  // One name per room, as the homepage card and lib/guides.ts use.
  { href: "/recorder", label: "Recorder" },
  { href: "/analyze", label: "Voice analyzer" },
  { href: "/progress", label: "Your progress" },
  { href: "/extension", label: "Chrome extension vocal coach" },
  // Priced like every ask that leads to the offer; hidden from an owner.
  { href: "/pro#buy", label: "Suede Pro online vocal coach", price: `, ${formatPrice(PRICING.lifetime.amount)} once` },
];

/** The voice course (hosted here since 2026-09-23), then the sibling Suede properties. */
const MORE_FROM_SUEDE: FooterLink[] = [
  { href: "/learn/voice", label: "Voice lessons" },
  // The comparison hub: Suede Sing next to the singing apps people weigh it against.
  { href: "/compare", label: "Compare singing apps" },
  { href: "https://strumly.suedeai.ai/capo", label: "Capo calculator on Strumly" },
  { href: "https://suedeai.ai", label: "Suede" },
  { href: "https://suedeai.ai/music", label: "Suede music sites and tools" },
  { href: "https://suedeai.ai/ios", label: "Suede music apps for iPhone" },
  { href: "https://muse.suedeai.ai", label: "Muse, the AI songwriting companion" },
  { href: "https://studio.suedeai.ai", label: "AI music generator with stems" },
  { href: "https://suedeai.ai/books", label: "Books on working with AI" },
  // Suede Agent Studio and its four product clusters (cross-site linking,
  // 2026-12-05: every Suede surface links the Studio and its clusters), then
  // the Studio product a voice teacher reaches for first.
  { href: "https://suedeai.app/", label: "Suede Agent Studio" },
  { href: "https://suedeai.app/features#product-sites-find", label: "Find customers" },
  { href: "https://suedeai.app/features#product-sites-answer", label: "Answer and book" },
  { href: "https://suedeai.app/features#product-sites-sell", label: "Sell and get paid" },
  { href: "https://suedeai.app/features#product-sites-grow", label: "Market and grow" },
  { href: "https://courses.suedeai.app/", label: "Sell voice lessons online" },
  { href: "https://suedeai.directory/", label: "Suede Skills Directory" },
  { href: "https://github.com/JasonColapietro/suede-creator-skills", label: "Suede skills on GitHub" },
];

const linkClass =
  "text-mut transition-colors hover:text-ink hover:underline underline-offset-4";

/* Links that stand on their own (the columns, the legal row): at least 24px
   tall (WCAG 2.5.8) where the plain inline link measured 19px. Inline links
   inside running text use proseLinkClass, which wraps with the sentence. */
const navLinkClass = `${linkClass} inline-flex min-h-6 items-center`;

/* A link inside a sentence carries a resting underline: in the dim
   attribution line, color alone (mut against dim) did not mark it as a link
   (WCAG 1.4.1). */
const proseLinkClass =
  "text-mut underline decoration-dim underline-offset-2 transition-colors hover:text-ink hover:decoration-ink";

/** How many genre hubs a phone lists before the "All genres" link. */
const PHONE_GENRES = 8;

/** Column heading: the 12px label tier from the type scale, not a one-off 11px. */
const headingClass = "font-mono text-label uppercase tracking-[0.14em] text-dim";

/* The extra 2px below sm keeps two-line labels from reading as one block. */
const listClass = "mt-3 space-y-2.5 text-sm sm:space-y-2";

/* Every column folds into <details> on a phone: the links stay in the HTML
   for crawlers, and the inline script after the nav opens them from sm up
   before first paint, hence suppressHydrationWarning on each: `open` is the
   script's, not React's. From sm up the summary is the column's heading, the
   mono label, with no caret and no toggle. */
const hubDetailsClass = "group";
const hubSummaryClass = `${headingClass} flex min-h-11 cursor-pointer list-none items-center gap-2 sm:pointer-events-none sm:min-h-0 sm:cursor-default [&::-webkit-details-marker]:hidden`;
/* The h2 inside the summary takes the label face itself: the global h2 rule
   otherwise gives it the display serif. */
const hubHeadingClass = `contents ${headingClass}`;
const HUB_OPEN_SCRIPT =
  'try{if(matchMedia("(min-width:640px)").matches)for(const d of document.querySelectorAll("details[data-footer-hub]"))d.open=true}catch(e){}';

function HubCaret() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true" className="transition-transform group-open:rotate-180 sm:hidden">
      <path d="M2 3.5l3 3 3-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * A link column. On a phone every column folds into <details>, as the two hub
 * columns always did: the links stay in the HTML for crawlers, the inline
 * script after the nav opens them from sm up before first paint, and a phone
 * footer is five short headings instead of about 1,700px of links.
 */
function Column({
  heading,
  links,
  networkLinks = false,
}: {
  heading: string;
  links: FooterLink[];
  /**
   * Marks the list as the one holding the Suede network links.
   * suedeai.ai/network-links.js (loaded by the agent switch's partner-badge.js)
   * otherwise adds the same two links in a blue-grey band under every page;
   * it leaves a page alone once it finds this attribute.
   */
  networkLinks?: boolean;
}) {
  return (
    <details data-footer-hub suppressHydrationWarning className={hubDetailsClass}>
      <summary className={hubSummaryClass}>
        <h2 className={hubHeadingClass}>{heading}</h2>
        <HubCaret />
      </summary>
      <ul className={listClass} data-suede-network-links={networkLinks ? "" : undefined}>
        {links.map((l) => (
          <li key={l.href}>
            {/* next/link is for in-app routes; a sibling property is a plain
                anchor so it is not prefetched as a local route. */}
            {l.href.startsWith("http") ? (
              <a href={l.href} className={navLinkClass}>
                {l.label}
              </a>
            ) : (
              <Link href={l.href} prefetch={false} className={navLinkClass}>
                {/* One span: the link is a flex box, and a bare label beside
                    the price clause became two columns. */}
                <span>
                  {l.label}
                  {l.price && <NotPro>{l.price}</NotPro>}
                </span>
              </Link>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}

export default function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-line sm:mt-20">
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <nav
          aria-label="Explore Suede Sing"
          className="grid grid-cols-2 gap-x-6 gap-y-1 sm:grid-cols-3 sm:gap-y-8 lg:grid-cols-6"
        >
          <Column heading="Reference" links={REFERENCE} />
          <Column heading="Practice" links={PRACTICE} />
          <Column heading="More from Suede" links={MORE_FROM_SUEDE} networkLinks />

          {/* Every voice-type hub, one click from any page. */}
          <details data-footer-hub suppressHydrationWarning className={hubDetailsClass}>
            <summary className={hubSummaryClass}>
              <h2 className={hubHeadingClass}>By voice type</h2>
              <HubCaret />
            </summary>
            <ul className={listClass}>
              {VOICE_KINDS.map((v) => (
                <li key={v}>
                  <Link
                    href={`/singers/voice-type/${voiceTypeSlug(v)}`}
                    prefetch={false}
                    className={navLinkClass}
                  >
                    {v} voices
                  </Link>
                </li>
              ))}
            </ul>
          </details>

          {/* Every genre hub that clears the singer-count threshold. */}
          <details data-footer-hub suppressHydrationWarning className={`${hubDetailsClass} col-span-2 sm:col-span-1 lg:col-span-2`}>
            <summary className={hubSummaryClass}>
              <h2 className={hubHeadingClass}>By genre</h2>
              <HubCaret />
            </summary>
            {/* Every hub stays in the HTML; a phone shows the first few and a way to the rest. */}
            <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2.5 text-sm sm:gap-y-2">
              {HUB_GENRES.map((g, i) => (
                <li key={g} className={i >= PHONE_GENRES ? "max-sm:hidden" : undefined}>
                  <Link
                    href={`/singers/genre/${genreSlug(g)}`}
                    prefetch={false}
                    className={navLinkClass}
                  >
                    {g} vocal ranges
                  </Link>
                </li>
              ))}
              {HUB_GENRES.length > PHONE_GENRES && (
                <li className="sm:hidden">
                  <Link href="/singers#genres" prefetch={false} className={navLinkClass}>
                    All genres
                  </Link>
                </li>
              )}
            </ul>
          </details>
        </nav>
        <script dangerouslySetInnerHTML={{ __html: HUB_OPEN_SCRIPT }} />

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6 font-mono text-meta text-dim sm:mt-12">
          {/* Spaced, not dotted: a wrapped row put a separator at a line's edge. */}
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>SUEDE SING</span>
            {/* The durable inbound link to /changelog. */}
            <Link href="/changelog" prefetch={false} className={navLinkClass}>
              {CURRENT_RELEASE}: what we&apos;ve changed
            </Link>
            {/* suedeai.org's policy and terms govern this site; plain anchors
                to another origin. */}
            <a href="https://suedeai.org/privacy/" className={navLinkClass}>
              Privacy
            </a>
            <a href="https://suedeai.org/terms/" className={navLinkClass}>
              Terms
            </a>
            {/* A static file behind a vercel.json rewrite, so a plain anchor. */}
            <a href="/ai-instructions" className={navLinkClass}>
              AI instructions
            </a>
            {/* CC BY 3.0 asks for a credit where the samples are used. */}
            <a href="/audio/piano/CREDITS.txt" className={navLinkClass}>
              Piano: Salamander Grand by Alexander Holm, CC BY
            </a>
          </span>
          <span>practice loud: your voice never leaves this device</span>
        </div>

        {/* Estate attribution, worded as on the sibling Suede properties. */}
        <p className="mt-4 max-w-3xl text-meta leading-relaxed text-dim">
          Suede Sing is made by{" "}
          <a href="https://suedeai.ai" className={proseLinkClass}>Suede</a>{" "}
          (suedeai.ai), founded in 2024 by{" "}
          <a href="https://suedeai.ai/founder" rel="author" className={proseLinkClass}>
            Jason Colapietro
          </a>{" "}
          in West Palm Beach, Florida. Jason is an{" "}
          <a
            href="https://suedeai.ai/seo/evidence#open-source"
            className={proseLinkClass}
          >
            open-source contributor with 54 pull requests merged across 46
            external repositories through GitHub, plus one public Linux kernel
            USB/IP contribution labeled Public upstream v7, as of September 2026
          </a>
          .
        </p>
      </div>
    </footer>
  );
}

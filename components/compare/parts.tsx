import Link from "next/link";
import type { ReactNode } from "react";
import { FigureFrame, TraceFigure } from "@/components/figures";
import { AUTHOR_ID, AUTHOR_NODE } from "@/lib/author";
import {
  COMPARISONS_CHECKED,
  COMPARISONS_CHECKED_LABEL,
  COMPARE_PATH,
  COMPETITORS,
  PRICING_VARIES,
  ROW_KEYS,
  ROW_LABELS,
  SUEDE_FACTS,
  alternativesPath,
  vsPath,
  type Competitor,
  type RowKey,
  type Edge,
  type Faq,
  type Source,
} from "@/lib/comparisons";
import { ORG_ID, ORG_PUBLISHER_NODE } from "@/lib/organization";
import { SITE_URL } from "@/lib/site";

/**
 * Shared pieces of the /compare pages. Server components only: every table
 * cell, FAQ answer and source link is in the HTML a crawler reads.
 */

export const LINK_CLASS =
  "text-violet-ink underline decoration-violet/40 underline-offset-2 hover:decoration-violet";

const TH_CLASS = "py-3 pr-4 font-mono text-[11px] uppercase tracking-[0.12em] text-dim";

/**
 * The App column of a wide table stays put while the rest scrolls, so a price
 * on a phone never loses the name it belongs to. It paints the surface it sits
 * on: the comparison pages set these tables on a card, the homepage on the page.
 * The hairline shows where the scrolling columns pass under; it is drawn on
 * ::after because a collapsed border does not travel with a sticky cell.
 * On a phone at 200% text the column would cover most of the box and the text
 * passing under it, so there (a box under 16rem) it scrolls with the rest.
 */
const APP_CELL =
  "relative @min-[16rem]:sticky left-0 z-10 w-28 min-w-28 max-sm:after:absolute max-sm:after:inset-y-0 max-sm:after:right-0 max-sm:after:w-px max-sm:after:bg-line max-sm:[&+*]:pl-3 sm:w-auto sm:min-w-0";
const APP_CELL_ON_CARD = `${APP_CELL} bg-panel`;
const APP_CELL_ON_PAGE = `${APP_CELL} bg-bg`;

export interface Crumb {
  name: string;
  path: string;
}

/** The visible trail the BreadcrumbList markup describes. Links are 24px tall (WCAG 2.5.8). */
export function CompareBreadcrumbs({ crumbs }: { crumbs: readonly Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="-mt-4 mb-6 text-sm text-mut">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {crumbs.map((c, i) => {
          const last = i === crumbs.length - 1;
          return (
            <li key={c.path} className="flex items-center gap-2">
              {i > 0 && <span aria-hidden="true">/</span>}
              {last ? (
                <span aria-current="page" className="text-ink">
                  {c.name}
                </span>
              ) : (
                <Link href={c.path || "/"} prefetch={false} className="inline-flex min-h-6 items-center hover:text-ink">
                  {c.name}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** A table that scrolls inside its own box, so the page never scrolls sideways on a phone. */
function TableWrap({ cue, children }: { cue: string; children: ReactNode }) {
  return (
    <>
      <p
        aria-hidden="true"
        className="mt-3 font-mono text-[10px] uppercase tracking-[0.12em] text-dim sm:hidden"
      >
        {cue} →
      </p>
      <div className="@container mt-2 overflow-x-auto sm:mt-4">{children}</div>
    </>
  );
}

/** "Pricing varies" and a link to the competitor's own pricing page or store listing. */
export function CompetitorPrice({ competitor: c }: { competitor: Competitor }) {
  return (
    <>
      {PRICING_VARIES}.{" "}
      <a href={c.pricing.url} rel="nofollow noopener" className={`${LINK_CLASS} break-words`}>
        See {c.pricing.label}
      </a>
    </>
  );
}

/**
 * Suede Sing and one competitor, row by row. Below sm the shared `table-stack`
 * rule (app/globals.css) turns each row into a card: the feature across the
 * top, then both products under their own names, so nothing is a swipe away.
 * The rule changes `display`, which drops a table's own semantics in some
 * browsers, so the roles are written out.
 */
export function SideBySideTable({ competitor: c }: { competitor: Competitor }) {
  return (
    <div className="mt-4">
      <table role="table" className="table-stack w-full border-collapse text-left text-sm">
        <caption className="sr-only">
          Suede Sing compared with {c.name}: platforms, price, free use, practice, range tools,
          songs and lessons.
        </caption>
        <thead role="rowgroup">
          <tr role="row" className="border-b border-line">
            <th role="columnheader" scope="col" className={`${TH_CLASS} w-40`}>
              <span className="sr-only">Feature</span>
            </th>
            <th role="columnheader" scope="col" className={`${TH_CLASS} text-violet-ink`}>
              Suede Sing
            </th>
            <th role="columnheader" scope="col" className={TH_CLASS}>
              {c.name}
            </th>
          </tr>
        </thead>
        <tbody role="rowgroup" className="sm:divide-y sm:divide-line/50">
          {ROW_KEYS.map((key) => (
            <tr key={key} role="row" className="align-top">
              <th role="rowheader" scope="row" className="px-4 py-3 font-medium text-ink sm:pl-0">
                {ROW_LABELS[key]}
              </th>
              <td role="cell" data-label="Suede Sing" className="px-4 pt-3 text-ink sm:py-3 sm:pl-0">
                {SUEDE_FACTS[key]}
              </td>
              <td role="cell" data-label={c.name} className="px-4 py-3 text-mut sm:px-0">
                {key === "price" ? <CompetitorPrice competitor={c} /> : c.facts[key]}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Suede Sing first, then the listed apps, one row each, with links to their pages. */
export function AppsTable({
  competitors,
  caption,
  links = "both",
  showSuedePrice = true,
}: {
  competitors: readonly Competitor[];
  caption: string;
  links?: "both" | "vs";
  /** False on the homepage, which states its price once, in the Pro teaser, and has no card under the table. */
  showSuedePrice?: boolean;
}) {
  const appCell = showSuedePrice ? APP_CELL_ON_CARD : APP_CELL_ON_PAGE;
  return (
    <TableWrap cue="Swipe the table sideways for more">
      <table className="w-full min-w-[46rem] border-collapse text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-line">
            <th scope="col" className={`${TH_CLASS} ${appCell}`}>App</th>
            <th scope="col" className={TH_CLASS}>Built for</th>
            <th scope="col" className={TH_CLASS}>Where it runs</th>
            <th scope="col" className={TH_CLASS}>Price</th>
            <th scope="col" className={`${TH_CLASS} pr-0`}>Compare</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line/50">
          <tr className="align-top">
            <th scope="row" className={`py-3 pr-4 font-medium text-violet-ink ${appCell}`}>Suede Sing</th>
            <td className="py-3 pr-4 text-ink">Measuring and training your voice in the browser</td>
            <td className="py-3 pr-4 text-ink">Any modern browser, plus iPhone and Android apps</td>
            <td className="py-3 pr-4 text-ink">{showSuedePrice ? SUEDE_FACTS.price : "Free plan and optional Suede Pro"}</td>
            <td className="py-3 text-ink">
              <Link href="/pro" prefetch={false} className={LINK_CLASS}>
                See Suede Pro
              </Link>
            </td>
          </tr>
          {competitors.map((c) => (
            <tr key={c.slug} className="align-top">
              <th scope="row" className={`py-3 pr-4 font-medium text-ink ${appCell}`}>{c.name}</th>
              <td className="py-3 pr-4 text-mut">{c.builtFor}</td>
              <td className="py-3 pr-4 text-mut">{c.facts.platforms}</td>
              <td className="py-3 pr-4 text-mut">
                <CompetitorPrice competitor={c} />
              </td>
              <td className="py-3 text-mut">
                <Link href={vsPath(c)} prefetch={false} className={LINK_CLASS}>
                  Suede Sing vs {c.name}
                </Link>
                {links === "both" && (
                  <>
                    <br />
                    <Link href={alternativesPath(c)} prefetch={false} className={LINK_CLASS}>
                      {c.name} alternatives
                    </Link>
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableWrap>
  );
}

/**
 * An alternatives page's own table: Suede Sing, then the other apps in the
 * order this page weighs them, on the rows that matter most against the
 * competitor it is about (Competitor.alternatives.emphasis), then price.
 */
export function AlternativesTable({
  about,
  competitors,
  rows,
}: {
  about: Competitor;
  competitors: readonly Competitor[];
  rows: readonly RowKey[];
}) {
  return (
    <TableWrap cue="Swipe the table sideways for more">
      <table className="w-full min-w-[52rem] border-collapse text-left text-sm">
        <caption className="sr-only">
          {about.name} alternatives: Suede Sing and {competitors.length} more apps, compared on{" "}
          {rows.map((r) => ROW_LABELS[r].toLowerCase()).join(", ")} and price.
        </caption>
        <thead>
          <tr className="border-b border-line">
            <th scope="col" className={`${TH_CLASS} ${APP_CELL_ON_CARD}`}>App</th>
            {rows.map((r) => (
              <th key={r} scope="col" className={TH_CLASS}>{ROW_LABELS[r]}</th>
            ))}
            <th scope="col" className={`${TH_CLASS} pr-0`}>Price</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line/50">
          <tr className="align-top">
            <th scope="row" className={`py-3 pr-4 font-medium text-violet-ink ${APP_CELL_ON_CARD}`}>
              <Link href="/pro" prefetch={false} className={LINK_CLASS}>Suede Sing</Link>
            </th>
            {rows.map((r) => (
              <td key={r} className="py-3 pr-4 text-ink">{SUEDE_FACTS[r]}</td>
            ))}
            <td className="py-3 text-ink">{SUEDE_FACTS.price}</td>
          </tr>
          {competitors.map((c) => (
            <tr key={c.slug} className="align-top">
              <th scope="row" className={`py-3 pr-4 font-medium text-ink ${APP_CELL_ON_CARD}`}>
                <Link href={vsPath(c)} prefetch={false} className={LINK_CLASS}>{c.name}</Link>
              </th>
              {rows.map((r) => (
                <td key={r} className="py-3 pr-4 text-mut">{c.facts[r]}</td>
              ))}
              <td className="py-3 text-mut">
                <CompetitorPrice competitor={c} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableWrap>
  );
}

/**
 * The figure under every compare hero: what Suede Sing measures while you
 * sing, drawn with the studio's own example trace. No competitor imagery.
 */
export function MeasuredLiveFigure() {
  return (
    <FigureFrame caption="Example trace" className="mb-6">
      <div className="grid gap-4 p-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] sm:items-center">
        <TraceFigure />
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-dim">Measured live in Suede Sing</p>
          <ul className="mt-2 space-y-1 font-mono text-sm text-ink">
            <li>Pitch, in note names</li>
            <li>Cents sharp or flat</li>
            <li>Your lowest and highest notes</li>
            <li>How long you sustain</li>
          </ul>
        </div>
      </div>
    </FigureFrame>
  );
}

export function EdgeList({ edges }: { edges: readonly Edge[] }) {
  return (
    <div className="mt-5 grid max-w-4xl gap-5 sm:grid-cols-2">
      {edges.map((e) => (
        <div key={e.title}>
          <h3 className="text-ink">{e.title}</h3>
          <p className="mt-1.5 text-sm text-mut">{e.body}</p>
        </div>
      ))}
    </div>
  );
}

/** Each question a real heading, so every Question node in the FAQPage markup has a visible counterpart. */
export function FaqList({ faq }: { faq: readonly Faq[] }) {
  return (
    <div className="mt-5 max-w-3xl space-y-6">
      {faq.map((f) => (
        <div key={f.q}>
          <h3 className="text-ink">{f.q}</h3>
          <p className="mt-1.5 text-sm text-mut">{f.a}</p>
        </div>
      ))}
    </div>
  );
}

export function SourceList({ sources }: { sources: readonly Source[] }) {
  return (
    <>
      <p className="mt-3 max-w-3xl text-sm text-mut">
        Every competitor fact on this page comes from that product&apos;s own website, help
        center or app store listing, checked on{" "}
        <time dateTime={COMPARISONS_CHECKED}>{COMPARISONS_CHECKED_LABEL}</time>. Competitor
        pricing varies by country, platform and promotion, so each price links to that app&apos;s
        own listing. Suede Sing facts come from the product itself.
      </p>
      <ul className="mt-4 max-w-3xl space-y-2 text-sm text-mut">
        {sources.map((s) => (
          <li key={s.url}>
            <a href={s.url} rel="nofollow noopener" className={`${LINK_CLASS} break-words`}>
              {s.label}
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Where the next comparison is: the hub and the sibling pages. */
export function KeepComparing({ exclude }: { exclude?: string }) {
  // The alternatives pages were linked only from the hub and their own "vs"
  // page; every comparison page now names the other apps' roundups too.
  const others = COMPETITORS.filter((c) => c.name !== exclude);
  return (
    <div className="max-w-3xl space-y-2 text-sm text-mut">
      <p>
        <Link href={COMPARE_PATH} prefetch={false} className={LINK_CLASS}>
          Every singing app comparison
        </Link>
        {exclude ? ` puts ${exclude} and five more apps side by side with Suede Sing.` : " puts six apps side by side with Suede Sing."}
      </p>
      <p>
        Alternatives roundups for the other apps:{" "}
        {others.map((c, i) => (
          <span key={c.slug}>
            {i > 0 && ", "}
            <Link href={alternativesPath(c)} prefetch={false} className={LINK_CLASS}>
              {c.name} alternatives
            </Link>
          </span>
        ))}
        .
      </p>
    </div>
  );
}

/**
 * WebPage + BreadcrumbList + FAQPage, joined to the publisher node the rest of
 * the site uses. The breadcrumb describes the trail CompareBreadcrumbs renders.
 */
export function compareJsonLd(page: {
  path: string;
  name: string;
  description: string;
  crumbs: readonly Crumb[];
  faq: readonly Faq[];
  type?: "WebPage" | "CollectionPage";
}) {
  const url = `${SITE_URL}${page.path}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      ORG_PUBLISHER_NODE,
      AUTHOR_NODE,
      {
        "@type": page.type ?? "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: page.name,
        description: page.description,
        inLanguage: "en",
        isPartOf: { "@id": `${SITE_URL}/#website` },
        publisher: { "@id": ORG_ID },
        author: { "@id": AUTHOR_ID },
        dateModified: COMPARISONS_CHECKED,
        mainEntity: { "@id": `${url}#faq` },
        breadcrumb: {
          "@type": "BreadcrumbList",
          itemListElement: page.crumbs.map((c, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: c.name,
            item: `${SITE_URL}${c.path}`,
          })),
        },
      },
      {
        "@type": "FAQPage",
        "@id": `${url}#faq`,
        mainEntity: page.faq.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };
}

/** JSON-LD as a script tag, with "<" escaped so no string can close the tag. */
export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

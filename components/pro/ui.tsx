import type { ReactNode } from "react";
import { LinkButton } from "@/components/ui";
import {
  ASK_GO_PRO,
  ASK_READ_EVERY_CHAPTER,
  ASK_UNLOCK_LIBRARY,
  ASK_UNLOCK_PRO_PACKS,
  ASK_UNLOCK_PRO_SONGBOOK,
  ASK_UNLOCK_WITH_PRO,
  proAsk,
} from "./price";
import { ProAskLabel, ProTerms } from "./price-label";
import { proBuyHref, type ProSource } from "@/lib/pro-source";

export {
  ASK_GO_PRO,
  ASK_READ_EVERY_CHAPTER,
  ASK_UNLOCK_LIBRARY,
  ASK_UNLOCK_PRO_PACKS,
  ASK_UNLOCK_PRO_SONGBOOK,
  ASK_UNLOCK_WITH_PRO,
  PRO_PRICE_MONTHLY,
  PRO_PRICE_ONCE,
  goProNudge,
  proAsk,
  proPrice,
  proTerms,
} from "./price";
export { ProAskLabel, ProPriceLabel, ProTerms, useProAsk, useProPrice } from "./price-label";

/**
 * Shared Pro visual language: gold console-tape labels, one quiet gold
 * moment per page. Everything here links into the /pro funnel.
 */

/** Small violet tape chip, the mark of the Pro tier everywhere. Filled with the
 * darker violet-ink so white text clears 4.5:1 at 10 px; the base violet only
 * reaches 4.05:1 with either black or white on it. */
export function ProChip({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center rounded bg-violet-ink px-1.5 py-px font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-white ${className}`}
    >
      Pro
    </span>
  );
}

export function LockGlyph({ size = 13 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="2.5"
        y="6"
        width="9"
        height="6"
        rx="1.5"
        stroke="currentColor"
        strokeWidth="1.25"
      />
      <path
        d="M4.5 6V4.5a2.5 2.5 0 0 1 5 0V6"
        stroke="currentColor"
        strokeWidth="1.25"
      />
    </svg>
  );
}

/**
 * Inline upgrade panel dropped at a moment of value. Quiet gold: thin violet
 * border, tape header, one line of copy, one CTA. Never blocks free content.
 */
export function UpgradeCard({
  title,
  body,
  ask = ASK_GO_PRO,
  context,
  from,
  className = "",
}: {
  title: string;
  body: string;
  /**
   * The button's words; the price is added (proAsk), once, and is the
   * monthly entry while its signups are open. The line beside it states the terms.
   */
  ask?: string;
  /** Mono tape-label context, e.g. "Coach" or "Take 4 of 3". */
  context: string;
  /** Tags the link so a purchase records where it was asked for (lib/pro-source.ts). */
  from?: ProSource;
  className?: string;
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-violet/50 bg-panel p-5 sm:p-6 ${className}`}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet to-transparent"
      />
      <div className="flex items-center gap-2">
        <ProChip />
        <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-dim">
          {context}
        </span>
      </div>
      <div className="mt-3 text-xl font-extrabold text-ink">
        {title}
      </div>
      <p className="mt-1.5 max-w-xl text-sm text-mut">{body}</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <LinkButton href={proBuyHref(from)} variant="violet" size="sm">
          <ProAskLabel ask={ask} />
        </LinkButton>
        <span className="text-sm text-dim">
          <ProTerms closed="Lifetime access · Never renews" />
        </span>
      </div>
    </div>
  );
}

/** Where every gate sends a purchase: the buy card on /pro, never Stripe directly. */
export const PRO_BUY_HREF = "/pro#buy";
/*
 * One purchase vocabulary. A gate says "Unlock <thing>", naming what is
 * locked right there; a quiet inline nudge says "Go Pro"; the marketing
 * pages' own buttons say "Get lifetime Pro". Nothing says "See what Pro
 * includes" with a price: a label that reads as a tour and prices like a
 * purchase. Each ask carries its price (components/pro/price.ts proAsk): the
 * monthly entry while its signups are open, else lifetime. The constants below
 * are the lifetime state, which the prerendered HTML and every reader without
 * the clock (tests, server pages, LLM text) get; on a button use ProAskLabel
 * with the ask's words, which picks the state on the client without moving
 * anything.
 */
/** The default call to action of a locked surface. */
export const UNLOCK_WITH_PRO = proAsk(ASK_UNLOCK_WITH_PRO, false);
/** The locked pro warmup packs on /warmups. */
export const UNLOCK_PRO_PACKS = proAsk(ASK_UNLOCK_PRO_PACKS, false);
/** The Pro songbook, on the songbook and on a Pro song's page. */
export const UNLOCK_PRO_SONGBOOK = proAsk(ASK_UNLOCK_PRO_SONGBOOK, false);
/** Each book's PDFs, where the library itself is what is sold. */
export const UNLOCK_LIBRARY = proAsk(ASK_UNLOCK_LIBRARY, false);
/** A locked chapter of either book: the reader came to read it. */
export const UNLOCK_CHAPTERS = proAsk(ASK_READ_EVERY_CHAPTER, false);
/** The quiet text link of an inline nudge (goProNudge while monthly is open). */
export const GO_PRO = proAsk(ASK_GO_PRO, false);

/**
 * A locked Pro preview: real content shown faded under a gradient, then one
 * sentence saying what the panel is and a priced lock row. Sells by showing,
 * not by hiding. The gate grammar is the same on every locked surface: what
 * Pro gives here (`gives`), then one priced link to the buy card.
 */
export function LockedPanel({
  label,
  gives,
  children,
  ask = ASK_UNLOCK_WITH_PRO,
  className = "",
  sample = false,
}: {
  /** Mono tape label naming what's inside, e.g. "Per-note accuracy". */
  label: string;
  /** One sentence: what this panel is for the singer, at this point. */
  gives: string;
  children: ReactNode;
  /** The button's words; the price is added (proAsk). */
  ask?: string;
  className?: string;
  /**
   * The preview is a labelled sample drawing, not the singer's own data.
   * There is nothing of theirs to hold back, so it is drawn at full strength:
   * a faded sample demonstrates nothing.
   */
  sample?: boolean;
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-violet/40 bg-panel ${className}`}
    >
      <div className="flex items-center justify-between border-b border-line bg-panel2/60 px-4 py-2.5">
        <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-mut">
          {label}
        </span>
        <ProChip />
      </div>
      <div className="relative">
        <div
          aria-hidden
          className={`pointer-events-none select-none ${sample ? "" : "pb-6 opacity-60"}`}
        >
          {children}
        </div>
        {!sample && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-panel to-transparent"
          />
        )}
      </div>
      {/* In flow, not pinned over the preview: the sentence and a priced
          button wrap to two rows on a 375px phone, and a pinned row that
          grows would cover the chart it is selling. */}
      <div className="px-4 pb-4 sm:px-5">
        <p className="max-w-xl text-sm text-mut">{gives}</p>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <span className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-violet-ink">
            <LockGlyph />
            Pro preview
          </span>
          <LinkButton href={PRO_BUY_HREF} variant="violet" size="sm">
            <ProAskLabel ask={ask} />
          </LinkButton>
        </div>
      </div>
    </div>
  );
}

/** Tiny inline lock tag for list items / song cards that are Pro-only. */
export function ProLockTag() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-violet/40 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-violet-ink">
      <LockGlyph size={11} />
      Pro
    </span>
  );
}

"use client";

import { ReservedLabel } from "@/components/practice/free-cap";
import { useMonthlySignupOpen } from "./use-monthly-signup";
import { proAsk, proPrice, proTerms } from "./price";

/** A priced ask (components/pro/price.ts proAsk) as it reads right now. */
export function useProAsk(ask: string): string {
  return proAsk(ask, useMonthlySignupOpen(false));
}

/** The price alone, for an ask written as a sentence ("Pro (…) removes the cap"). */
export function useProPrice(): string {
  return proPrice(useMonthlySignupOpen(false));
}

/**
 * A priced ask on a button, for a surface that may be in the prerendered
 * HTML. The server and the hydrating render cannot know the monthly window
 * and print the lifetime price; the label it may become after hydration is
 * reserved in the same box (ReservedLabel), so the swap is words only and
 * moves nothing. A surface that only mounts on the client gets the right
 * label on its first render either way.
 */
export function ProAskLabel({ ask }: { ask: string }) {
  const monthlyOpen = useMonthlySignupOpen(false);
  return <ReservedLabel label={proAsk(ask, monthlyOpen)} reserve={proAsk(ask, !monthlyOpen)} />;
}

/** The price alone, reserved like ProAskLabel: for the end of a prerendered sentence. */
export function ProPriceLabel({ before = "", after = "" }: { before?: string; after?: string }) {
  const monthlyOpen = useMonthlySignupOpen(false);
  return (
    <ReservedLabel
      label={`${before}${proPrice(monthlyOpen)}${after}`}
      reserve={`${before}${proPrice(!monthlyOpen)}${after}`}
    />
  );
}

/** The terms line beside a priced card, for the moment it is read. */
export function ProTerms({ closed }: { closed: string }) {
  return <>{proTerms(useMonthlySignupOpen(false), closed)}</>;
}

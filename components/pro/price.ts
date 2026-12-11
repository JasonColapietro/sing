import { formatPrice, MONTHLY_PRICE_LABEL, PRICING } from "@/lib/pro-shared";

/*
 * The price a purchase ask states, in one place. Lifetime Early Access is
 * always on sale; monthly signups are open only inside the window in
 * lib/pro-shared.ts (MONTHLY_SIGNUP_START/END). While that window is open an
 * ask leads with the cheapest way in, which is also what the buy card it
 * lands on leads with; when it closes every ask goes back to the lifetime
 * price by itself (components/pro/use-monthly-signup.ts re-reads the clock).
 *
 * Pure strings, no hooks: server pages, tests and LLM text read the closed
 * state from the constants in components/pro/ui.tsx, and components/pro/
 * price-label.tsx picks the state on the client.
 */

/** The lifetime price as an ask states it. Read from PRICING, never typed. */
export const PRO_PRICE_ONCE = `${formatPrice(PRICING.lifetime.amount)} once`;
/**
 * The monthly price as an ask states it, while monthly signups are open. One
 * monthly tier, so no "from": that read as a teaser rate with dearer tiers.
 */
export const PRO_PRICE_MONTHLY = MONTHLY_PRICE_LABEL;

/** The price an ask states right now. */
export function proPrice(monthlyOpen: boolean): string {
  return monthlyOpen ? PRO_PRICE_MONTHLY : PRO_PRICE_ONCE;
}

/**
 * A priced ask from its words: "Unlock with Pro" becomes "Unlock with Pro: {lifetime} once",
 * or "Unlock with Pro: {monthly}/month" while monthly is on sale.
 */
export function proAsk(ask: string, monthlyOpen: boolean): string {
  return `${ask}: ${proPrice(monthlyOpen)}`;
}

/** The asks' own words, for proAsk and ProAskLabel. */
export const ASK_UNLOCK_WITH_PRO = "Unlock with Pro";
export const ASK_GO_PRO = "Go Pro";
export const ASK_UNLOCK_PRO_PACKS = "Unlock the pro packs";
export const ASK_UNLOCK_PRO_SONGBOOK = "Unlock the Pro songbook";
export const ASK_UNLOCK_LIBRARY = "Unlock all five PDFs";
export const ASK_READ_EVERY_CHAPTER = "Read every chapter";

/**
 * The quiet text link of an inline nudge. While monthly is open it names
 * both plans, as the buy card it lands on shows both.
 */
export function goProNudge(monthlyOpen: boolean): string {
  return monthlyOpen ? proAsk("See Pro plans", true) : proAsk(ASK_GO_PRO, false);
}

/**
 * The terms line beside a priced Pro card or modal. "Never renews" is only
 * true of lifetime, so while monthly is the lead it says both plans exist.
 */
export function proTerms(monthlyOpen: boolean, closed: string): string {
  return monthlyOpen ? "Monthly or lifetime · Voice stays on device" : closed;
}

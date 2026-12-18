/**
 * Which part of the site sent a buyer to /pro. The link carries it as
 * ?from=, the buy button forwards it, and /api/checkout writes it onto the
 * Stripe session as metadata.source, so completed purchases can be counted by
 * the place that asked. A fixed list, never a free-form URL or path: nothing
 * about the visitor is recorded, only which of our own buttons they pressed.
 */
export const PRO_SOURCES = ["range-result", "practice"] as const;

export type ProSource = (typeof PRO_SOURCES)[number];

export function isProSource(value: unknown): value is ProSource {
  return typeof value === "string" && (PRO_SOURCES as readonly string[]).includes(value);
}

/** The /pro buy card, tagged with where the visitor came from. */
export function proBuyHref(source?: ProSource): string {
  return source ? `/pro?from=${source}#buy` : "/pro#buy";
}

/** The source named in a /pro URL's query string, or null if it is not one of ours. */
export function proSourceFromSearch(search: string): ProSource | null {
  const from = new URLSearchParams(search).get("from");
  return isProSource(from) ? from : null;
}

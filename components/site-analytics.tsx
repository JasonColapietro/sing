"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";

/** Keeps the page address and drops its query and fragment, which can carry a visitor's own state. */
export function withoutQuery(event: BeforeSendEvent): BeforeSendEvent {
  const url = new URL(event.url);
  return { ...event, url: `${url.origin}${url.pathname}` };
}

/** Cookieless page counts from Vercel Web Analytics. */
export function SiteAnalytics() {
  return <Analytics beforeSend={withoutQuery} />;
}

"use client";

import { useMonthlySignupOpen } from "@/components/pro/use-monthly-signup";
import { formatPrice, MONTHLY_OFFER_SENTENCE, PRICING } from "@/lib/pro-shared";

/**
 * The homepage's one price statement. The server passes whether the holiday
 * monthly offer was open when the page was (re)built (app/page.tsx
 * revalidates hourly); after hydration the browser's own clock decides, so
 * the monthly sentence goes away at the deadline even on a cached copy. The
 * words, renewal term and deadline included, come from lib/pro-shared.ts.
 */
export function HomeProPricing({ initialMonthlyOpen = false }: { initialMonthlyOpen?: boolean }) {
  const monthlyOpen = useMonthlySignupOpen(initialMonthlyOpen);
  return (
    <p className="mt-6 max-w-xl text-sm text-mut">
      {monthlyOpen && `${MONTHLY_OFFER_SENTENCE} `}
      Lifetime access costs {formatPrice(PRICING.lifetime.amount)} once.
    </p>
  );
}

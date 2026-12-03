"use client";

import { useMonthlySignupOpen } from "@/components/pro/use-monthly-signup";
import { formatPrice, PRICING } from "@/lib/pro-shared";

/** The cached homepage always has a valid price; hydration adds the live offer. */
export function HomeProPricing() {
  const monthlyOpen = useMonthlySignupOpen(false);
  return (
    <p className="mt-6 text-sm text-mut">
      {monthlyOpen && `Join for ${formatPrice(PRICING.monthly.amount)}/month through December 31, 2026 (Eastern time). `}
      Lifetime access costs {formatPrice(PRICING.lifetime.amount)} once.
    </p>
  );
}

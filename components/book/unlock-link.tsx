"use client";

import type { ComponentProps } from "react";
import { PRO_BUY_HREF, UNLOCK_BOTH_BOOKS } from "@/components/pro/ui";
import { useMonthlySignupOpen } from "@/components/pro/use-monthly-signup";
import { LinkButton } from "@/components/ui";
import { formatPrice, PRICING } from "@/lib/pro-shared";

export function BookUnlockLink(props: Pick<ComponentProps<typeof LinkButton>, "size" | "variant">) {
  const monthlyOpen = useMonthlySignupOpen(false);
  return (
    <LinkButton href={PRO_BUY_HREF} {...props}>
      {monthlyOpen
        ? `Unlock both books from ${formatPrice(PRICING.monthly.amount)}/month`
        : UNLOCK_BOTH_BOOKS}
    </LinkButton>
  );
}

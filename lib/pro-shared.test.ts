import { describe, expect, it } from "vitest";
import {
  PRICING,
  formatPrice,
  isCheckoutPlan,
  isPlanOnSale,
  isProPlan,
  getProFaq,
  lifetimeMonthsEquivalent,
  MONEY_BACK_DAYS,
  MONEY_BACK_POLICY_URL,
  PRO_FAQ,
  proHeadline,
  proHeadlineLong,
} from "./pro-shared";

describe("formatPrice", () => {
  it("keeps the cents when there are cents", () => {
    expect(formatPrice(9.99)).toBe("$9.99");
    expect(formatPrice(6.5833333)).toBe("$6.58");
  });

  it("drops a trailing .00, which reads as a typo on a whole-dollar price", () => {
    expect(formatPrice(79)).toBe("$79");
    expect(formatPrice(0)).toBe("$0");
  });
});

describe("PRICING", () => {
  it("keeps the Early Access offers on their intended billing shapes", () => {
    expect(PRICING.monthly.amount).toBe(4.99);
    expect(PRICING.monthly.interval).toBe("month");
    expect(PRICING.lifetime.amount).toBe(79);
    expect(PRICING.lifetime.interval).toBe("one_time");
  });
});

describe("isProPlan", () => {
  it("keeps annual as a restorable entitlement while adding lifetime", () => {
    expect(isProPlan("monthly")).toBe(true);
    expect(isProPlan("annual")).toBe(true);
    expect(isProPlan("lifetime")).toBe(true);
    expect(isProPlan("weekly")).toBe(false);
  });
});

describe("isCheckoutPlan", () => {
  it.each([
    ["2026-12-02T04:59:59.999Z", false],
    ["2026-12-02T05:00:00.000Z", true],
    ["2027-01-01T04:59:59.999Z", true],
    ["2027-01-01T05:00:00.000Z", false],
  ] as const)("checks new monthly signups at %s", (at, expected) => {
    expect(isPlanOnSale("monthly", Date.parse(at))).toBe(expected);
    expect(isPlanOnSale("lifetime", Date.parse(at))).toBe(true);
  });

  it("recognises monthly and lifetime but never annual", () => {
    expect(isCheckoutPlan("monthly")).toBe(true);
    expect(isCheckoutPlan("lifetime")).toBe(true);
    expect(isCheckoutPlan("annual")).toBe(false);
  });
});

describe("Early Access headline", () => {
  it("shows only the lifetime price without implying a lifetime subscription", () => {
    expect(proHeadline()).toBe("$79 once for lifetime access");
    expect(proHeadlineLong()).toBe(
      "Early Access: $79 once for lifetime access",
    );
  });
});

describe("lifetimeMonthsEquivalent", () => {
  const priced = (monthly: number, lifetime: number) => ({
    monthly: { ...PRICING.monthly, amount: monthly },
    lifetime: { ...PRICING.lifetime, amount: lifetime },
  });

  it("counts the months of monthly that cost more than lifetime: 16 x $4.99 = $79.84 > $79", () => {
    expect(lifetimeMonthsEquivalent()).toBe(16);
    expect(16 * 499).toBeGreaterThan(7900);
    expect(15 * 499).toBeLessThan(7900);
  });

  it("gives no count when the prices divide exactly, where 'less than' would be false", () => {
    expect(lifetimeMonthsEquivalent(priced(5, 80))).toBeNull();
    expect(lifetimeMonthsEquivalent(priced(0, 79))).toBeNull();
    expect(lifetimeMonthsEquivalent(priced(9.99, 79))).toBe(8);
  });
});

describe("money-back FAQ", () => {
  it("quotes Suede's published 90-day policy and sits in the FAQ whether or not monthly is open", () => {
    expect(MONEY_BACK_DAYS).toBe(90);
    expect(MONEY_BACK_POLICY_URL).toBe("https://suedeai.ai/terms#money-back-policy");
    const refund = PRO_FAQ.find((item) => item.id === "refund");
    expect(refund?.q).toBe("What if Pro isn't right for me?");
    expect(refund?.a).toMatch(/^Suede offers a full refund within 90 days of purchase, with no return fees\./);
    // A subscriber's paid months are refundable under the same policy
    // (suedeai.org/refund-policy), which the monthly Stripe page also names.
    expect(refund?.a).toContain("its paid months fall under the same 90-day policy");
    expect(refund?.a).not.toMatch(/no questions asked|guarantee/i);
    for (const open of [true, false]) {
      expect(getProFaq(open).find((item) => item.id === "refund")).toEqual(refund);
    }
  });
});

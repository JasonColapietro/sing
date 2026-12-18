# Measuring what turns visits into Pro

Status: plan. The purchase-source tag ships in this branch. Everything else here needs an owner decision.

## What can be measured today

**Observed (2026-12-18):**

- The site has no analytics script, no cookies for tracking and no email capture. Organic sessions, landing pages and click-through cannot be counted anywhere.
- Stripe live mode records each completed checkout with `metadata.app = suede-sing`, plus `plan` and `offer`.
  - Real purchases so far: 3. One lifetime ($79, Oct 14). Two monthly ($4.99: Oct 2, later cancelled; Dec 3, active). The owner's own $79 on Dec 11 is excluded.
  - Refunds: 0.

**Not available:** visits, landing pages, search queries, and AI-answer citations. Any rate per visit is therefore **unknown**, not zero.

## What this branch adds

Each Pro link that knows where it sits now carries `?from=<source>`. The buy button forwards it, and `/api/checkout` writes it to the Stripe session as `metadata.source`. It is also copied to the payment intent (lifetime) or the subscription (monthly).

- **Sources** are a fixed list in `lib/pro-source.ts`:
  - `range-result`: the new Pro card under every range-test result.
  - `practice`: the full Pro card at the end of practice sessions.
- **Anything else is dropped**, including URLs, paths and free text. Nothing about the visitor is stored, only which of our own buttons they pressed.
- **No source** means the buyer came from somewhere untagged: the nav, the homepage, /pro directly, or a gate. Report that as "untagged", not as "organic".

## The evidence chain

Read top to bottom. Each step's denominator is the step above it.

| Step | Event | Where it is counted | Available now? |
|---|---|---|---|
| 1 | Eligible landing session (search or AI referral) | Web analytics | No |
| 2 | Range test completed | Web analytics, as a custom event | No |
| 3 | Pro card shown on the result (non-members only) | Web analytics | No |
| 4 | Pro card clicked (`/pro?from=range-result`) | Web analytics, as a pageview with its query | No |
| 5 | Checkout started | `/api/checkout` request with `from` | Stripe, sessions created (incomplete ones included) |
| 6 | Purchase | Stripe completed session, `metadata.source` | **Yes** |
| 7 | Refund or cancellation | Stripe refunds and subscription status | **Yes** |

Report counts and rates side by side. Keep purchases in the same session separate from purchases on a later visit. The tag survives only within the /pro visit that carried it, so a buyer who leaves and returns later shows up as untagged.

## Headline number

Revenue per 1,000 organic sessions = attributed net revenue ÷ organic sessions × 1,000, over the same dates.

- **Net revenue:** count lifetime at $79 less refunds. Count monthly as the invoices actually paid in the window, not a projected lifetime value.
- **Organic sessions:** unknown until step 1 exists, so the headline stays **unknown**. Don't estimate it.

## Settings for comparing periods

- **Time zone:** America/New_York, the same zone as the monthly deadline.
- **Baseline:** 2026-10-01 to 2026-12-18. That is 3 purchases, with no source recorded.
- **First tagged window:** from this branch's deploy date to 2027-01-31.
  - The monthly offer closes on Dec 31, so January sells lifetime only. Compare plan mixes separately, never as one total.
- **Attribution window:** the /pro visit itself. No cross-device or cross-session stitching.
- **Duplicates:** count one purchase per checkout session. A second purchase by an existing buyer (it happened in testing) is a duplicate, not a new customer.

## Decisions for the owner

1. **Turn on a cookieless pageview counter** for steps 1–4. Vercel Web Analytics is one option: it needs a switch in the Vercel project and a one-line `<Analytics />` in `app/layout.tsx`. Check the privacy policy wording before turning it on.
2. **Connect Google Search Console** (and Bing Webmaster Tools, which reports AI-answer citations) for query and landing-page counts. These are read-only aggregate reports. Record each export's date, surface and locale. A count of cited pages is not a ranking.
3. **Revisit at 30 purchases or 90 days, whichever comes first.** Below that, any difference between sources is noise.

## How to read the Stripe side

In Stripe, run Payments > Checkout sessions, filtered to completed sessions with metadata `app = suede-sing`, and group by `metadata.source`. The same breakdown is available through the Stripe connector in a Claude session.

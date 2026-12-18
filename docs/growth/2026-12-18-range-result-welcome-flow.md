# Range-result welcome flow (draft, activation blocked)

Status: draft copy and rules only. Nothing here is wired up, scheduled or sent.

## Why it is blocked

What exists on main (e53bedd), checked 2026-12-18:

- **No signup form.** Sing collects no email for marketing. Clerk accounts hold an email for sign-in, and Stripe holds a buyer's email for the receipt. Neither is permission to market, and this flow must never be fed from them.
- **No consent record.** There is nowhere to store who agreed to what, or when.
- **No sender.** No email provider is in `package.json`, and the dormant intake spec (`docs/superpowers/specs/2026-10-25-lead-intake-dormant-design.md`) keeps identity and consent reconciliation on hold.

To activate, the owner needs to approve all of these:

1. An email provider with double opt-in and one-click unsubscribe.
2. A signup form (below).
3. A privacy-policy line on suedeai.org/privacy covering the list.
4. A synthetic QA pass (end of this doc).

## Source form

Put the signup on the range-test result, under the result card. That is where every singer profile's range test ends.

- **Offer:** "Email me my range result." The email delivers what the visitor already sees: their lowest and highest notes, their starting middle band and the warmup the result recommends. It promises nothing new.
- **Fields:** email only.
- **Consent copy (unticked checkbox, separate from the delivery):** "Also send me practice tips from Suede Sing, about one email a week. Unsubscribe anytime." The result email is sent either way. Marketing emails go only to people who ticked the box *and* confirmed by email.
- **After submit:** "Check your inbox to confirm." The result stays on screen. Nothing redirects.
- **A way past it:** the existing "Download image" and save-in-browser options stay. Nobody has to give an email to keep their result.

## States

| State | What they get |
|---|---|
| Submitted, not yet confirmed | Only the confirmation email. Nothing else until they click it. |
| Confirmed, delivery only (box not ticked) | Email 1, then nothing. |
| Confirmed with marketing consent, came from the range result | Emails 1–3. |
| Confirmed, source unknown | Email 1 without the range details, then 2–3. |
| Unsubscribed, bounced, or already Pro | Suppressed. Pro buyers stop at the next send. Match on the Stripe `metadata.app = suede-sing` checkout email, checked at send time. |

## Sequence

Delays count from confirmation. Each email has one call to action.

### Email 1: delivery (right after confirmation)

- **Subject:** Your vocal range: {low} to {high}
- **Preheader:** Plus where to start practicing
- **Body:**
  > Here's what you reached today: {low} at the bottom, {high} at the top.
  >
  > Those are your furthest clear notes, not the notes you can hold a phrase on. Start in the middle, around {workLow}–{workHigh}. That's a starting guess, not a measurement. Find your comfortable band by ear in the pitch studio.
  >
  > The warmup your result suggests is {warmupTitle}: {warmupWhy}
  >
  > Retest in a few weeks to see what moved. The range test is free and has no daily limit.
- **CTA:** Start {warmupTitle} → `/warmups?exercise={warmupId}`

### Email 2: apply it (day 2, consent only)

- **Subject:** One verse, recorded twice
- **Preheader:** A five-minute way to hear your own range
- **Body** (from the public practice example on `/pro/books/the-measured-voice`):
  > A range test tells you which notes you reached today. Which ones could you sing through a whole verse?
  >
  > Choose one verse and record it in a comfortable key. Mark the words where your voice changes register. Come back to the same verse in a couple of weeks and record it again.
  >
  > The recorder keeps your takes in this browser and never uploads them.
- **CTA:** Open the recorder → `/recorder`

### Email 3: Pro (day 5, consent only, not sent to Pro members)

- **Subject:** A daily plan built around your range
- **Preheader:** Every step of it, no daily limit
- **Body:**
  > The free plan counts warmups and songs toward {FREE_DAILY_MINUTES} minutes of guided practice a day. Suede Pro removes that limit and adds every step of the adaptive daily plan, per-note analytics, take pitch analysis and cloud sync, plus two books and three practice workbooks, five PDFs to keep.
  >
  > Suede Pro is $79 once for lifetime access. It never renews, and it carries a 90-day money-back policy.
  >
  > *[Only if sent on or before December 31, 2026, Eastern time:]* Or $4.99/month, renewing monthly until you cancel. Monthly sign-ups close December 31, 2026 (Eastern time).
- **CTA:** See Suede Pro → `/pro?from=email-welcome#buy`
  - Add `email-welcome` to `PRO_SOURCES` in `lib/pro-source.ts` when this flow goes live, so these purchases show up as their own source.

Every price, limit and feature above is taken from `lib/pro-shared.ts`, `lib/pro-inventory.ts` and the Stripe product description. If those change, update this copy from them; don't edit the numbers by hand.

## Rules

- **Trigger:** the email confirmation click, never the form submit.
- **No re-entry:** a second signup with the same address resends Email 1 and doesn't restart the sequence.
- **Stop when:** they unsubscribe, an email bounces, they buy Pro (check just before each send), or they report spam.
- **If confirmation is late:** if the confirm event arrives more than 24 hours after submit, send Email 1 only and start the day count from then.
- **Don't double up:** skip Email 3 if they visited `/pro?checkout=success` (from Stripe) since signing up.
- **Branching:** use verified link clicks only, never opens. One optional branch: someone who clicked Email 1's warmup gets Email 2 as written; someone who didn't gets Email 1's CTA again in place of Email 2.

## QA before activation (synthetic addresses only)

Run one synthetic signup per case:

1. Submitted but never confirmed: no emails after the confirmation email.
2. Confirmed, delivery only: Email 1 only.
3. Confirmed with consent: Emails 1–3 on schedule.
4. Same address signs up twice: no duplicate sequence.
5. Unsubscribes after Email 1: nothing more arrives.
6. Already Pro: Email 3 suppressed.
7. Email 3 sent after the monthly deadline: lifetime only, no monthly line.

## How to judge it

Measure results per confirmed subscriber, not per open:

- Email 1 warmup clicks per confirmed subscriber.
- Pro purchases with `source = email-welcome` per consenting subscriber.
- Unsubscribes and spam reports per send, as the guardrail.

With three customers to date, the counts will be small for a long while. Read them as a direction, not as proof.

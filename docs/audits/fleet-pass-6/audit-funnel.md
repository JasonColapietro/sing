# Fleet pass 6 · Conversion funnel and offer copy

Scope: `app/page.tsx`, `components/landing/*`, `app/pro/*`, `components/pro/*`, `lib/pro.ts`, `lib/pro-shared.ts`, `lib/pro-inventory.ts`, `components/practice/free-cap.tsx`, `components/nav.tsx`, `components/site-footer.tsx`, `lib/comparisons.ts` + `app/compare/*` (vs/alternatives), `app/guides/[slug]` + `lib/blog/posts/*` (beginner/best-of), and every Pro-ask render site found by grep. Branch `fleet-pass-6` at `2711c51`. Read-only. Line numbers come from `cat -n` / `grep -n` on this tree. Production was measured on 2026-12-11 with Playwright (scripts and screenshots were kept outside the repo: `measure.js`, `shots.js`, `home.json`, `routes375.json`, `*.png`).

**The offer, from code.** Lifetime is `$79` once (`lib/pro-shared.ts:107-111`) and is always on sale. Monthly is `$4.99`, billed monthly (`:102-106`), and new signups are open from 2026-12-02 until 2027-01-01 00:00 ET (`:124-129`). Renewal runs "at that rate until you cancel" (`getProFaq`, `:246`). Every plan includes 2 books (55 chapters, 110,240 words: `lib/pro-inventory.ts:34-55`) plus 3 workbooks (`lib/workbooks.json`; 14 lessons each = 42, and each PDF is 32 pages, both verified from `content/`). That makes 5 PDFs to keep, and monthly members keep them after their membership ends (`pro-client.tsx:559-560`). The money-back window is 90 days (`pro-shared.ts:137`). Annual is legacy-only.

---

## 1. Offer-consistency table

Legend: ✅ consistent · ⚠️ true but stale or understated · ❌ contradicts the offer or omits a material term.

### 1a. What's included (books / workbooks / PDFs)

| Where | Value as written | OK? |
|---|---|---|
| `lib/pro-shared.ts:215` FAQ "included" (/pro + FAQPage) | "The Measured Voice and The Voice Atlas in full … three practice workbooks … All five PDFs are yours to keep." | ✅ |
| `lib/pro-shared.ts:197` FAQ "need-pro" (/pro "Before you decide" + FAQPage) | "…and **the two books** that explain what the numbers mean." | ⚠️ omits workbooks |
| `app/page.tsx:314` homepage teaser bullet | "Both books and three practice workbooks to download and keep." | ✅ |
| `app/page.tsx:348` homepage cover link | "Explore all five titles included with Pro →" | ✅ |
| `app/page.tsx:164` homepage FAQ | "…and the Suede Sing books and workbooks to keep." | ✅ |
| `pro-client.tsx:80` PHONE_LEDE | "adds two books and three workbooks to keep." | ✅ |
| `pro-client.tsx:1227-1231` /pro hero | "Every Pro plan includes two books and three practice workbooks you can download and keep." | ✅ |
| `pro-client.tsx:127` buy card bullet | "Both books in full (55 chapters, 110,240 words) plus three practice workbooks. Keep all five PDFs." | ✅ |
| `pro-client.tsx:1337` plans blurb (monthly open) | "Monthly and lifetime Pro both include The Measured Voice and The Voice Atlas … take home all three practice workbooks." | ✅ |
| `unlock-stack.tsx:60` library lede | "Choose from **42** workbook lessons … keep all five PDFs." | ✅ value, but a hand-typed literal outside `pro-inventory` |
| `unlock-stack.tsx:175` | "**32-page** workbook" | ✅ value, literal |
| `lib/pro.ts:695` PLAN_ROWS | "3 PDFs, 42 lessons" | ✅ value, literal |
| `lib/pro.ts:615-616` PRO_PERKS "book" | "Inside the two books … 55 chapters and 110,240 words" | ✅ (book-only claim under the library) |
| `moments.tsx:244` modal | "Two books and three workbooks. Keep all five PDFs." | ✅ |
| `components/book/cta.tsx:35`, `components/atlas/cta.tsx:34` | "Every Pro plan includes both books and three workbooks as PDFs to keep." | ✅ |
| `app/pro/page.tsx:58,127` JSON-LD | "All five PDFs are included with every Pro plan." / "two books and three practice workbooks with five downloadable PDFs" | ✅ |
| `app/pro/page.tsx:29` **/pro meta description** | "…take pitch analysis and **two books**. $79 once for lifetime access." | ⚠️ search snippet undersells |
| `app/pro/opengraph-image.tsx:20` **/pro OG card** | "Full coach plan, per-note accuracy, take analysis, **two books**" | ⚠️ |
| `components/practice/free-cap.tsx:42-43` CAP_BENEFIT (cap wall) | "…the pro warmup packs and **both books**." | ⚠️ highest-intent screen omits the workbooks |
| `free-cap.tsx:262-265` CapSlide (inline copy of the same) | "…the pro warmup packs and **both books**." | ⚠️ plus a duplicated literal |
| `lib/stripe.ts:183-184` **Stripe Checkout description** | "…take pitch analysis, **two books with PDFs**, cloud sync." | ⚠️ documented owner to-do at `:173-180` |
| `lib/comparisons.ts:108` SUEDE_FACTS.lessons (every vs/alt table) | "Suede Pro adds **two singing books** in full." | ⚠️ |
| `lib/comparisons.ts:123` SUEDE_EDGES.once (vs pages) | "Every Pro plan includes **both books with downloadable PDFs**…" | ⚠️ |
| `lib/comparisons.ts:518` vs FAQ answer (FAQPage) | "Every Pro plan includes **both books and their PDFs**…" | ⚠️ |
| `lib/llms-txt.ts:204, 232` | "the two books included with Suede Pro" / "both books in full with PDFs" | ⚠️ |
| `app/book/page.tsx:173`, `app/atlas/page.tsx:305` | "**Pro includes two books.**" | ⚠️ the BookCta on the same page says "both books and three workbooks" |
| `app/changelog/page.tsx:709` Pro card | "Guided practice with no daily clock, **both books in full**, the pro warmup packs…" | ⚠️ |

### 1b. Price, plans and renewal terms

| Where | Value as written | OK? |
|---|---|---|
| `pro-shared.ts:227` FAQ "price", closed state | "$79 for lifetime access. Monthly signups are closed. Existing subscribers keep their rate…" | ✅ (shown only after Jan 1) |
| `pro-shared.ts:246` FAQ "price", open state | "Join for $4.99 a month through December 31, 2026 (Eastern time). Your membership **renews at that rate until you cancel**. Lifetime … $79 once." | ✅ the canonical wording |
| `components/landing/pro-pricing.tsx:11-12` **homepage price line** | "Join for $4.99/month through December 31, 2026 (Eastern time). Lifetime access costs $79 once." | ❌ **no renewal term**; "through Dec 31" can read as the price ending, not the signup window |
| `pro-client.tsx:84,87` /pro hero + card | "Subscribe for $4.99/month" · "Holiday offer: monthly signups end December 31, 2026 (Eastern time). Renews monthly until you cancel." | ✅ |
| `pro-client.tsx:96,1463` | "Less than 16 months of the monthly plan, and yours for good." | ✅ |
| `pro-client.tsx:1459` | "One payment. Lifetime Pro. No renewal." | ✅ |
| `pro-client.tsx:1825-1826` final CTA terms | "Monthly renews until you cancel · 90-day money-back policy" | ✅ |
| `components/pro/price.ts:19,31` every priced ask | "Go Pro, **from** $4.99/month" · "Unlock with Pro, **from** $4.99/month" | ⚠️ "from" implies tiers; there is one monthly price |
| `free-cap.tsx:30` cap wall button | "Keep practicing today with Pro, **from** $4.99/month" | ⚠️ same |
| `price.ts:55` UpgradeCard and modal terms | "Monthly or lifetime · Voice stays on device" | ✅ |
| `site-footer.tsx:63` (every page) | "Suede Pro online vocal coach, $79 once" | ⚠️ lifetime only, while every in-page ask leads with monthly |
| `app/compare/[slug]/page.tsx:107-108`, `app/compare/page.tsx:59-60` | "Suede Pro: $79 once" | ⚠️ lifetime only (by design per `comparisons.ts:96`), but it differs from every room ask |
| `lib/comparisons.ts:102` SUEDE_FACTS.price (every vs/alt table, prerendered, `dynamicParams=false`) | "Monthly membership is $4.99 a month for signups through December 31, 2026 (Eastern time)." | ❌ **hard-coded**: no clock check, false from Jan 1; also no renewal term. Confirmed live on `/compare/suede-sing-vs-yousician` |
| `lib/llms-txt.ts:155-158` (llms.txt, `force-static`) | "…or $4.99 a month for signups through December 31, 2026 … renew at that rate until canceled" | ❌ hard-coded, false from Jan 1 |
| `lib/comparisons.ts:121-123` SUEDE_EDGES.once | title "Pay once, keep it" | ✅ true of lifetime, silent on monthly |
| `components/landing/ios-band.tsx:27-33` homepage | "An **optional monthly or annual Pro subscription** adds {N} vocal exercises…" (this is the Android app's store subscription) | ❌ a second, different "Pro" with an annual plan, two sections below the Suede Pro offer that has no annual plan |
| "Early Access" label: `app/page.tsx:297`, `pro-client.tsx:1134`, `:1418` (buy-card badge), `changelog/page.tsx:707` | "Suede Pro · Early Access" above copy that now leads with the holiday monthly plan | ⚠️ never explained; it names the lifetime sale (`pro-shared.ts:115-120`) |
| `app/changelog/page.tsx:707,713` Pro card | "Early Access: $79 once for lifetime access" · "Go Pro: $79 once" | ⚠️ ignores the open monthly offer |

### 1c. Other claims (coach plan, limit, analytics)

| Claim | Where | Consistent? |
|---|---|---|
| Free = first two steps of the coach plan; Pro = every step | PLAN_ROWS `pro.ts:655`, /pro hero `pro-client.tsx:1224-1227`, modal `moments.tsx:236-238`, singer comment | ✅. No surface sells it as "not just the first two steps" any more |
| 5 free guided minutes, Pro removes the limit | hero `hero-split.tsx:104-106`, FAQ, cap wall, PLAN_ROWS | ✅ |
| Per-note chart has no time axis; only the range is charted over months | teaser `page.tsx:312`, paths `paths.tsx:77`, card `:137` | ✅ |
| 59 pro exercises in 8 packs; 7 Pro programs | `pro-inventory.ts`, card, PLAN_ROWS | ✅ derived |
| "Pro songbook" ask | `app/songs/page.tsx:84-96` | ✅ dead branch (`PRO_SONGS = []`, `songs/data.ts:958`) |

**Pages still describing the old offer:** the Stripe Checkout description, /pro meta and OG image, the vs/alternatives data (`comparisons.ts` lessons, edges and FAQ), llms.txt, the cap wall/slide, /book and /atlas "The other book" cards, and the changelog Pro card. All of them say "two books" or "both books" with no workbooks. No surface says "two PDFs", "both PDFs" (except a dated changelog story, `changelog/page.tsx:169`, which is fine) or "sold out" outside the dated changelog entry. Every word count is derived from `BOOKS`.

---

## 2. Pass-5 status

| # | Pass-5 finding | Status | Evidence now |
|---|---|---|---|
| P1-1 | "first two steps" on warmup results and Stripe | **FIXED** | Warmup summaries now read "The coach's full daily plan: every step, built from your own scores." (`warmups/session-summary.tsx:542`, `routine-summary.tsx:218`). Stripe reads "every step of the adaptive daily plan" (`lib/stripe.ts:184`). The UpgradeCard body still explains internals ("Tomorrow's three and Today's warmup already read your recent scores on the free plan…", `session-summary.tsx:544`), see P3-6. |
| P1-2 | UpgradeCard prints the price twice | **FIXED** | Button `proAsk("Go Pro")` → "Go Pro: $79 once" / "Go Pro, from $4.99/month"; terms "Lifetime access · Never renews" or "Monthly or lifetime · Voice stays on device" (`components/pro/ui.tsx:116-121`). |
| P1-3 | Homepage teaser says each perk twice | **FIXED** | The lede is "Free scores every session and charts your weekly trend. Pro adds:" and "No daily limit" is the first bullet (`page.tsx:303-314`). The heading and bullet 2 still overlap ("full plan" twice), see P3-1. |
| P2-1 | /pro hero priced button only scrolls | **FIXED** | The hero buttons call `goPro("hero", …)` (`pro-client.tsx:1237-1249`). |
| P2-2 | Inline nudge sentences in 11px uppercase mono | **FIXED** | `ProInlineNudge` is `text-sm text-mut` sentence case (`gate.tsx:151`); `FreeAllowance` is `text-sm` (`free-cap.tsx:70`). ProWhisper stays mono but is only 6 words. |
| P2-3 | Modal says "every step" twice, terms four ways | **PARTLY** | The terms are fixed (`moments.tsx:259-276`). The body "Pro lays out every step" (`:237`) and bullet "The coach's full daily plan: every step, built from your own scores." (`:243`) still say it twice. |
| P2-4 | /pro repeats the "stay free, with no clock" clause | **FIXED** | It is only in the final CTA now (`pro-client.tsx:1772`). |
| P2-5 | Perks grid restates the buy card | **FIXED (structurally)** | The grid is gone. ProShowcase and UnlockStack now *show* claims. Perks still appear in PHONE_LEDE + hero paragraph (both on a phone, see P2-4 new), the card (8), UnlockStack claims, PLAN_ROWS (15) and FAQ. |
| P2-6 | Two priced buttons on a capped song summary | **FIXED** | `songs/session-summary.tsx:509` (`!againUnavailable` = not capped) and `warmups/session-summary.tsx:537` (`!capped`). |
| P2-7 | /range tells a "Start singing" arrival to switch modes | **PARTLY** | The pitch gate now shows `TraceFigure` "What the pitch meter draws for you" (`pitch-meter.tsx:860-862`). The intro still says "Choose Range test to start, or Pitch to check a single note live" (`voice-test.tsx:165-169`). |
| P2-8 | iPhone band shows the website, no Android badge | **PARTLY** | It now has a Play link and an Android paragraph (`ios-band.tsx:27-53`), but the image is still the web `room-range.png` (`:58-66`) and the Play link is a text link beside an App Store badge. The Android paragraph adds a second "Pro" (see P2-2 new). |
| P3-1 | "Early Access" printed and never explained | **STILL OPEN (worse)** | 4 places, and it now sits on top of a monthly holiday offer (see 1b). |
| P3-2 | Locked items link to the /pro top | **PARTLY** | Warmup packs, songs, programs and book now use `PRO_BUY_HREF`. Still `/pro`: `learn/module-practice.tsx:45, 83, 200`, `app/learn/page.tsx:270`, `app/learn/voice/page.tsx:153`, `compare/parts.tsx:164`. |
| P3-3 | Comparison heading/lede say the same | **FIXED** | "Compare singing apps for your next practice" / "See what each app is built for, where it runs and how it is priced." (`page.tsx:417-421`). |
| P3-4 | Two stacked mono kickers | **FIXED** | One line inside the H1 (`hero-split.tsx:80-86`). |
| P3-5 | Grid lede re-lists the grid | **FIXED** | "Open a room, allow the mic, and sing. Each one runs in your browser." (`page.tsx:364`). |
| P3-6 | Path payoff, three structures | **FIXED** | "Then let Pro add the detail: …" (`paths.tsx:76-77`). |
| P3-7 | Lesson pages show Pro asks to owners | **STILL OPEN** | `module-practice.tsx` has no `NotPro` (grep finds 0); `GuidedCapNote` (`:40-49`) and `:80-87` render for owners. |
| P3-8 | Stale comments name the deleted banner | **STILL OPEN** | `components/weekly-report-card.tsx:39, 154`. |
| (P4 carry) | Song card conditional, 31 words | **STILL OPEN** | `page.tsx:93`, still `hidden sm:block` (`:384`). |
| (P4 carry) | Range-test CTA label variants | **STILL OPEN** | 8 variants: "Take the 2-minute range test" ×15, "Retake the range test" ×11, "Take the range test" ×7, "Start free range test" ×6, "Find my vocal range" ×5, "Free vocal range test" ×3, "Test my range" ×1, "Test your range free" (compare). |
| (P4 carry) | /extension has no screenshot | **STILL OPEN** | 0 `<Image>` in `app/extension/page.tsx`. |
| Rules R1–R7 | Ask rationing | R1 ✅ R2 ✅ (no ProWhisper on the warmups gate) R3 ✅ (range nudge and recorder whisper/nudge removed) R4 ✅ (`warmups-client.tsx:945`, `songs-client.tsx:442`) R5 ✅ (`studio-client.tsx:492`) **R6 ✗** (module-practice) **R7 partly** (`components/pro/slot.tsx` exists; only `/progress` uses it, `progress-client.tsx:924-1148`) |

---

## 3. New findings (ranked)

### P1

**P1-1 · Holiday monthly copy is hard-coded on prerendered pages and becomes false on January 1**
`lib/comparisons.ts:102`, `lib/llms-txt.ts:155-158` (+ `app/llms.txt/route.ts:19` `force-static`, `app/compare/[slug]/page.tsx:46` `dynamicParams = false`)
Quoted (live on every vs/alternatives table): "Free plan. Suede Pro costs $79 once for lifetime access. Monthly membership is $4.99 a month for signups through December 31, 2026 (Eastern time)." Neither string checks `isPlanOnSale("monthly")`, so a redeploy after Jan 1 keeps it. /pro (`force-dynamic` + `getProFaq`) and the homepage (client clock) switch on their own; these two do not. That is 12 comparison pages, the hub and llms.txt.
Fix: build both from one helper in `lib/pro-shared.ts`, e.g. `monthlyOfferLine(now)`, that returns "" once the window closes. Give the compare routes `export const revalidate = 3600` (or make them dynamic) so the switch happens without a deploy, and do the same for `llms.txt` (drop `force-static` or revalidate hourly). Add a fake-timer test on 2027-01-01 that asserts no "$4.99" in `SUEDE_FACTS.price` / `proPriceLine()`. Deadline: before 2027-01-01 00:00 ET (20 days).
Effort: S–M. Pins: `lib/llms-txt.test.ts` and `lib/ai-instructions-page.test.ts` ("signups through December 31"), `app/changelog/page.test.tsx` (dated entry, keep).

**P1-2 · The homepage's only price statement leaves out renewal and reads as a promo price that ends**
`components/landing/pro-pricing.tsx:11-12`
Quoted: "Join for $4.99/month through December 31, 2026 (Eastern time). Lifetime access costs $79 once." It can be read as "$4.99 until Dec 31" (then what?), and it never says the plan renews. Every other monthly statement carries the term: /pro "Renews monthly until you cancel" (`pro-client.tsx:87`) and the FAQ "renews at that rate until you cancel" (`pro-shared.ts:246`). Round 27 shipped "honest buyer reassurance" everywhere else.
Fix: "Monthly: $4.99 a month, renews until you cancel; signups close December 31 (Eastern time). Lifetime: $79 once." (or reuse the `getProFaq` open-state sentence). Keep the server render lifetime-only.
Effort: S. Pins: `components/landing/pro-claims.test.tsx:53` expects "$4.99/month through December 31, 2026 (Eastern time)" (update), `:44, :57` (closed state, keep).

### P2

**P2-1 · The pre-purchase surfaces still sell "two books", not the five-title library**
`lib/stripe.ts:184` (Checkout), `app/pro/page.tsx:29` (meta), `app/pro/opengraph-image.tsx:20` (OG), `free-cap.tsx:43, 263-264` (cap wall/slide), `lib/comparisons.ts:108, 123, 518`, `lib/pro-shared.ts:197`, `lib/llms-txt.ts:204, 232`, `app/book/page.tsx:173`, `app/atlas/page.tsx:305`, `app/changelog/page.tsx:709`
Quoted: Stripe "…take pitch analysis, two books with PDFs, cloud sync."; cap wall "…the pro warmup packs and both books."; vs edge "Every Pro plan includes both books with downloadable PDFs…". The homepage, /pro and the modal all now say "two books and three workbooks … all five PDFs". The cap wall is the highest-intent moment and the Stripe page is the last thing a buyer reads, and both undersell.
Fix: one inventory phrase, e.g. `LIBRARY_LINE = "two books and three workbooks, five PDFs to keep"` in `lib/pro-inventory.ts` (next to `BOOKS`), used in every string above. Stripe: "…take pitch analysis, two books and three workbooks (five PDFs to keep), cloud sync." This is the owner's run of `scripts/stripe-setup.mjs` per `lib/stripe.ts:173-180`. Meta (≤155 chars): "…take pitch analysis and five books to keep. $79 once for lifetime access." Cap: "…the pro warmup packs, and two books and three workbooks to keep." Make `CapSlide` render `CAP_BENEFIT` instead of its retyped copy.
Effort: S (owner step for Stripe). Pins: `components/practice/free-cap.test.tsx:213`, `components/pro/gate-links.test.tsx:323`, `app/pro/opengraph-image.test.tsx:45`, `lib/stripe-provision.test.ts` (description), `app/pro/page.test.tsx` (meta), `lib/llms-txt.test.ts`.

**P2-2 · The homepage now presents two different "Pro"s with different terms**
`components/landing/ios-band.tsx:27-33`
Quoted: "On Android, start with a free vocal range test and real-time pitch feedback. An optional monthly or annual Pro subscription adds {N} vocal exercises, guided warmups, breath and ear training, and progress tracking." Five screens up, Suede Pro is monthly or $79 lifetime with no annual plan. A visitor reads "Pro … annual" and cannot tell which Pro it means. The paragraph also restates the app's feature list in a band whose job is one sentence and the store links (its own doc comment, `:8-9`).
Fix: cut the second paragraph from the homepage. The `/voice` page and the Android JSON-LD carry it (`lib/voice-schema`). If the sentence has to stay for schema parity, write "The Suede Voice app has its own optional in-app subscription on Google Play; see /voice." and never use the bare word "Pro".
Effort: S. Pins: `lib/schema-entities.test.tsx:165` (JSON-LD, unaffected) and `:196` ("optional monthly or annual subscription through Google Play", which checks prose; check which page it reads), `components/landing/ios-band.test.tsx`.

**P2-3 · The homepage Pro teaser has three ways into /pro, side by side**
`app/page.tsx:327-349`
At 375px these sit within ~150px (prod: y 3185, 3249, 3329): violet "View Pro pricing" → `#buy`, ghost "See everything Pro adds" → `#showcase`, and "Explore all five titles included with Pro →" → `#library` with five covers. Pass 5 left one button and one ghost. PRODUCT.md anti-reference: "competing primary actions".
Fix: keep the violet button and turn the covers into the ghost's job. Make the cover strip *be* the "See everything Pro adds" link (to `#library`), or drop the ghost button and keep the covers link. The ProVisual on the right already demonstrates the showcase.
Effort: S. Pins: `components/landing/pro-exhibits.test.tsx:52` (ghost exists), `:110` (covers label), `:117` (only "View Pro pricing" goes to plans), `components/landing/pro-claims.test.tsx:38` (teaser slice ends at "See everything Pro adds"; re-anchor it).

**P2-4 · On a phone the /pro hero says what Pro is twice, back to back**
`components/pro/pro-client.tsx:1214-1216` (PHONE_LEDE, `sm:hidden`) + `:1223-1232` (paragraph, visible at every width, `order-2`)
Live at 375: "Pro removes the 5-minute daily limit…, lays out the coach's full daily plan, and adds two books and three workbooks to keep." Then, under the buttons and terms: "…Pro … lays out every step of the daily plan. Every Pro plan includes two books and three practice workbooks you can download and keep." That is "full daily plan" / "every step of the daily plan" and "two books and three workbooks to keep" twice on screen 1.
Fix: give the long paragraph `hidden sm:block`, since PHONE_LEDE is its phone summary. Or keep only its first sentence (free vs Pro) on phones and drop "Every Pro plan includes…" there.
Effort: S. Pins: `components/pro/pro-client.test.tsx:91` (PHONE_LEDE text), plus the order assertions around `:440` (check they read the SSR order, not visibility).

**P2-5 · Four spellings of one monthly price; "from" implies tiers**
`components/pro/price.ts:19` "from $4.99/month"; `free-cap.tsx:30` "…, from $4.99/month"; `pro-client.tsx:84` "Subscribe for $4.99/month"; `pro-pricing.tsx:11` "Join for $4.99/month"; `pro-shared.ts:246` / `comparisons.ts:102` "$4.99 a month".
Every room ask says "from $4.99/month", but there is exactly one monthly price, so "from" reads like a teaser rate. The page it lands on says "Subscribe for $4.99/month".
Fix: `PRO_PRICE_MONTHLY = "$4.99/month"` and asks read "Go Pro: $4.99/month or $79 once", or just "Go Pro: $4.99/month". Use "$4.99 a month" in prose only.
Effort: S. Pins: `components/practice/free-cap.test.tsx`, `components/pro/gate-links.test.tsx`, `components/programs/today-card.test.tsx`, `components/pro/pro-showcase.test.tsx`, `components/warmups/new-packs.test.ts`, `lib/query-ownership.test.tsx` (all match "from $").

**P2-6 · The homepage FAQ and How-it-works repeat each other and the hero (and drive the height regrowth)**
`app/page.tsx:117-138` vs `:141-170`
- HOW_STEPS 2: "The range test reports the span in octaves and estimates the conventional voice type that overlaps it." FAQ 3: "The range test reports the lowest and highest clear notes … and names the conventional voice type that overlaps the span."
- HOW_STEPS 1: "Pitch is measured in the browser on your device, and the audio is never uploaded." FAQ 4: "Pitch analysis runs in the browser on your device and microphone audio is not uploaded." Hero mono: "Audio stays on your device".
- FAQ 1 restates the hero paragraph's free/5-minute sentence.

The two sections added 2,769 px at 375 (1,239 + 1,530) and are the main reason the page is back to 12.3k px of main content (see §5).
Fix: keep FAQPage, but render the FAQ answers in `<details>` at `<sm` (Google accepts collapsed content that is in the DOM). Drop FAQ 3 and 4 or HOW_STEPS 1's privacy clause so each fact appears once. HOW_STEPS could also become a 5-row `<ol>` without cards on phones (~500 px).
Effort: S–M. Pins: grep `HOME_FAQS` in `app/page*.test*` / `lib/on-page-seo.test.tsx` (FAQPage text must equal visible text; `<details>` keeps it in the DOM).

### P3

**P3-1 · "Full plan" said six ways across adjacent surfaces** · homepage h2 "Add the coach's full plan to the free studio" (`page.tsx:300`) followed 6 lines later by bullet "The coach's full daily plan: every step, built from your own scores." (`:310`); nav card "The coach's full plan, on top of the free studio" (`nav.tsx:498`); /pro H1 "the full plan, on top of the free studio" (`pro-client.tsx:1204`); ProWhisper "Pro adds the coach's full plan" (`gate.tsx:87`); /pro final h2 "Pro adds the coach's full plan" (`:1769`); OG footer. The positioning is consistent, but the teaser heading and its own second bullet are redundant. Fix: teaser h2 → "Practice free. Let Pro plan every step." or keep the h2 and make bullet 2 "Every step of tomorrow's plan, from your own scores". Effort S. Pins: `components/landing/pro-claims.test.tsx:38` (teaser anchor string).

**P3-2 · "Early Access" now labels a holiday monthly offer** · `page.tsx:297`, `pro-client.tsx:1134, 1418`, `changelog/page.tsx:707`. The buy-card badge "SUEDE PRO · EARLY ACCESS" sits directly above "Holiday offer: monthly signups end…". Fix: while monthly is open, badge → "Suede Pro"; keep "Early Access" only beside the $79 price ("Early Access lifetime price"). Effort S. Pins: `pro-client.test.tsx:56,417`, `app/pro/page.test.tsx:24`, `lib/pro-shared.test.ts`.

**P3-3 · Buy card: the plan named in the H1 is the 7th bullet of 8** · `pro-client.tsx:123-140`. The H1 sells "the full plan", but `PRO_CARD_POINTS` lists it as "The full daily coach plan" after books, packs, programs, take analysis and analytics. Fix: move it to position 2 (after "No daily limit"). Effort S. Pins: none on order (`pro-client.test.tsx` checks membership).

**P3-4 · Library literals outside the inventory** · "42 workbook lessons" (`unlock-stack.tsx:60`), "32-page workbook" (`:175`), "3 PDFs, 42 lessons" (`lib/pro.ts:695`). `lib/pro-inventory.ts:16-19` says every counted number lives there and is re-derived by `pro-inventory.test.ts`. Fix: `WORKBOOK_COUNT = 3`, `WORKBOOK_LESSONS = 42`, `WORKBOOK_PAGES = 32` in pro-inventory, derived in the test from `content/workbooks/*.json` (`lessons.length`) and the PDFs. Effort S. Pins: `components/pro/unlock-stack.test.tsx:76`.

**P3-5 · Footer and compare buttons quote lifetime only while every room ask leads with monthly** · `site-footer.tsx:63` ", $79 once"; `app/compare/[slug]/page.tsx:107-108` and `app/compare/page.tsx:59-60` "Suede Pro: $79 once". This is defensible (lifetime is always on sale and the compare pages are about paying once), but it is the one priced inconsistency left in the funnel. Fix: footer → `<ProPriceLabel before=", " />` (reserved label, no CLS). Leave compare as is and note the decision in `comparisons.ts:96`. Effort S.

**P3-6 · Warmup UpgradeCard body is product reasoning** · `warmups/session-summary.tsx:544`, `routine-summary.tsx:220`: "Tomorrow's three and Today's warmup already read your recent scores on the free plan, this one included. Pro adds the full daily coach plan, a per-note accuracy chart and no daily limit." The first sentence explains the system. Fix: "Pro plans every step of tomorrow from scores like these, charts each note's accuracy, and lifts the daily limit." Effort S. Pins: `components/warmups/session-summary.test.tsx:277` (checks the second sentence in both files).

**P3-7 · Small mono walls left** · comparison source note, 3 sentences in `font-mono text-xs` (`components/landing/comparison.tsx:14-18`); buy-card "SECURE CHECKOUT BY STRIPE · ALREADY HAVE PRO? RESTORE ACCESS WITH YOUR KEY" in 10px uppercase mono (`pro-client.tsx:1068-1086`); ProWhisper (`gate.tsx:76`). Fix: sentence case `text-xs text-mut` for the comparison note and the restore link; keep mono for "Secure checkout by Stripe" only. Effort S.

**P3-8 · /warmups: 17 links to `/pro#buy` on one page** · Prod at 375: FreeAllowance (y 401), PacksAsk (5078), 8 locked pack cards (5138-6699) and the same 8 again in the path's locked level (7022-7979). Each card is a catalogue item, so this is not a nag, but the second list repeats the first two screens later. Fix: in `PathSection`'s locked Pro level, render the pack names as plain text with one "Unlock the pro packs" link, as its own doc comment says ("one locked level naming only the packs", `routine-home.tsx` PathSection header). Effort S.

**P3-9 · Label/SEO headings on the homepage** · "How online singing practice works on Suede Sing" (`page.tsx:398`), "Singing practice, pitch and range questions" (`:464`). They read as keyword strings. Fix: "From a cold voice to a scored song in five steps" (keep the term in the lede) / "Questions singers ask first". Check `lib/on-page-seo.test.tsx` and `lib/seo-section-structure.test.tsx` for heading pins first. Effort S.

---

## 4. Pro-ask matrix (free visitor, one screen; prod at 375 + code)

"Linked" = an element that links to /pro or opens checkout. "Prose" = a free-plan sentence with no link. The nav "Pro" pill and the footer price link are on every page and not counted. "Modal" = the one-time ProMoments dialog.

| Route / state | Asks on the page (file:line) | Max on one screen | vs pass 5 |
|---|---|---|---|
| `/` | Hero "See what Pro adds to this" text link (`hero-split.tsx:114`, y 628); teaser price line + **View Pro pricing + See everything Pro adds + Explore all five titles** (`page.tsx:327-349`, y 3185-3329); paths payoff prose (`paths.tsx:77`); compare table "See Suede Pro" (`compare/parts.tsx:164`, y 6796); FAQ "What does Suede Pro add?" prose; iOS band Android "Pro subscription" prose; final "See what Pro adds to this" (y 11570) | **3 linked + price** | ↑ from 1 |
| `/pro` | Hero: Subscribe $4.99 + Get lifetime $79 + "or keep practicing free" + terms + "See Pro on a sample voice"; card: Subscribe + Get lifetime; library "See Pro plans"; final: Subscribe + Get lifetime; BuyBar | 2 buy buttons per placement (sales page) | same shape, ×2 for monthly |
| `/range` pitch mode, cold | none (prod: 0 in body) | 0 | = |
| `/range` range intro | ProWhisper (`range-test.tsx:550`) | 1 | = |
| `/range` result (first or retest) | prose (`result-view.tsx:826-831`) + LockedPanel "Unlock with Pro, from $4.99/month" (`:1108`) + modal on leave (not a first test) | **1 linked + 1 prose** | ↓ from 2 (+ modal) |
| `/studio` cold | ProWhisper (`studio-client.tsx:492`, prod y 716) | 1 | = |
| `/studio` after Stop | ProInlineNudge in the Last session card (`:273`); whisper hidden | 1 | ↓ from 2 |
| `/warmups` home | FreeAllowance link (y 401) + PacksAsk + 16 locked pack links (`routine-home.tsx`) | 1 above the fold; 4-5 in the pack zone | ↓ (whisper gone), but see P3-8 |
| `/warmups` summary | nudge (`session-summary.tsx:540`), FreeAllowance without link (`warmups-client.tsx:945`); capped: CapWall only | 1 (+ modal) | ↓ from 2 |
| `/songs` gate / library | ProWhisper (`mic-gate.tsx:94`, prod y 792) + prose; library bottom nudge (`library.tsx:711`) | 1 | = |
| `/songs` summary | nudge (`songs/session-summary.tsx:511`); capped: CapWall only | 1 (+ modal) | ↓ from 2 |
| `/progress` new visitor | 2 "Unlock it in this browser" restore links only (prod) | 0 sales | = |
| `/progress` returning | ProSlot picks one of LockedPanel / log nudge / sync nudge (`progress-client.tsx:924-1148`); coach link (`coach.tsx:384`); weekly card on Mondays | 1-2 | ↓ from 4-5 |
| `/learn` | prose link "Pro" → `/pro` (`app/learn/page.tsx:270`) | 1 | = (still not `#buy`) |
| `/book` | "Read every chapter, from $4.99/month" + note, in the header (y 474) and at the end (y 6304) (`app/book/page.tsx:84, 184`) | 1 | = |
| vs page (`/compare/suede-sing-vs-yousician`) | "Suede Pro: $79 once" outline button in the header (y 446) and the end actions (y 2505); table "See Suede Pro"; "Pay once, keep it" edge prose | 1 linked | new |
| beginner / best-of guides (`/guides/singing-exercises-for-beginners`, `how-to-teach-yourself-to-sing`, `best-vocal-warm-ups`) | 0 linked; prose in `best-vocal-warm-ups.ts:115` and `how-to-teach-yourself-to-sing.ts:59` | **0** | new, good |

The rationing held everywhere except the homepage teaser (P2-3).

---

## 5. Homepage measurements (production, 2026-12-11, Chromium, DPR 1)

| Width | Document height | `<main>` ends (footer top) | Footer |
|---|---|---|---|
| 375 × 812 | **14,516 px** (17.9 screens) | **12,271 px** | 2,245 px |
| 1280 × 800 | **8,982 px** (11.2 screens) | 7,720 px | 1,262 px |

Section order and heights:

| # | Section | 375: top / height | 1280: top / height |
|---|---|---|---|
| 1 | Hero "Sing one note. See exactly what came out." | 57 / 679 | 57 / 671 |
| 2 | Start where you are (paths + TraceFigure) | 736 / **1,971** | 728 / 939 |
| 3 | Pro teaser "Add the coach's full plan…" | 2,708 / 1,383 | 1,667 / 706 |
| 4 | Open any room and sing (11 cards) | 4,091 / 1,165 | 2,373 / 1,132 |
| 5 | How it works (5 steps), **new #320** | 5,256 / **1,239** | 3,505 / 548 |
| 6 | Compare singing apps | 6,495 / 1,163 | 4,053 / 895 |
| 7 | Famous voices | 7,658 / 985 | 4,947 / 448 |
| 8 | Suede Voice band | 8,644 / 1,046 | 5,395 / 436 |
| 9 | FAQ (7 Q) + Suede links, **new #320** | 9,690 / **1,530** | 5,831 / 836 |
| 10 | Final CTA + session shots | 11,221 / 970 | 6,667 / 973 |

**Yes, the homepage is growing back.** Pass 4 cut it to ~9.5k px on a phone. Main content alone is now 12.3k px (14.5k with the footer). #320's How-it-works + FAQ account for 2,769 px of that. The order also changed since pass 5: the Pro teaser now sits **above** the room grid, so a phone reaches Pro (y 2,708) before the room directory (y 4,091). The first-screen hero is intact: both start buttons and "See what Pro adds" are above y 812.

Cheapest way back toward ~10k at 375: FAQ answers in `<details>` below sm (−~900), HOW_STEPS as a plain list on phones (−~700), cut the Android paragraph (P2-2, −~150), and on phones shrink or drop the paths' TraceFigure, which duplicates the final CTA's studio shot (−~400).

---

## 6. What is good (keep)

- **One source for the price.** Every amount is read from `PRICING`. The monthly window is a single pair of constants with a clock-watching hook (`use-monthly-signup.ts`), `ReservedLabel` swaps the label with no CLS, and /pro is `force-dynamic` so its JSON-LD offer and FAQ flip on their own (`app/pro/page.tsx:21, 55-65`).
- **Renewal honesty on /pro.** "Holiday offer: monthly signups end December 31, 2026 (Eastern time). Renews monthly until you cancel." (`pro-client.tsx:87`), "Less than 16 months of the monthly plan, and yours for good." (computed in cents, `pro-shared.ts:147-155`), and "Monthly renews until you cancel · 90-day money-back policy" at the end. This is the model the homepage line should copy (P1-2).
- **"Never renews" is gated to lifetime** by `proTerms` (`price.ts:54-56`), so no monthly-led card claims it.
- **The library is shown, not told.** Five covers on the homepage and /pro, free chapters linked, locked titles folded behind "See the N chapters Pro opens", and monthly members are told they keep the PDFs (`pro-client.tsx:560`).
- **Pass-5 rationing held.** R1–R5 shipped, ProSlot exists, and every in-room screen measured above is at ≤1 linked ask. Guide pages carry no Pro button at all.
- **The /pro hero button buys** (2 clicks from the nav pill to Stripe), and every priced ask lands on the focused `#buy` card.
- **The cap wall** stays a "see you tomorrow" card with one priced button, the streak, the midnight reset and what is still open (`free-cap.tsx:172-213`).
- **"Pro is what keeps free free. One musician builds this…"** (`pro-client.tsx:1728-1738`) is still the best why-paid line, and the footer credential line and hero portrait are untouched (owner decisions).

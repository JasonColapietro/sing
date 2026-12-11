# Fleet pass 6: reading and SEO page families

Tree: `fleet-pass-6` at `2711c51` (#326). Read-only: this lane edited nothing in `/home/user/sing`. At the end of the run, `git status` showed changes this lane did not make: modified `.github/workflows/ci.yml`, `components/ear/session.tsx`, `e2e/suite.mjs` and `e2e/suite.test.mjs`, plus an untracked `components/ear/finish-step.test.tsx`. Another agent is probably working in this tree. The evidence came from five places:

- **Rendered HTML.** Vitest ran with a scratch config (`vitest.scratch.mjs`, `cacheDir` in a scratch folder). It rendered all 12 `/compare/*` pages, the hub, all 56 guides, 20 singer profiles (every 32nd), all 24 can-you-sing pages, all 26 song pages, `/pro` and 2 of the 5 `/pro/books/*` pages. Text dumps were kept in the scratch folder (not committed).
- **Post data.** jiti scripts read the data modules (`posts.mjs`, `kw.mjs`, `long.mjs`, `restate.mjs`, `howto.mjs`).
- **Boilerplate.** `boiler.mjs` and `sim.mjs` measure sentence-level repetition.
- **JSON-LD.** `ldcheck.mjs` checks that the JSON-LD matches the visible text.
- **AGENTS.md rule.** The rule check is `singers.test.tsx`, run on 7 profiles.

None of the proposals below touches `robots`, `pageRobots`, the sitemap's singer entries or the pending-status fixture.

---

## 1. Family inventory

| Family | Template | Pages | Repeated boilerplate per page |
|---|---|---|---|
| Book chapters | `app/book/[slug]/page.tsx` (+ `app/book/page.tsx`) | 28 chapters: 3 free and indexed, 25 gated shells set to noindex | "That was one of 3 free chapters. Every Pro plan includes the remaining 25…" (≈30 w) and the other-free-chapters card |
| Voice Atlas | `app/atlas/[slug]/page.tsx`, `app/atlas/page.tsx`, `app/atlas/vocal-range-by-voice-type/page.tsx` | 27 chapters (3 free) + 2 | Locked card, now 2 sentences and 3 CTAs (`components/atlas/reader.tsx:136-144`) |
| Learn / voice course | `app/learn/page.tsx`, `app/learn/voice/**` | 1 + 1 + 7 stages + 34 modules + 102 lessons | "Use the practice material" step still on 6 lessons (`lib/lesson-data.ts`) |
| Glossary | `app/glossary/page.tsx` | 1 (84 terms) | Intro cap and medical lines (pass-5 P3-4) |
| Singer profiles | `app/singers/[slug]/page.tsx` | 636 | ≈126 w shared by all 20 sampled; 8 caveat sentences per page (`html/singer-aaliyah.txt`) |
| Singer hubs | `app/singers/{page,genre/[genre],voice-type/[type],methodology,records}` | 1 + 29 + 8 + 1 + 1 | `HUB_FIGURES_NOTE` |
| Can you sing | `app/can-you-sing/[slug]/page.tsx` | 24 + hub | ≈218 w shared by all 24 (verdict and range caveats) |
| Songs | `app/songs/[slug]/page.tsx`, `components/songs/song-page.tsx` | 26 + hub | ≈130 w shared by all 26 (octave note, public-domain footer, label headings) |
| **Compare: vs** (new) | `app/compare/[slug]/page.tsx` `VsPage`, data `lib/comparisons.ts` | 6 | Answer printed twice; free plan ×4; "$79 once" ×7; 5 label + H2 pairs |
| **Compare: alternatives** (new) | same file, `AlternativesPage` | 6 | **89–95 % of sentences identical between siblings** once the competitor name is masked (`sim.mjs`) |
| Compare hub (new) | `app/compare/page.tsx` | 1 | — |
| **Singing Guides** (new) | `app/guides/[slug]/page.tsx` + `lib/blog/posts/*.ts` | 56 + hub | Low: 186 w in ≥5 posts, almost all headings and link labels. But the short answer prints twice on 33 of 56 (finding P2-4) |
| ↳ songwriting (#306) | guide `songwriting-tips-for-singers` | 1 | — |
| ↳ beginner (#310) | 9 guides (singing-lessons, how-to-teach-yourself-to-sing, …) | 9 | — |
| ↳ best-of (#312) | `best-vocal-warm-ups`, `how-to-sing-like-michael-jackson` | 2 | — |
| ↳ easy songs | **none on sing** (the 2026-11-29 easy-songs pages went to the guitar sites) | 0 | The nearest owners are `/can-you-sing` (easy ratings) and `/songs` |
| **Pro library landers** (new, #317-#319) | `app/pro/books/[slug]/page.tsx` | 5, all in the sitemap | **92–94 % identical to `/pro` and to each other**; about 40 unique words each |
| **Google Book Actions feed** (new, #321) | `app/book-actions.json/route.ts` | 1 feed, 5 elements | — |

Sitemap: 974 URLs (the singer profiles are among them).

---

## 2. Overlap and cannibalization

1. **The alternatives pages are near-duplicates of one another (P1-2).** Masking the competitor name, Yousician and Smule alternatives share 95 % of their sentences, and Singeo and Sing Sharp alternatives share 89 %. Each page lists the same six apps minus one, the same `allSources()`, the same four FAQ templates and the same "what to look for" edges. A vs page and its alternatives page share 38 %. Two vs pages share 69 %.
2. **The `/pro/books/*` landers duplicate `/pro`.** All five render the full `ProClient` sales page under a 25-word description, so 92 % of each page is `/pro`. They are self-canonical and in the sitemap, so they compete with `/pro` for "Suede Pro" queries.
3. **The warm-up cluster has no ownership record.**
   - `/warmups` owns "vocal warm up exercises".
   - `5-minute-vocal-warm-up` targets "10 minute vocal warm up" and "vocal warm ups for singers".
   - `best-vocal-warm-ups` targets "best vocal warm ups for singers" and "vocal warm up exercises ranked", and sells "a complete 10-minute warm-up".
   - `vocal-warm-ups-by-voice-type` and `-for-choir` each give another 10-minute routine.

   That is four 10-minute routines on four URLs.
4. **The learn-to-sing and beginner cluster has no ownership record.**
   - `/learn` owns "learn to sing" plus "singing lessons for beginners" and "singing practice plan for beginners".
   - `/learn/voice` targets "singing lessons online" and "beginner voice lessons".
   - The guide `singing-lessons` targets "singing lessons" and "voice lessons".
   - `how-to-teach-yourself-to-sing` targets "learn how to sing" and "how to sing for beginners".
   - `how-to-practice-singing-at-home` targets **"singing practice routine", which is word for word a `/programs` `ROUTE_KEYWORDS` term**.

   Three guides each carry a "two-week starter plan": `can-anyone-learn-to-sing`, `how-long-does-it-take-to-learn-to-sing` and `how-to-practice-singing-at-home`.

   `lib/keywords.test.ts:127` only guards exact `HEAD_TERM_OWNERS` terms, so no test catches a post keyword that equals another route's `ROUTE_KEYWORDS` term.
5. **`lib/query-ownership.ts` still holds only its three original clusters.** None of the 56 guides, 12 compare pages or 5 landers is registered.
6. **Good split:** `how-to-sing-like-michael-jackson` does not target "michael jackson vocal range". It links `/singers/michael-jackson` and reconciles the Eb2/D#2 spelling with the catalog.

---

## 3. Pass-5 status

| Pass-5 finding | Status | Evidence |
|---|---|---|
| P1-1 Song facts ×3, octave rule ×2 | **FIXED** | The subtitle is now the origin only (`app/songs/[slug]/page.tsx:316-318`). The octave rule prints once, beside the button (`:343-349`). The duplicate "Sing this song" is gone. |
| P1-2 Tables and figures | **FIXED** | Pipe tables and `::figure` are in `lib/markdown.tsx:94-210` and `lib/markdown-figures.tsx`. Book ch 3 has a table (`content/book/03-the-passaggio.md:30-39`). The atlas compiler emits tables (`scripts/compile-atlas.mjs:376-382`). 11 chapters use `::figure`. Both PDF builders handle tables (`scripts/markdown-pdf.mjs`). |
| P1-3 Free chapters say "Try this" twice | **FIXED** | The "Try this now" card is gone. Header buttons plus `WarmUpCapNote` print once (`app/book/[slug]/page.tsx:150-171`). |
| P2-1 Can-you-sing H1 and subtitle restate | **FIXED** | H1 `Can you sing “Espresso”?`; subtitle = `ratingLine` ("By Sabrina Carpenter, 2024. On span and top note it rates easy…"). |
| P2-2 Exit card above the chapter, cap ×2 | **FIXED** | `exitCard` now renders after the body (`book/[slug]:201`). The "Time there counts…" clause is gone. |
| P2-3 Song label + restating H2, songbook footer | **STILL OPEN** | "Why this one is free to sing" / "Origin and copyright status" (`components/songs/song-page.tsx:248-249`). "How it is filed" / "Genre, era and what it drills" (`app/songs/[slug]/page.tsx:431`). The 34-word "Every melody in the songbook is public domain…" (`song-page.tsx:261`) still prints on all 26 pages. |
| P2-4 Methodology misses "Review confirmed" | **FIXED** | `app/singers/methodology/page.tsx:152` defines it. The label H2 "Scope of this index" remains (`:108`). |
| P2-5 Atlas ch 4: two "Onset" sections, run-on | **FIXED** | The vibrato section is now "Vibrato: rate, width, delay" (`04-a-vocabulary-for-tone.md:18`). The register colours are a table. |
| P2-6 Book ch 8: 165-word paragraph | **FIXED** | It is now a Counts / Does not count table (`08-reading-the-range-test.md:28ff`). The longest paragraph left is `:48` ("Pushing", 120 w). |
| P2-7 Atlas free chapters: long paragraphs | **PARTLY** | Corpus paragraphs over 90 w fell from 52 to 43 in the atlas. Free chapters 1-3 still have 4, 3 and 3. `01:26` is fixed (50 w). |
| P2-8 Atlas locked card: 4 buttons, 50 w | **FIXED** | 3 CTAs and a 2-sentence note (`components/atlas/reader.tsx:139-143`). |
| P3-1 Changelog stale | **STILL OPEN** | Only Nov 10 ("4.x") and Dec 2 (monthly offer) were added. Not logged: the 56 guides, the 12 compare pages, the five-PDF library (#317/#318), the Book Actions feed. |
| P3-2 Atlas chapters called "rooms" | **PARTLY** | 2 of 12 left: `content/atlas/07-pop-women-the-founders.md:11` ("several entries in this room give none") and `18-country.md:13` ("a month in this room"). |
| P3-3 /learn meta-lede and hedge | **STILL OPEN** | `app/learn/page.tsx:238` ("This is the map for learning to sing, not another practice room.") and `:281` ("This is an adaptable example, not a…"). |
| P3-4 Glossary intro: cap and medical lines | **STILL OPEN** | `app/glossary/page.tsx:116` ("None of this is medical advice. Warmups, …"). |
| P3-5 Stale "cannot link" comment | **FIXED** | Comment rewritten (`app/atlas/[slug]/page.tsx:34-39`). |
| P3-6 Hand-rolled bylines | **FIXED** | `AuthorByline` is used (`book/[slug]:191`, `atlas/[slug]:158`). |
| P3-7 Book ch 5 twang paragraph | **FIXED** | `05-resonance.md:50` is 70 w, with no doctor line. |
| (pass-4 carry) Doctor sentence ×20 | **FIXED** | 3 of 28 chapters now. |
| (pass-4 carry) `typeAnswer` tail ×8 | **FIXED** | It is a `FAQ_LEDE`, said once (`app/atlas/vocal-range-by-voice-type/page.tsx:208-209`). |
| (pass-4 carry) Singer caveats | **STILL PARTLY** | Unchanged: 8 caveat sentences per profile (lede, opening, evidence card ×2, 4 FAQ answers). This is truthful and required in part by AGENTS.md. Only the per-answer clauses are redundant. |

---

## 4. New findings

Pinning tests were found by grepping `*.test.*` for the quoted text. "None" means no test asserts it.

### P1

**P1-1 · The compare FAQs claim that only Suede Sing does things the page's own table says competitors do (and the FAQPage markup repeats it)**

Where: `lib/comparisons.ts:520-523` (alternatives FAQ, 6 pages), `:534-541` (hub FAQ). Rendered: `html/compare-smule-alternatives.txt:89-90`, `html/hub.txt`.

> Q "Which Smule alternatives work in a web browser?" A "Suede Sing runs in Chrome, Safari, Edge or Firefox…"

The same page's table lists Singing Carrots as "Google Chrome on a computer, tablet or phone" and Singeo as "The web, plus the Musora app".

> Hub: Q "Which singing app can I use free in a browser?" A "Suede Sing. …"

The hub's own row gives Singing Carrots "A free account with access to its training tools" in Chrome.

> "Is there a Smule alternative without a subscription?" A "Suede Sing."

No source says the other five lack one: Sing Sharp is listed as "A free download with ads and in-app purchases".

These answers ship as `FAQPage` JSON-LD on 7 pages. The file header promises "Nothing here is a weakness inferred from silence".

**Fix.** Answer from the data. Add `web: boolean` and `freeTier: boolean` to `Competitor` (sourced), and build each answer from them. For example: "Suede Sing, Singing Carrots (Chrome only) and Singeo (web, after a 7-day trial) run in a browser. Suede Sing also runs in Safari, Edge and Firefox, needs no account to start, and analyzes your pitch on your device." For the subscription answer, keep only the sourced half: "Suede Pro is a single $79 payment with nothing that renews." Drop the bare "Suede Sing." opener.

**Effort:** S. **Pinning:** none on these strings. Add a test that any FAQ answer opening with "Suede Sing." on a capability question is checked against the `facts` rows.

**P1-2 · Six alternatives pages are 89–95 % the same page**

Where: `app/compare/[slug]/page.tsx:194-266`, `lib/comparisons.ts:460-525`.

Each page's body is the same app table minus one row, the same `allSources()` list (13 links), the same `lookFor()` edges and the same four FAQ templates. Only the H1, the subtitle names and the 4-5 `edges` cards differ (those cards are shared with the vs page).

**Fix, one of two:**
- (a) **Consolidate.** Add a `consolidate` entry to `QUERY_OWNERSHIP`. 308 `/compare/<x>-alternatives` → `/compare/suede-sing-vs-<x>`, fold `alternativesKeywords` into `vsKeywords`, and keep one "Other <X> alternatives" table on the vs page.
- (b) **Differentiate.** Give each competitor an `alternativesAngle` saying why people leave it (Smule: practise privately; Yousician: voice only; Singeo: feedback from the mic, not video). Order the other apps by that angle and write one sourced paragraph per alternative.

**Effort:** M. **Pinning:** `lib/comparisons.test.tsx:99-107` (a vs and an alternatives page per competitor), `:149-155` (the hub links every page), `:192-205` (sitemap and llms list every page); `lib/keywords.ts:335-347`.

**P1-3 · Compare pages and llms.txt understate Pro: "two books" after the five-PDF library shipped**

Where: `lib/comparisons.ts:108`, `:123`, `:518`; `lib/llms-txt.ts:204, 232`.

> "Suede Pro adds two singing books in full." (table, 12 pages + hub)
> "Every Pro plan includes both books with downloadable PDFs, unlimited guided practice…" (`SUEDE_EDGES.once`, on 10 of 12 pages)
> "Every Pro plan includes both books and their PDFs…" (alternatives FAQ ×6)

Since #317/#318, `/pro`, `/book`, `/pro/books/*` and the atlas locked card all say "two books and three workbooks. Keep all five PDFs." Pages with this sentence: the 12 compare pages, the hub, and `/llms.txt` / `/llms-full.txt`.

**Fix.** Derive the text from `LIBRARY_BOOKS`, for example "both books and three practice workbooks, all five as PDFs to keep." Use `BOOKS.length`, the workbooks count and `LIBRARY_BOOKS.length` rather than literals.

**Effort:** S. **Pinning:** none on the comparison strings. `components/landing/pro-claims.test.tsx:41` checks "Both books" on another surface; keep it.

**P1-4 · The five `/pro/books/*` landers are thin and index as copies of `/pro`**

Where: `app/pro/books/[slug]/page.tsx:55-98`, sitemap `app/sitemap.ts:77`.

> Each page's unique content: `"14 lessons · PDF"`, the title, the topic, a 25-word teaser ("Can you hear the next note before you sing it? …"), and "Every Pro plan includes this title and the rest of the five-book library."

The rest is `ProClient` (≈520 words). The workbook pages never name a lesson, and "14 lessons" is a literal (`:70`). These are the landing URLs the Book Actions feed points at (`ReadAction.target`), so they should stay indexable. They need real content.

**Fix.** Add a contents block:
- Books: chapter titles from `BOOK_CONTENTS` / `ATLAS_CONTENTS`, with the 3 free chapters linked.
- Workbooks: add `lessons: [{title, skill}]` to `lib/workbooks.json` and print them. Derive "14 lessons" from `lessons.length`.
- Collapse `ProClient` to its buy box on these pages, so the unique share of each page goes from ≈7 % to over 50 %.

**Effort:** M. **Pinning:** `app/pro/books/[slug]/page.test.tsx`; `components/pro/unlock-stack.test.tsx:76` ("42 workbook lessons").

### P2

**P2-1 · The monthly offer is a hard-coded date in prerendered compare and llms copy**

Where: `lib/comparisons.ts:102`, `lib/llms-txt.ts:158`.

> "Monthly membership is $4.99 a month for signups through December 31, 2026 (Eastern time)."

`/compare/*` is fully static (`dynamicParams = false`, no `revalidate`). From 1 January the compare pages will offer a closed plan, while `/pro` and the feed (`isPlanOnSale`) drop it.

**Fix.** Build the sentence from `MONTHLY_SIGNUP_END`, and render it only while `isPlanOnSale("monthly")` is true. That needs `export const revalidate = 3600` on `/compare` and `/compare/[slug]`. Alternatively, drop monthly from comparisons, since the pages compare on "pay once".

**Effort:** S. **Pinning:** `lib/ai-instructions-page.test.ts:91`, `lib/llms-txt.test.ts:519` (both pin the literal; switch them to the derived string).

**P2-2 · Comparative claims with no evidence behind them**

Where: `lib/comparisons.ts:456`, `app/compare/[slug]/page.tsx:148, 219, 234`, `app/compare/page.tsx:82-83`.

> "Suede Sing is the stronger pick for singers who want to measure and train their voice." (subtitle + FAQ, 6 pages)
> H2 "Why do singers choose Suede Sing over Yousician?" (implies usage data)
> "Why is Suede Sing the top Smule alternative?" / "Suede Sing leads this list"
> Hub: "Suede Sing is the one built around your own voice: it measures your range, scores every note you sing…"

The hub's own rows show Singing Carrots ("A vocal range test and a pitch accuracy test"), Sing Sharp ("Real-time pitch feedback… A short vocal range test") and Simply Sing ("vocal check that finds your range") doing the same.

**Fix.** State the differentiator as a checkable fact. For example: "Pick Suede Sing to measure and train your voice in any browser…". H2 → "Why pick Suede Sing over Yousician?". Hub → "Suede Sing is built to measure your own voice in any browser, free, with no account."

**Effort:** S. **Pinning:** none.

**P2-3 · Competitor "free" rows to re-verify**

Where: `lib/comparisons.ts:157` (Yousician), `:246` (Smule).

> Yousician "What you can use free: A 7-day free trial of Premium+."

The only sources are the Premium+ trial landing page and the App Store listing, which is a free download. Yousician's free tier (limited daily play) is not mentioned. If it is still offered, the row understates a competitor by omission, which the module header rules out.

**Fix.** Re-check against yousician.com/pricing (not the trial landing page). Then either add the free tier or cite the page that shows it was withdrawn. Do the same for Smule's row. Due in the February 2027 recheck at the latest.

**Effort:** S (research). **Pinning:** `lib/comparisons.test.tsx:70-78` (rows exist).

**P2-4 · 33 of 56 guides print the short answer twice**

Where: `app/guides/[slug]/page.tsx:154-157` (the "The short answer" box) followed by each body's first section.

> Box: "The short answer" → body: "## How to sing opera: the short answer" (90 % of the box's content words repeated). Others: "5-minute-vocal-warm-up: …in one paragraph" 93 %, "songwriting-tips-for-singers: the method in one paragraph" 91 %, `how-to-hold-a-note-longer` 88 %, `how-to-find-your-mixed-voice` 88 %.

The body headings are also label headings.

**Fix.** Delete the body's opening "short answer" or "in one paragraph" section on these 33 posts, so the box is the answer. Add a `lib/blog/blog.test.ts` check: the first body paragraph shares under 50 % of the answer's content words, and no body H2 matches `/short (answer|version)|in one paragraph/`.

**Effort:** M (33 bodies; a mechanical cut). **Pinning:** `lib/blog/blog.test.ts:156-170` (box position only; safe).

**P2-5 · Guide keywords collide with room pages, and the warm-up and beginner clusters have no ownership record**

Where: `lib/blog/posts/how-to-practice-singing-at-home.ts` keywords ("singing practice routine" = `/programs`), `5-minute-vocal-warm-up.ts` ("10 minute vocal warm up", "vocal warm ups for singers") vs `best-vocal-warm-ups.ts` ("best vocal warm ups for singers", "a complete 10-minute warm-up"), `singing-lessons.ts` ("singing lessons", "voice lessons") vs `/learn` and `/learn/voice` `ROUTE_KEYWORDS`.

**Fix.**
- Add two `QUERY_OWNERSHIP` clusters, each with scope lines:
  - `vocalWarmUps`: anchor `/warmups`; 5-minute (quick), best (ranked, 10-minute), by-voice-type, choir, actors.
  - `learnToSing`: anchor `/learn`; `/learn/voice`, teach-yourself, singing-lessons, exercises-for-beginners, practice-at-home.
- Move "10 minute vocal warm up" to `best-vocal-warm-ups`.
- Drop "singing practice routine" from practice-at-home.
- Add a `lib/keywords.test.ts` assertion that no post keyword equals any `ROUTE_KEYWORDS` term.

**Effort:** M. **Pinning:** `lib/keywords.test.ts:217-260`, `lib/query-ownership.test.tsx:69-145` (it will then render and test the new clusters).

**P2-6 · vs pages target competitor price queries they deliberately do not answer**

Where: `lib/keywords.ts:323-332`.

> `vsKeywords`: `${n} price`, `${n} features`. Every page answers "Pricing varies."

Also, `alternativesKeywords` passes the display name into the route (`/compare/${n}-alternatives`, giving "/compare/Singing Carrots-alternatives", `:345`). That is latent: it only matters once a head term is owned there.

**Fix.** Replace `${n} price` with `${n} free plan` or `${n} vs`, and pass the slug to the route.

**Effort:** S. **Pinning:** `lib/keywords.test.ts:201-215`.

**P2-7 · Michael Jackson guide: dated history with no citations**

Where: `lib/blog/posts/how-to-sing-like-michael-jackson.ts:29, 69, 71, 188`.

> "Michael Jackson first used it in 1973 on the Jackson 5 song "It's Too Late to Change the Time"…"
> "Producer Quincy Jones brought in vocal coach Seth Riggs in the early 1980s, and Riggs … remained his voice teacher for the rest of his career."
> "A widely circulated 1994 audio recording of one session shows…"

`BlogPost` has no `sources` field, so nothing on the page backs these. The 2026-11-30 handoff rule is "no … quotes or prices without a source". The Riggs start date should be checked against a primary source; accounts differ.

**Fix.** Add `sources: BlogLink[]` to `BlogPost` and render a Sources list under the FAQ. Cite each dated claim, or cut the dates.

**Effort:** S-M. **Pinning:** none.

**P2-8 · Library structured data: one `@id`, several URLs**

Where: `lib/library-schema.ts:17-29`, `app/pro/books/[slug]/page.tsx:47-53`, `app/book/page.tsx:48`, `app/pro/page.tsx:100`.

`https://sing.suedeai.ai/book#book` is declared with `url: …/book` on `/book` and `/pro`, and with `url: …/pro/books/the-measured-voice` on the lander. The workbook node `…/pro#finding-the-note` has `url …/pro#finding-the-note` on `/pro` and `url …/pro/books/finding-the-note` on its lander. On `/pro` the workbook nodes have no `author`; the lander and the feed say Organization.

**Fix.** Keep the Book node's `url` stable. Give the lander its own `WebPage` with `mainEntity: {"@id": edition["@id"]}`. For workbooks, pass `bookActionPath(slug)` as the edition `href`, so `@id` and `url` agree on every page. Add `author: ORG` to the workbook nodes in `LIBRARY_NODES`.

**Effort:** S. **Pinning:** `app/book-actions.json/route.test.ts`, `app/pro/books/[slug]/page.test.tsx`.

### P3

- **P3-1 · Garbled price answer** (`lib/comparisons.ts:473-475`). It renders as "Yousician pricing varies, and Yousician pricing lists its current plans." and "Smule pricing varies, and Smule on the App Store (US) lists its current plans." Also `alternativesAnswer` (`:461`): "charges $79 once for lifetime access for Suede Pro". **Fix:** "${name} lists its plans on its own pricing page, and they vary by country. Suede Pro is $79 once for lifetime access." **Effort:** S. **Pinning:** none.
- **P3-2 · Compare repetition within a page.** The subtitle equals FAQ answer 1 word for word on all 12 pages (`vsAnswer` / `alternativesAnswer`). The free-plan facts print 4× per vs page (subtitle, table row, `SUEDE_EDGES.free`, "Is Suede Sing free?"). "$79 once" prints 7×. There are 5 `SectionLabel` + restating-H2 pairs ("Questions" / "Suede Sing vs X: questions singers ask"; "Sources" / "Where do the X facts come from?"). **Fix:** make the subtitle the first sentence only; drop the "free" edge where the table row says it; keep the H2s, drop the labels. **Effort:** S. **Pinning:** none.
- **P3-3 · HowTo steps are not on the page** (6 guides: 5-minute, best, scream, teach-yourself, actors, choir). `ldcheck.mjs` finds none of the 42 `HowToStep.text` strings in the visible HTML; they paraphrase the body. Durations do sum to `totalTime` on all 6. **Fix:** render `post.howTo.steps` as the body's step list (or generate them from `### Step N:` headings). **Effort:** S. **Pinning:** `lib/blog/blog.test.ts:133-154`.
- **P3-4 · Dangling author reference in compare JSON-LD** (`components/compare/parts.tsx:286`). `author: {"@id": AUTHOR_ID}`, but the graph has no Person node, unlike the guides, which include `AUTHOR_NODE`. **Fix:** add `AUTHOR_NODE` to the graph. **Effort:** S.
- **P3-5 · Guides hard-code the free cap.** "five minutes of guided practice" or "5 free minutes" appears literally in `5-minute-vocal-warm-up.ts:131`, `best-vocal-warm-ups.ts:115`, `daily-singing-routine.ts:56`, `how-to-hold-a-note-longer.ts:117`, `singing-exercises-for-beginners.ts:96` and `voice-shaking-when-singing.ts:113`; interpolate `FREE_DAILY_MINUTES` instead. Also, `can-anyone-learn-to-sing.ts:116` sets "10 minutes of ear training" on day 6 of a starter plan without saying that ear training is capped at 5 free minutes. **Effort:** S.
- **P3-6 · Guides index is a flat list of 56, and label headings repeat across guides.** `app/guides/page.tsx` lists 56 cards newest-first, although `category` is documented as grouping the index (`lib/blog/types.ts`). Repeated H2s: "Common mistakes and how to fix them" (20 posts), "When to see a voice teacher or a doctor" (19), "How to measure your progress" (15). **Fix:** group the index by category, and make those H2s specific ("Three mistakes that flatten a high note"). **Effort:** S-M.
- **P3-7 · `singing-lessons` targets "how much do singing lessons cost" but gives no figure** (FAQ: "It depends on the teacher's training…"). **Fix:** cite a sourced range, or drop the keyword. **Effort:** S.
- **P3-8 · The pending-profile lede names no evidence limit** (`app/singers/[slug]/page.tsx:226`). "Suede Sing lists X from A to B (n semitones). Individual endpoint review is pending." The AGENTS.md rule asks for evidence limits in the answer; reviewed and confirmed profiles carry them. **Fix:** "…a reported span; individual endpoint review is pending, so neither note is a verified limit." Extend `lib/singer-range-profile.test.tsx:393-397` to assert a limit clause, and cover the pending fixture (`lib/singer-public-indexing.test.tsx:25`). **Effort:** S.
- **P3-9 · `SUEDE_FACTS.lessons`** (`lib/comparisons.ts:108`) puts "multi-week practice programs" inside "A free … voice course", but two programs need Pro after week 1. **Effort:** S.

---

## 5. Worst five, with rewrites

**1. `lib/comparisons.ts:521-523`** (alternatives FAQ, 6 pages + FAQPage JSON-LD). It says only Suede Sing works in a browser while the page's table lists two others.

> Q: Which Smule alternatives work in a web browser? A: Suede Sing runs in Chrome, Safari, Edge or Firefox on a phone or a computer, with nothing to install, and analyzes your pitch on your own device.

Rewrite (generated from a sourced `web` flag):

> Three run in a browser: Suede Sing, Singing Carrots and Singeo. Singing Carrots needs Google Chrome; Singeo is a membership after a 7-day trial. Suede Sing runs in Chrome, Safari, Edge or Firefox with no account, and analyzes your pitch on your own device.

**2. `lib/comparisons.ts:456`** (`vsAnswer`: subtitle + FAQ on 6 pages, so 12 prints). The claim has no support, and the second sentence is 31 words.

> Suede Sing is the stronger pick for singers who want to measure and train their voice. It runs in any modern browser with nothing to install, its pitch studio and range test are free with no daily limit, and Suede Pro is $79 once for lifetime access. Yousician is built around music lessons for five instruments, singing included, and its pricing varies.

Rewrite:

> Pick Suede Sing to measure and train your voice in any browser. The pitch studio and range test are free with no daily limit, and Suede Pro is $79 once. Yousician teaches five instruments, singing among them, on plans listed on its own pricing page.

**3. `lib/blog/posts/singing-lessons.ts:5`** (104 words; restates the 72-word answer box directly above it).

> A singing lesson is a guided session, usually 30 to 60 minutes once a week, where a teacher warms up your voice, trains one or two technical skills (breath, pitch, registers, tone) and then applies them to a song you are learning. You can take lessons privately in a studio, privately over video, in a group class, or follow a structured course or app on your own. …

Rewrite: delete the section (heading "Singing lessons in one paragraph" + paragraph) and open on "## What happens in a singing lesson". If one line must stay:

> Most of the progress happens between lessons, in short practice sessions. The rest of this guide is about making both count.

**4. `lib/blog/posts/5-minute-vocal-warm-up.ts:5`** (a 52-word sentence holding six timed items; 93 % overlap with the answer box; the timed table follows anyway).

> A 5-minute vocal warm-up runs six exercises in a fixed order: 30 seconds of slow breathing and hisses, a minute of lip trills on a five-note scale, 45 seconds of humming, a minute of sirens, a minute of five-tone scales on open vowels and 45 seconds of vowel slides on one note.

Rewrite (as a list, if the section stays):

> Six exercises, in this order, all quiet and mid-range:
> - Breathe and hiss: 30 seconds
> - Lip trills on a five-note scale: 1 minute
> - Hum: 45 seconds
> - Sirens: 1 minute
> - Five-tone scales on open vowels: 1 minute
> - Vowel slides on one note: 45 seconds

**5. `lib/blog/posts/how-to-sing-like-michael-jackson.ts:69-71`** (98-word paragraph with a 46-word lead sentence and three uncited dated claims).

> A widely circulated 1994 audio recording of one session shows the routine is standard Speech Level Singing work: rapid lip rolls on long scales, tongue trills, and octave scales on syllables like "mum," "nuh" and "no," moving through the whole range with an easy, speech-like larynx.

Rewrite (with a Sources list, P2-7):

> Seth Riggs, who created Speech Level Singing, was his voice teacher [cite start year]. A 1994 recording of one of their sessions [cite] is ordinary Speech Level Singing work: fast lip rolls on long scales, tongue trills, and octave scales on "mum," "nuh" and "no." The larynx stays easy and speech-like throughout. You do not need his range to borrow the routine. Run the same exercises in your own comfortable range, at a moderate tempo.

---

## 6. Structured data

| Check | Result |
|---|---|
| Compare (12 + hub): FAQPage questions and answers vs visible text | **Match**, 0 misses (`ldcheck.mjs`). The content problem is P1-1: three exclusivity answers are false by the page's own table and ship as FAQ markup. |
| Compare: no Product or Offer node, no competitor price in markup | OK. `dateModified` = `COMPARISONS_CHECKED`. `author` @id dangles (P3-4). |
| Guides (56): FAQPage vs visible | **Match**, 0 misses. Article headline = H1 on all 56. |
| Guides: HowTo (6) | `totalTime` = sum of step durations on all 6 (PT5M, PT8M, PT10M ×3, PT20M). Step text is not visible (P3-3). |
| Singer profiles (7 rendered: adele, arijit-singh, aaliyah, michael-jackson, sinead-oconnor, dangelo, ariana-grande) | **PASS on all 7.** `<h2 id="vocal-range">What is the vocal range of X?</h2>` is followed by an adjacent `<p>` naming the singer, both endpoints and "a reported reference span, not an independently verified physiological limit." The same Q/A is in FAQPage. No `noindex`. The real catalog is 630 "confirmed" + 6 "reviewed" + 0 pending; the pending branch is covered only by the fixture (P3-8). Already pinned for every profile by `lib/singer-range-profile.test.tsx:393-397` (no assertion on the limit wording). |
| Book / Atlas: Book node + free `hasPart` Chapters `isAccessibleForFree: true` | OK and consistent with what is visible. |
| `/pro`: SoftwareApplication `hasPart` → 5 library nodes; offers from `offerFor(…, monthlyOpen)` | OK. The description says "two books and three practice workbooks with five downloadable PDFs", consistent with the page. |
| `/pro/books/*`: Book node | No `offers`, although the page shows $79 / $4.99. `@id`/`url` conflict (P2-8). |
| Book Actions feed | Good: offers depend on `isPlanOnSale`, monthly has `availabilityStarts`/`Ends`, there are no invented ISBNs, and edition IDs are reused. `CATALOG_UPDATED` is a literal (`route.ts:11`); bump it when `workbooks.json` changes, or derive it from the files. |

---

## 7. What is good

- **Competitor facts are disciplined.** No competitor dollar figure appears anywhere, and a test guards it (`lib/comparisons.test.tsx:88-97`). Every row has first-party sources and a checked date. Every Suede number (free cap 5 min, 102 lessons, 636 singers, 26 songs, 24 pop songs, $79) comes from constants, so the cap reads correctly on all 13 compare surfaces.
- **The guides are genuinely distinct.** Only one sentence repeats across 20 or more of 56 posts. There are no invented stats, no "studies show" and no competitor prices. Every FAQ is mirrored exactly in JSON-LD. HowTo durations are honest. The MJ guide reconciles Eb2/D#2 with the catalog and sends range intent to the profile.
- **Most of pass 5 landed.** That includes tables and figures in all three renderers, song facts printed once, the can-you-sing H1, the doctor sentence (20 → 3 chapters), the atlas locked card, the exit card below the body, bylines and the "Review confirmed" definition.
- **The AGENTS.md singer rule holds and is enforced.** It is checked across all 636 profiles, with indexing intact and the pending fixture tested.
- **The feed's offers are dynamic.** The Book Actions feed and `/pro` already switch the monthly offer off at the cutoff; only the static compare and llms copy does not (P2-1).

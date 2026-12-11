# Fleet pass 6: code health, bloat, tests, CI

Repo at `2711c51` (branch `fleet-pass-6` = main after #326). Read-only audit: nothing in the repo was edited. Pass-5 baseline was `ef801f4` (after #263). The clone is shallow (50 commits back to #275), so `ef801f4` is not in local history. All deltas below compare against the pass-5 numbers in `docs/audits/fleet-pass-5/audit-bloat.md`.

Scratch logs (kept outside the repo, not committed): `tsc.log`, `lint.log`, `vitest.log` + `vitest.json`, `vitest-2027.log` (clock shifted to 2027-01-02), `knip.log`, `cr.tsv` (per-file comment counts), `jobs-*.json` and `job-*.log` (CI), `sim.py` (similarity script).

## Baseline results (main is green)

| Check | Result | Wall |
|---|---|---|
| `npx tsc --noEmit` | **pass** (exit 0, no output) | 20 s |
| `npm run lint` (eslint) | **pass** (exit 0, 0 problems) | 32 s |
| `npm test` (vitest run) | **pass**: 297 files (296 passed, 1 skipped), 4,337 tests (4,329 passed, 8 skipped, 0 failed) | 69.8 s (transform 16.4 s, import 76.7 s, tests 85.5 s summed) |
| Same suite with `Date` shifted to 2027-01-02 (after `MONTHLY_SIGNUP_END`) via an `--import` shim | **pass**, identical counts | 50 s |

The 8 skipped tests are the same intentional ones as pass 5 (`lib/account-backup.test.ts` 5, `lib/intake/outbox.test.ts` 3). Nothing is red on main, so there is no P1 from the baseline. The holiday monthly-signup window closes 2027-01-01, and the 2027 run shows no test is a time bomb on that date: every window test mocks `Date.now`.

## Headline numbers

| Metric | Pass 5 (`ef801f4`) | Now (`2711c51`) | Delta |
|---|---|---|---|
| Tracked files | 1,054 | 1,254 | +200 |
| Tracked bytes (`git ls-files -z \| xargs -0 du -cb`) | 20,380,425 | **36,112,960** | **+15.7 MB (+77 %)** |
| `content/pdfs/*.pdf` | 2 files, 5,587,477 | **5 files, 13,255,006 (36.7 % of tree)** | +7.67 MB |
| `content/cover-art/*.jpg` (PDF cover inputs, new in #318) | 0 | 4,660,598 | +4.66 MB |
| `public/covers/*.webp` (new) | 0 | 671,424 | +0.67 MB |
| `lib/blog/**` (57 guide posts as TS data) | 0 | 1,199,681 | +1.2 MB |
| Generated TS (`lib/{atlas,singers,lesson,book}-data.ts` + `singers-lite.ts`) | 2,372,734 | 2,388,912 | +16 KB (flat) |
| `docs/audits/**` | 243,674 | 412,222 | +169 KB |
| `.git` pack (shallow 50) | n/a | 30.9 MiB | |
| Unit tests | 253 files, 3,503 tests, 59.4 s | **297 files, 4,337 tests, 69.8 s** | +44 files, +834 tests, +10.4 s |
| Test lines | 44,947 | 54,879 | +9,932 |
| Source (app/components/lib, non-test, non-generated, excl. blog posts) | 15,897 comment / 62,032 code (20.4 %) | **17,745 / 71,347 (19.9 %)** | +9,315 code, +1,848 comment |
| knip unused exports (default config, tests count as users) | 48 values + 55 types | **61 values + 22 types** (+1 duplicate export) | values up, types down |
| knip unused files (app/components/lib) | 1 | **0** | `lib/singer-search-priority.ts` deleted |
| CI PR wall (last green) | 18.7 min | **14.7 min** (run 48209911431, 880 s) | -4 min |
| CI push to main | 2.2 min | 2.5 min (run 48217922185, 148 s) | flat |

## Status of pass-5 findings

| # | Finding | Status | Evidence now |
|---|---|---|---|
| P1-1 | layout-shift shards 5.3:1 | **FIXED, then drifted** | Now `layout-shift` 560 s and `layout-shift-returning` 603 s of suite time (pass-5 target about 480/500). Wall is down 4 min. See CI. |
| P1-2 | PDFs committed | **STILL OPEN, much worse** | 2 → 5 PDFs, 5.6 → 13.3 MB. #318 rewrote all five (about 13 MB of new blobs in one PR). |
| P2-1 | icon/glyph duplication | **MOSTLY FIXED** | `components/icons.tsx` is shared. `songs/icons.tsx` (16 lines) and `warmups/icons.tsx` (11) are now re-export shims with 9 importers. `pro/glyphs.tsx` is gone. `ui.tsx:464 MicGlyph` uses `IconMic`. `audio/audio-setup.tsx:265-279` still hand-draws the mic. |
| P2-2 | `BLACK_PCS` ×10 | **STILL OPEN (9)** | `grep -rn 'new Set(\[1, 3, 6, 8, 10\])'`: opengraph-image:10, chromatic-strip:12, og-card:3, directory:229, voice-card:19, range-figure:22, piano:11, piano-strip:24, result-view:465. |
| P2-3 | `TONE_TEXT`/`scoreTone`/saved card | **STILL OPEN** | `const TONE_TEXT` ×3, `function scoreTone` ×2. |
| P2-4 | deploy-prod guard | **FIXED** | `scripts/deploy-prod.sh:16,22` refuses a dirty tree and `HEAD != origin/main`. |
| P2-5 | routine helpers ×3 | **STILL OPEN** | 3 exported `*RoutineById`, 3 `STEP_INTRO_SEC = 4`. |
| P2-6 | hooks harness ×4, free-cap mock ×7 | **HALF FIXED** | `tests/hooks-harness.ts` exists and is used by 7 files. The `vi.mock("@/lib/free-cap")` preamble is still in 7 files. |
| P2-7 | label drift | **MOSTLY FIXED** | "Take recorder" 0. "workout" is now 8 comment lines (was 24). |
| P2-8 | freshness pins | **STILL OPEN** | `lib/singer-page-freshness.test.tsx` re-pinned again in #313 (all pins `2026-11-30`). `public/ai-instructions-sitemap.xml` is hand-edited to `2026-12-02`. |
| P3-1 | `singer-search-priority.ts` | **FIXED** (deleted) | |
| P3-2 | dead `"page"` tone | **FIXED** | `grep '"page" \| "session"' components/breath` returns nothing. |
| P3-3 | e2e helpers | **PARTLY** | `openPath` is in `e2e/lib/warmups.mjs` plus a DOM variant at `scripts/audit-mic-gate.mjs:44`. `e2e/lib/args.mjs` exists and 8 files use it, but 8 e2e files and `scripts/audit-mic-gate.mjs` still hand-parse `--executable=` (two spellings: `.slice(13)` ×6 and `.slice("--executable=".length)` ×3). |
| P3-4 | un-export candidates | **STILL OPEN** | `ClerkAuthBridge` + `default` duplicate export, `afterStep`, `MIC_PRIVACY`, `routineMeta`, `formLabel`, `shortTopCanLower`, `toneForGrade`, `GuidedCapNote`, `BLACK_PCS`, `dbToPower`, `scoreMeasuredLine`, `stepsNotReached`, `finishedGoBacks` are all still in knip. |
| P3-5 | duplicate `compile-lessons --check` | **FIXED** | `lib/voice-lessons.test.tsx:158` now spawns on a temp copy to test a rule (a different purpose). |
| P3-6 | room PNGs uncompressed | **STILL OPEN** | `public/room-*.png` 1,031,666 B. |
| P3-7 | unreferenced shots | **FIXED** | `public/shot-0*` deleted. |
| P3-8 | eslint `.agents/**`, `server-only` | **HALF FIXED** | `server-only` is now in `dependencies`. `eslint.config.mjs` still has no `.agents/**` ignore (`eslint --debug .agents` lints 3 files). |
| B11 | small orphans | **PARTLY** | `lib/query-ownership.ts` now has a real importer (`app/voice/page.tsx`). `assets/suede-mark-400.png` is used by `scripts/build-icons.mjs:41`, so it is not an orphan. `components/prepaint.testing.ts` remains. |

## Findings ranked

### P1

**P1-1: the committed binary payload doubled. PDFs and cover art are now 49 % of the tree.**
- Paths: `content/pdfs/*.pdf` (13,255,006 B: atlas 6.31 MB, measured-voice 2.42 MB, three workbooks about 1.5 MB each) and `content/cover-art/*.jpg` (4,660,598 B, 1024×1536, about 0.9-1.0 MB each).
- Evidence: `git log --stat -- content/pdfs content/cover-art` shows #317 added 3 PDFs (1.9 MB), and then #318 re-rendered all five PDFs (5 MB → 13.3 MB) and added 4.66 MB of cover JPGs.
  - Each workbook PDF grew by about 0.9 MB in #318, and that is almost exactly one embedded cover. `scripts/library-cover.mjs:133` inlines `content/cover-art/${slug}.jpg` as base64, unrecompressed, into every PDF.
  - The tree went from 20.4 MB to 36.1 MB. Every future re-render adds about 13 MB of history.
  - `next.config.ts:113-115` bundles all of `content/pdfs/**` (13 MB) into the `/api/book/pdf` function.
- Recommendation:
  1. Now: re-encode the 5 cover JPGs to about q80 at 1024×1536 (about 250 KB each). This saves about 3.4 MB in the tree and about 3.5 MB across the PDFs, with no code change.
  2. Then do the pass-4/5 move: put the PDFs on Vercel Blob (or LFS) and keep only the cover sources in git.
- Saves: about 7 MB now, and about 13 MB of history per future re-render.
- Risk: low for step 1. Medium for Blob, because it touches `app/api/book/pdf/route.ts` and `outputFileTracingIncludes`.

**P1-2: the Chromium cache never warms from main, so the first CI run of every PR downloads Chromium in all six browser jobs.**
- Paths: `.github/workflows/ci.yml:79-81` (browser jobs are `if: github.event_name == 'pull_request'`) and `:128-133` (`actions/cache@v4` key `playwright-chromium-Linux-1.62.1`).
- Evidence:
  - GitHub scopes Actions caches by ref. A cache saved on `refs/pull/N/merge` is invisible to other PRs, and main never runs a browser job, so no main-scoped Chromium cache exists.
  - Logs show `Cache not found for input keys: playwright-chromium-Linux-1.62.1` on the first run of round-27 (48034555531), round-29 (48209911431) and `claude/project-thread-aqns18` (47498044384). There is a hit only on round-28's second run (48208875257).
  - Each of the 6 jobs then races to save, and 5 fail: `Failed to save: Unable to reserve cache … another job may be creating this cache` (job 147984672163).
  - Cost: "Install full Chromium" takes 23-55 s on a miss versus 12-19 s on a hit. That is up to about 40 s on the critical path and about 3 runner-min per PR. Pass 5 reported "cache restored everywhere", but that was a re-run.
- Recommendation: let the push-to-main run save the cache with a cheap step (`actions/cache` + `npx playwright install --no-shell chromium` under `if: github.event_name == 'push'`), or add `restore-keys`. Then every PR restores from main.
- Saves: about 30-40 s wall and about 3 runner-min per new PR.
- Risk: low.

### P2

**P2-1: the browser shards drifted back up. The critical path is now `checks` (184 s) + `layout-shift-returning` (687 s).**
- Evidence: suite times in run 48209911431 were `layout-shift-returning` 603 s, `layout-shift` 560 s, `audio` 538 s, `journeys` 326 s, `mobile-audit` 120 s and `desktop-audit` 120 s.
  - The returning shard is one 240 s full-route mobile run plus 33 state runs at about 11 s each. Most of each state run is a fresh `node e2e/cls.mjs` process and Chromium launch.
  - The audio shard is dominated by `mic-release.mjs` (210 s), `breath-gate.mjs` (95 s) and `pitch-precision.mjs` (72 s).
- Recommendation:
  1. Let `cls.mjs` take a list of `--state=` values and run them in one browser, with one context per state. That would save about 5-7 s per state, about 150-200 s per layout-shift shard.
  2. Or merge `mobile-audit` and `desktop-audit` into one job (240 s), and use the freed runner for a third layout-shift shard.
  3. `e2e/suite.test.mjs` should also assert a time budget per shard, not only membership.
- Saves: about 3 min of PR wall time.
- Risk: low.

**P2-2: JSON-LD is hand-built in about 25 page files, even though `lib/page-jsonld.ts` already has FAQ and breadcrumb support.**
- Evidence:
  - FAQPage is hand-rolled 13 times: `"@type": "Question"` appears in `app/singers/[slug]/page.tsx:366`, `singers/records:180`, `singers/page:111`, `singers/voice-type/[type]:164`, `can-you-sing/[slug]:262`, `pro/page:143`, `app/page:224`, `atlas/vocal-range-by-voice-type:293`, `extension:159`, `guides/[slug]:116`, `learn/page:204`, `components/compare/parts.tsx:303` and `components/guide.tsx:159`. The shared builder is at `lib/page-jsonld.ts:78`.
  - BreadcrumbList is hand-rolled in 10 files (`"@type": "ListItem"`). The shared version is `page-jsonld.ts:29`, and it is not exported.
  - There are 3 different ways to emit the script tag, across 33 `application/ld+json` sites:
    - `components/compare/parts.tsx:313` has a `JsonLd` component that escapes `<`.
    - `app/pro/page.tsx:157` and `app/pro/books/[slug]/page.tsx:59` escape `<` inline.
    - The other 30 call `JSON.stringify` raw (for example `app/guides/[slug]/page.tsx:126` and `app/singers/[slug]/page.tsx:394`).
  - The data is static content, but blog/guide bodies and singer copy flow into these strings. A literal `</script>` in content would break the page.
- Recommendation: export `faqPageNode(url, items)` and `breadcrumbList(crumbs)` from `lib/page-jsonld.ts`, and move `JsonLd` from `components/compare/parts.tsx` to `components/json-ld.tsx` (escaped). Use them in all 33 sites.
- Saves: about 200 lines and gives one escaping rule.
- Risk: low. Many SEO tests parse the JSON-LD (`lib/schema-entities.test.tsx`, `on-page-seo`), so behaviour is pinned.

**P2-3: the book and atlas reading families are copies.**
- Evidence (`sim.py`, trimmed non-blank lines):
  - `scripts/build-book-pdf.mjs` (554) vs `scripts/build-atlas-pdf.mjs` (586): 295 matched lines, 57 %/54 %. `scripts/markdown-pdf.mjs` (77) was meant to be the shared part.
  - `components/book/reader.tsx` (237) vs `components/atlas/reader.tsx` (219): 56 %/61 %.
  - `app/book/[slug]/page.tsx` (264) vs `app/atlas/[slug]/page.tsx` (236): 43 %/49 %.
  - `app/book/page.tsx` vs `app/atlas/page.tsx`: 63 % of book.
- Recommendation: put the shared HTML shell, CSS, TOC and cover in `scripts/markdown-pdf.mjs`, and build a `ChapterReader` that takes a `section: "book" | "atlas"`, as `chapterJsonLd` already does.
- Saves: about 250 lines in scripts and about 150 in app/components.
- Risk: medium. PDF output must be re-diffed, and the readers carry paid-gate logic.

**P2-4: the five-book library is described in parallel lists and literals.**
- Evidence:
  - `app/api/book/pdf/route.ts:43-47` hard-codes `measured-voice` and `atlas` next to `workbooks.map(...)`, while `lib/library-schema.ts:7` has `LIBRARY_BOOKS = [...BOOKS, ...workbooks]`.
  - "Keep all five PDFs" / "all five PDFs" is a literal in `app/book/[slug]/page.tsx:231`, `app/atlas/[slug]/page.tsx:203`, `components/book/reader.tsx:149`, `components/atlas/reader.tsx:142`, `components/pro/moments.tsx:244`, `components/pro/pro-client.tsx:559-560`, `components/pro/unlock-stack.tsx:59`, `app/pro/page.tsx:58`, `app/pro/books/[slug]/page.tsx:83` and `app/book-actions.json/route.ts:22,31`. That is 23 hits in total.
  - `app/book-actions.json/route.ts:11` has a manual `CATALOG_UPDATED = Date.parse("2026-12-04T05:46:00Z")` with "Update when the catalog changes".
- Recommendation: derive the PDF map from `LIBRARY_BOOKS`. Add `LIBRARY_PDF_COUNT` and one `KEEP_ALL_PDFS` line to `lib/pro-inventory.ts`, which already holds the other counts. Derive `CATALOG_UPDATED` from the library data, or pin it with a fingerprint test.
- Saves: about 15 lines, and a 6th book would need one edit instead of 12.
- Risk: low.

**P2-5: pass-5 clusters still open.** `BLACK_PCS` ×9 (about 20 lines), `TONE_TEXT`/`scoreTone`/saved card (about 60), routine helpers ×3 (about 50), free-cap mock preamble ×7 (about 80), freshness pins (P2-8). Each is unchanged since pass 5. See the duplication table.

**P2-6: tests that render every singer page now cost about 20 s of the 85 s summed.**
- Evidence: the slowest files that SSR all 636 profiles are `lib/singer-range-profile.test.tsx` 6.9 s, `lib/singer-page-search-intent.test.tsx` 6.4 s (up from 2.8 s), `lib/on-page-headings.test.tsx` 5.9 s and `lib/on-page-seo.test.tsx` 4.2 s. 15 test files import the singer page or route.
  - `singer-page-search-intent.test.tsx:250-257` documents a cold-start timeout flake that was "fixed" by raising the budget.
- Recommendation: add a shared `tests/singer-render-cache.ts` (render each slug once per worker, memoised) and point the 4 heavy files at it.
- Saves: about 8-10 s summed, and it removes the timeout-raise pattern.
- Risk: low.

### P3

**P3-1: new unused exports since pass 5 (grep-confirmed).**
- Dead even within their own file (`grep -rnw` over app/components/lib/contracts/e2e/scripts, tests included, finds only the definition):
  - `ROOM_COUNT` (`lib/pro-inventory.ts:114`)
  - `LEGACY_BLOG_PATH` (`lib/blog/index.ts:8`, with a dated comment)
- Used only inside their own file (un-export): `vsSlug`, `alternativesSlug`, `competitorPriceAnswer` (`lib/comparisons.ts:414-427`), `CompetitorPrice` (`components/compare/parts.tsx`), `lifetimeDisputeStatus` (`lib/stripe.ts`), `ORG_SAME_AS`, `ORG_LOGO`, `AUTHOR_ALIAS`, `VOICE_PAGE_URL`, `SAFETY_HREF`, `packsLabel`, `signedMeanCents`, `WeekStrip`, `outputLagSec`.
- Redundant re-exports: `components/pro/ui.tsx:21,28` re-exports `PRO_PRICE_MONTHLY`, `ProTerms` and `useProAsk` from `price.ts`/`price-label.tsx`, and nobody imports them via `ui`. `components/recorder/icons.tsx` `IconMic` is unused.
- Saves: about 5 lines deleted and about 20 `export` keywords. Risk: none.

**P3-2: `eslint.config.mjs` still lints `.agents/**`** (3 template files). Add it to `globalIgnores`. Carried from pass 4.

**P3-3: the PDF builders have no npm script or documentation.** `scripts/build-workbooks.mjs` is referenced nowhere (`grep -rn build-workbooks` returns 0 hits outside itself). `build-book-pdf` and `build-atlas-pdf` are mentioned only in docs. Add `"pdf": "node scripts/build-book-pdf.mjs && …"` so a re-render is reproducible.

**P3-4: `songs/icons.tsx` and `warmups/icons.tsx` are re-export shims** with 9 importers. Point the importers at `@/components/icons` and delete the shims (27 lines).

**P3-5: `audio/audio-setup.tsx:265-279` still has its own `MicGlyph`.** Use `IconMic` the way `ui.tsx:464` does (about 14 lines).

**P3-6: `--executable=` parsing is still hand-rolled in 9 files** (8 e2e, 1 script) even though `e2e/lib/args.mjs` exists (about 30 lines).

## Dead code (grep proof)

| Item | Proof | Action |
|---|---|---|
| `ROOM_COUNT` `lib/pro-inventory.ts:114` | `grep -rnw ROOM_COUNT app components lib contracts e2e scripts` → 1 hit (the definition) | delete |
| `LEGACY_BLOG_PATH` `lib/blog/index.ts:8` | same grep → 1 hit. The `/blog` redirect lives in `next.config.ts` as a literal | delete (with its dated comment) |
| `ClerkAuthBridge` `default` export `components/account/clerk-auth-bridge.tsx` | knip "Duplicate exports". Only the named export is imported | drop default |
| `IconMic` `components/recorder/icons.tsx` | knip. Recorder uses its own Play/Stop/etc. | delete |
| 22 unused exported types | knip `Unused exported types (22)`, for example `lib/blog/types.ts` ×9, `contracts/*Contract` ×3 | un-export |
| New files since pass 5 with no importer | none. 159 files were added since #275, and every new `components/`/`lib/` module has at least 1 non-test importer. `components/programs/streak-bridge.tsx` is loaded via `dynamic()` at `components/nav.tsx:35`. | none |
| knip "unused files" (43) | all are CLI entries: the e2e scripts are run by `e2e/suite.mjs`, and the `scripts/*` PDF builders and marketing renderers are run by hand, plus `.agents` templates | no action (add a knip config with these entries to silence) |

## Duplication clusters

"% identical" = `difflib.SequenceMatcher` over trimmed non-blank lines (`sim.py`). This is an upper bound.

| Cluster | Files (lines) | % identical | Recommendation | Lines saved |
|---|---|---|---|---|
| **JSON-LD FAQ/breadcrumb (new)** | 13 FAQPage + 10 BreadcrumbList sites (P2-2) | 100 % shape, 8-12 lines each | `faqPageNode`/`breadcrumbList` exported from `lib/page-jsonld.ts` | ~140 |
| **JSON-LD script tag (new)** | 33 `application/ld+json` sites, 3 styles | 30 of 33 unescaped | one `components/json-ld.tsx` | ~60 |
| **PDF builders (new)** | `build-book-pdf.mjs` 554 / `build-atlas-pdf.mjs` 586 | 57 % / 54 % (295 lines) | move to `markdown-pdf.mjs` | ~250 |
| **Book vs atlas readers (new)** | `components/{book,atlas}/reader.tsx` 237/219 | 56 % / 61 % | `ChapterReader section=` | ~100 |
| **Book vs atlas chapter pages** | `app/{book,atlas}/[slug]/page.tsx` 264/236 | 43 % / 49 % | shared chapter page body | ~80 |
| **Library copy constants (new)** | 23 "all five PDFs"-type literals, 2 PDF lists | 100 % literals | `pro-inventory` constants | ~15 |
| vs vs alternatives page | `app/compare/[slug]/page.tsx` `VsPage` vs `AlternativesPage` (66/67 lines) | 44 % | keep (one route, two real layouts) | 0 |
| beginner / best-of / songwriting | `lib/blog/posts/*.ts` (57 files, 1.18 MB data) | 13 repeated lines across posts (2 KB) | keep. These are data, not template copies. | 0 |
| Black-key set (pass 5) | 9 sites | 100 % | `isBlackKey` in `lib/audio/notes.ts` | ~20 |
| Session summary (pass 5) | `TONE_TEXT` ×3, `scoreTone` ×2, saved card ×3 | 90-100 % | `grade.ts` + `SavedCard` | ~60 |
| Routine helpers (pass 5) | `{warmups,ear,breath}/routines.ts` | ~95 % of helpers | `routineCatalog()` | ~50 |
| free-cap mock (pass 5) | 7 test files | ~90 % | `tests/mock-free-cap.ts` | ~80 |
| e2e argv (pass 5) | 9 files still hand-parse | 2 spellings | `e2e/lib/args.mjs` | ~30 |
| Icon shims / audio-setup mic | 2 shims + 1 glyph | 100 % | delete shims | ~40 |
| **Total** | | | | **~925** |

## Test cost

297 files, 4,337 tests (4,329 passed, 8 skipped). Wall 69.8 s locally. CI "Test" step takes 51-68 s. Summed file time 85 s: `lib` 40.4 s, `lib/audio` 24.8 s, `components` 12.5 s, `e2e` 3.2 s, `app` 2.5 s.

### Slowest 10 files

| ms | tests | file |
|---|---|---|
| 11,022 | 17 | `lib/audio/breath-detect.test.ts` (one test is 4.9 s: "reports no inhale in any non-breath scene") |
| 9,792 | 30 | `lib/audio/pitch-fft.test.ts` |
| 6,935 | 39 | `lib/singer-range-profile.test.tsx` (new to the top 10) |
| 6,422 | 63 | `lib/singer-page-search-intent.test.tsx` (was 2.8 s) |
| 5,938 | 20 | `lib/on-page-headings.test.tsx` (one test is 3.75 s: every singer URL) |
| 4,242 | 112 | `lib/on-page-seo.test.tsx` |
| 3,335 | 10 | `lib/audio/pitch-precision.test.ts` |
| 2,959 | 29 | `e2e/cls.test.mjs` |
| 1,379 | 70 | `lib/voice-lessons.test.tsx` |
| 1,030 | 40 | `lib/keyword-title-alignment.test.tsx` |

### Churn-prone and flaky patterns

- **Fingerprint and date pins**: `lib/singer-page-freshness.test.tsx` pins 7 profiles to sha256 fingerprints and `lastModified: "2026-11-30"`. It was re-pinned in #275, #276, #277 and #313. Its header comment block (lines 43-56) is a growing changelog.
- **Literal dates**: the top files are `lib/progress.test.ts` 65, `lib/weekly-report.test.ts` 64, `lib/programs.test.ts` 40 and `lib/daily-three.test.ts` 37. These are fixture dates under controlled clocks, so they are fine. Tests using `new Date()`/`Date.now()` with no fake timers: `components/nav.test.tsx`, `practice/free-cap.test.tsx`, `progress/charts.test.tsx` (2), `range/pitch-meter.test.tsx` and `songs/library-visit-unlock.test.tsx`. All of them passed under the 2027-01-02 shift.
- **Copy pins**: 360 assertions with a literal of 40 characters or more. The top files are `components/programs/today-card.test.tsx` 27, `range/result-view.test.ts` 23, `can-you-sing/verdict.test.tsx` 21, `range/pitch-meter.test.tsx` 19 and `pro/pro-client.test.tsx` 13.
- **Source-text assertions**: 42 test files `readFileSync` a `.ts`/`.tsx` and assert on its text (150 `expect(src).toContain` calls). The worst are `components/range/pitch-meter.test.tsx` 27 and `pro/pro-client.test.tsx` 15. One example: `components/pro/gate-links.test.tsx:183-184` pins the JSX expression `{proAsk(ASK_GO_PRO, monthlyOpen)}`, which breaks on any harmless refactor.
- **Raised timeouts**: `singer-page-search-intent` (cold-start batch), `lib/song-first-practice.test.ts:94` (20 s), `pitch-precision` (15 s), and 3 spawn tests (10 s). They are stable today. P2-6 removes the first.
- **Real sleeps**: `lib/use-pro-result-on-leave.test.ts:122` waits `setTimeout(r, 5)`. This is a tiny race, so prefer fake timers.

## CI timings

Last runs on main (`/actions/runs?branch=main`): CI push 48217922185 succeeded in 148 s (`checks` only: Test 51 s, Build 36 s, Lint 24 s). The others are IndexNow dispatches (about 30 s each, one cancelled duplicate at 03:04:22, a double dispatch). There were no failures on main.

PR runs (`browser` needs `checks`):

| Job | 48209911431 (round 29) | 48208875257 (round 28) | 48034555531 (round 27) |
|---|---|---|---|
| Static checks and build | 184 s (Test 63, Build 43, Lint 29) | 203 s | 166 s |
| layout-shift-returning | **687 s** (suite 603) | 659 (619) | 652 (610) |
| layout-shift | 617 (560) | 611 (572) | 618 (561) |
| audio | 605 (538) | 584 (539) | 569 (519) |
| journeys | 386 (326) | 336 (299) | 366 (302) |
| desktop-audit | 209 (120) | 160 (120) | 148 (113) |
| mobile-audit | 174 (120) | 163 (125) | 163 (121) |
| **Run wall** | **880 s (14.7 min)** | 870 s | 826 s |
| Chromium cache | **miss** (6/6) | hit | **miss** |
| npm cache | hit | hit | hit |

- Shard balance: the top three shards are within 12 % of each other (603/560/538), so the 5.3:1 imbalance is gone. All three are about 25 % above the pass-5 target of about 480/500 s, and the two audit shards are idle about 80 % of the critical path. Wall is 14.7 min, compared with 18.7 in pass 5.
- In the returning shard, about 33 `cls.mjs` state invocations run for 10-11 s each (`job-147984672163.log` lines 625-855), and each one starts a new Chromium. Batch the states (P2-1).
- In the audio shard, `mic-release.mjs` takes 210 s (02:08:49 → 02:12:19). It is the single biggest e2e command after the full-route CLS runs.

## Comment bloat

Method: as in pass 5 (`cr.tsv`). It covers 416 non-test, non-generated `.ts/.tsx` files in app/components/lib, excluding `lib/blog/posts/*`. A line counts as a comment if it starts with `//`, `/*`, `*` or `{/*`. Total: 17,745 comment vs 71,347 code, **19.9 %** (pass 5: 20.4 %). The ratio fell, but absolute comment lines grew by 1,848.

### 15 worst (files with at least 40 comment lines, by ratio)

| Ratio | Comment | Code | File |
|---|---|---|---|
| 0.84 | 41 | 8 | `lib/audio/frame-clock.ts` |
| 0.64 | 63 | 35 | `lib/audio/latency.ts` |
| 0.64 | 104 | 59 | `components/prepaint.tsx` |
| 0.61 | 65 | 42 | `lib/chart-colors.ts` |
| 0.60 | 45 | 30 | `app/robots.ts` |
| 0.58 | 64 | 47 | `lib/organization.ts` |
| 0.57 | 49 | 37 | `components/practice/program-range-note.ts` |
| 0.57 | 48 | 36 | `lib/audio/f0-trace.ts` |
| 0.55 | 81 | 67 | `lib/og.ts` |
| 0.52 | 71 | 66 | `components/songs/types.ts` |
| 0.51 | 65 | 62 | `lib/pro-inventory.ts` |
| 0.51 | 40 | 39 | `components/account/save-state.ts` |
| 0.50 | 50 | 50 | `lib/pro-sample.ts` (new to the list) |
| 0.48 | 47 | 51 | `components/range/pitch-meter-hint.ts` |
| 0.47 | 78 | 89 | `lib/audio/voiced-run.ts` |

By absolute count: `lib/programs.ts` 608 (was 571), `components/songs/lib.ts` 544 (was 453, **+91**), `song-player.tsx` 359, `pro/pro-client.tsx` 291 (was 247), `warmups/exercises.ts` 277, `lib/audio/pitch.ts` 266, `range/pitch-meter.tsx` 252, `warmups/exercise-player.tsx` 234, `lib/progress.ts` 224, `lib/pro.ts` 220.

### 10 stale comments

| # | Location | Why it is stale |
|---|---|---|
| 1 | `lib/singer-page-search-intent.test.tsx:251` | "Each batch server-renders 64 singer pages", but `SINGER_RENDER_BATCH_SIZE = 32` at :155. |
| 2 | `lib/blog/types.ts:6` | "app/blog/[slug]/page.tsx renders every post". The route moved to `app/guides/[slug]/page.tsx` (`app/blog` no longer exists). |
| 3 | `components/pro/moments.tsx:64` | "app/api/checkout/route.ts:36-37 builds the return URLs". They are now at `route.ts:131-132`. This was stale in pass 5 too, and the line moved further. |
| 4 | `components/weekly-report-card.tsx:154` | "The drawer-close pattern from v2-banner.tsx". That file was deleted in #263. Carried from pass 5. |
| 5 | `lib/blog/index.ts:7` | "Where the column lived until 2026-11-16". This dated history sits on the dead export `LEGACY_BLOG_PATH`. |
| 6 | `lib/singers.ts:146` | "Re-checked 2026-11-02 against all 633 sameAs titles (636 singers…)". This is a dated audit log in a code comment, and its counts will drift with the next singer batch. The same applies to `lib/llms-txt.ts:4-14` ("what is now a 636-profile directory", the 2026-08-21 history). |
| 7 | `lib/og.ts:83` | "a production sweep on 2026-08-28 found eight such…". This is an incident narrative and belongs in the PR or commit message. Carried. |
| 8 | `lib/prepaint-config.ts:10,74`, `lib/prepaint.ts:38`, `components/prepaint.tsx:106`, `lib/programs.ts:173` | They still say "the ear room's workouts". The UI and identifiers say "routine". |
| 9 | `lib/page-jsonld.ts:1-8` | "Minimal structured data for pages that had none … the 2026-10-03 content sweep listed ten indexable pages". It now also serves learn/voice stage and module pages and the contact page, and has FAQ support. The header describes its origin, not its role. |
| 10 | `app/book-actions.json/route.ts:10-11` | `CATALOG_UPDATED` "Update when the catalog changes" is a manual timestamp with no guard. It will go stale on the next library change (see P2-4). |

Fixed since pass 5: `e2e/audits/80-states.mjs` "drills.ts", `.github/workflows/ci.yml:79` (now "Pull requests only; a push to main re-runs the static checks and build"), `breath-runner.tsx:99` orphan doc, and the breath "page/session" tone comments.

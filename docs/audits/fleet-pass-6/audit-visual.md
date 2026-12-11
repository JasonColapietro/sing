# Visual audit, fleet pass 6

Live production https://sing.suedeai.ai (main 2711c51), captured 2026-12-11 with Playwright Chromium at 375x812 and 1280x800, first screen and full page, 36 routes, first visitor with nothing dismissed. This was read-only: nothing in `/home/user/sing` was changed.

Method note: full-page captures scroll quickly, so scroll-triggered figures can show their unanimated state. The homepage coach report looked empty at 1280 for this reason. A settled re-capture (`crops/home-1280-pro-settled.png`) and a reduced-motion one (`crops/home-1280-pro-reduced.png`) both render correctly, so this is not a site bug.

## Verdict

Most of pass 5's image list shipped. These are now live:
- the warmup lane figure
- ghost figures on /progress
- program week strips
- ear-training game glyphs
- the source-filter diagram in Book chapter 1
- range bars on /can-you-sing
- melody contours on /songs
- phone-visible stage and glossary figures
- full-colour recorder takes
- serif share cards for the whole site and for /pro
- book covers on /pro, including a new illustrated five-cover "Suede Sing library" band, which is the best-looking new surface

The site now reads as an instrument maker's site on the rooms, /pro, /voice and /singers/adele.

The problems now come from the pages added since pass 5 (compare, guides, song detail, can-you-sing detail, lesson, extension, book detail):
- They are text-only: apart from the guides, every one has zero drawn objects except the Google Cloud badge.
- None uses `FigureFrame`.
- Compare, can-you-sing detail, extension and song detail still use the boxed `SectionLabel` pill that the rooms dropped in 4.2.
- The guide template (`components/blog/*`) is a separate design language. It has its own "INFOGRAPHIC" card header, no hairline labels, a narrow column offset from the page's left edge, and full-colour third-party YouTube thumbnails, one of which is neon green.
- One real rendering bug: `lib/markdown.tsx` has no ordered-list support, so numbered steps in 24 of 56 guides collapse into one run-on paragraph ("1. Choose four chords… 2. Sing nonsense first… 3. …").

Sitewide, pages got taller:
- The footer zone is about 2,245px on a phone: footer 1,709px, the Google Cloud band 339px, and the Skills/GitHub buttons 197px. In pass 5 it was 1,228px.
- The Google Cloud band is drawn in system-ui and navy `#172b4d` on a cool white. That is the one off-palette block on every page.
- The homepage at 375 grew from 9,516px to 14,516px.

Three pass-5 items are unchanged:
- The homepage portrait is still a 20% wash behind the h1 on phones.
- The /analyze spectrogram still has even "wood-grain" bands.
- The /singers hero is still text with no chart preview.

## Metrics

Columns:
- **Text share** is distinct text pixel-rows divided by page height.
- **img (375)** counts `<img>` elements at least 24px wide. Every page has 1 because of the Google Cloud badge, so 1 means the page has no images of its own.
- **Drawn ≥24px** counts every img, svg or canvas of at least 24x24, including decorative ones.
- **Above fold** is that same count inside the first screen.

No route overflowed horizontally at 375. Source data: `metrics.json`.

| Route | H 375 / 1280 (pass 5 @375) | Text share 375 / 1280 | img (375) | Drawn ≥24px 375 / 1280 (pass 5) | Above fold 375 / 1280 |
|---|---|---|---|---|---|
| `/` | 14516 / 9114 (9516) | 49% / 46% | 11 | 26 / 26 (18) | 2 / 3 |
| `/pro` | 14634 / 8424 (11819) | 59% / 60% | 6 | 10 / 10 (1) | 0 / 1 |
| `/range` | 11770 / 6655 (10693) | 63% / 53% | 1 | 3 / 3 (2) | 1 / 2 |
| `/studio` | 10198 / 6018 (9167) | 61% / 52% | 1 | 3 / 3 (2) | 1 / 2 |
| `/warmups` | 11344 / 6550 (10156) | 75% / 74% | 1 | 42 / 42 (40) | 0 / 1 |
| `/songs` | 11946 / 6732 (10790) | 60% / 52% | 1 | 2 / 2 (1); contours are inline svg <24px tall | 0 / 1 |
| `/ear-training` | 13552 / 8007 (12073) | 60% / 53% | 1 | 26 / 26 (1) | 1 / 1 |
| `/breath` | 12151 / 6579 (11105) | 63% / 54% | 1 | 6 / 6 (5) | 0 / 1 |
| `/recorder` | 10209 / 5861 (9053) | 57% / 51% | 1 | 4 / 4 (3) | 1 / 2 |
| `/analyze` | 12530 / 7182 (10878) | 63% / 55% | 1 | 4 / 4 (2) | 1 / 2 |
| `/progress` | 7955 / 5546 (6454) | 58% / 50% | 1 | 5 / 5 (1) | 0 / 0 |
| `/programs` | 7767 / 4007 (4598) | 60% / 58% | 1 | 1 / 1 (0); week strips are <24px tall | 0 / 0 |
| `/tools` | 10908 / 6015 (9890) | 58% / 52% | 1 | 1 / 1 (0) | 0 / 0 |
| `/learn` | 11548 / 6060 (10476) | 61% / 55% | 1 | 1 / 1 (0) | 0 / 0 |
| `/learn/voice` | 12507 / 7174 (11106) | 60% / 56% | 1 | 8 / 8 (0/7) | 0 / 0 |
| `/book` | 8839 / 5302 (6898) | 68% / 54% | 3 | 3 / 3 (1) | 2 / 2 |
| `/book/what-your-voice-is` | 11027 / 6544 (9995) | 68% / 60% | 2 | 3 / 3 (0) | 1 / 2 |
| `/atlas` | 10832 / 7459 (10017) | 82% / 74% | 3 | 3 / 3 (1) | 2 / 2 |
| `/singers` | 20156 / 11341 (19140) | 66% / 68% | 1 | 2 / 2 (1) | 0 / 0 |
| `/singers/adele` | 9647 / 6373 (6551) | 63% / 53% | 1 | 3 / 3 (2) | 0 / 1 |
| `/can-you-sing` | 7732 / 3628 (6332) | 54% / 54% | 1 | 1 / 1 (0); range bars are divs | 0 / 0 |
| `/glossary` | 23878 / 14986 (14101) | 73% / 62% | 2 | 7 / 7 (1/6) | 1 / 2 |
| `/changelog` | 18562 / 13512 (12614) | 65% / 56% | 1 | 1 / 1 (0) | 0 / 0 |
| **New since pass 5** | | | | | |
| `/compare` | 6935 / 4557 | 66% / 61% | 1 | 1 / 1 | 0 / 0 |
| `/compare/suede-sing-vs-yousician` | 6814 / 4243 | 66% / 58% | 1 | 1 / 1 | 0 / 0 |
| `/compare/yousician-alternatives` | 6877 / 4448 | 66% / 59% | 1 | 1 / 1 | 0 / 0 |
| `/guides` | 16209 / 6907 | 64% / 59% | 1 | 1 / 1 | 0 / 0 |
| `/guides/songwriting-tips-for-singers` | 15821 / 10747 | 65% / 55% | 3 (2 YouTube) | 5 / 5 | 0 / 0 |
| `/guides/singing-exercises-for-beginners` | 19465 / 13030 | 64% / 55% | 3 (2 YouTube) | 5 / 5 | 0 / 0 |
| `/guides/best-vocal-warm-ups` | 17656 / 12012 | 64% / 56% | 3 (2 YouTube) | 5 / 5 | 0 / 0 |
| `/songs/twinkle-twinkle-little-star` | 5388 / 3447 | 58% / 52% | 1 | 1 / 1 | 0 / 0 |
| `/can-you-sing/espresso` | 5296 / 3237 | 61% / 57% | 1 | 1 / 1 | 0 / 0 |
| `/pro/books/finding-the-note` | 4340 / 2896 | 66% / 64% | 2 | 2 / 2 | 1 / 1 |
| `/voice` | 8945 / 4773 | 46% / 44% | 6 | 6 / 6 | 0 / 2 |
| `/extension` | 6123 / 4012 | 64% / 57% | 1 | 2 / 2 | 1 / 1 |
| `/learn/voice/…/self-check-an-easy-straw-pattern` | 5780 / 3726 | 64% / 56% | 1 | 1 / 1 | 0 / 0 |

Reading the numbers:
- Every comparable route got taller at 375, by about 500 to 1,100px. Roughly 1,000px of that on each page is the larger footer zone.
- Drawn objects rose where pass 5 asked for them: /pro from 1 to 10, ear-training from 1 to 26, progress from 1 to 5, learn/voice from 0 to 8.
- Nine routes still have zero drawings of their own: all three compare pages, /guides, the song detail, the can-you-sing detail, /learn, /tools and /changelog.
- Text share barely moved. /atlas (82%) and /warmups (75%) are still the densest pages.

## Per-route issues

| Route | Problem | Fix (component path) |
|---|---|---|
| All, footer zone | The 375 footer is 1,709px, plus a 339px Google Cloud band, plus a 197px Skills/GitHub row: about 2,245px after the last content. The band is set in system-ui with navy `#172b4d` titles on cool white with a grey border, the only non-paper surface on the site. | Keep the badge prominent (owner directive, #292) but put it on the brand: paper or `--color-panel` background, Manrope body, ink title, gold hairline above it. Merge the Skills/GitHub buttons into the footer's bottom mono row. `components/GoogleCloudPartnerBadge.tsx`, `app/layout.tsx:131`, `components/site-footer.tsx`. Collapse REFERENCE/PRACTICE into `<details>` on phones as BY VOICE TYPE/BY GENRE already are. |
| `/` 375 | The portrait is still a 20% wash behind "Sing one note" (pass-5 item, not done). | At <640px show the photo at full opacity: a 4:3 crop under the buttons, or a 96px circle beside the kicker. `components/landing/hero-split.tsx`. |
| `/` both | The iOS band ("Singing app for iPhone and Android: Suede Voice") still shows `/room-range.png`, a web screenshot. Real iOS screenshots already ship in `public/voice/ios-*.jpg`. | Swap to `/voice/ios-famous-ranges.jpg` in a phone frame. `components/landing/ios-band.tsx:60`. |
| `/` both | The "What a session looks like" phone shots are about 146px wide at 375 and every word in them is illegible; they sit last before the footer. | One shot at 260px with the others in a horizontal snap row, or retire them for live `TraceFigure`/calendar figures. `app/page.tsx:259`. |
| `/` 375 | The comparison table on the homepage clips mid-word with a "swipe sideways" hint. It is the third table-like block in a row. | On phones render the app rows as stacked cards (name, built for, price), the same as /pro's free-vs-pro table already does. `components/landing/comparison.tsx`. |
| `/pro` 375 | Two ledes: "Pro removes the 5-minute daily limit…" sits above the buttons and "Free scores every session, charts…" below them, so the hero runs to about 1,050px before the coach report. | Keep one lede on phones (hide the second `max-sm:hidden`). `app/pro/page.tsx`. |
| `/pro` | The library kicker "INCLUDED WITH EVERY PRO PLAN" is a boxed pill and "The Suede Sing library" h2 is larger than every other h2 on the page. The hero kicker is also boxed. | Use `SectionHeading` (hairline label + standard h2). `app/pro/page.tsx`. |
| `/range` | The default tab is Pitch, so the "range test" page's first screen shows a pitch trace and no keyboard. The header is still centred at 1280 with no kicker pill. The two notes "This is the test itself…" and "Singing with a guitarist?…" float as 430px centred cards in empty paper at 1280. | Show `RangeFigure` with the Range test tab; left-align the header with a RANGE kicker like the sibling rooms. Fold the two notes into one `Card` at full content width. `app/range/page.tsx`, `components/range/*`. |
| `/studio` | "Inside the studio" is still four text-only cards under a boxed label. The caption "WHAT THE TRACE DRAWS ONCE THE MIC IS / ON" still orphans a word. | Card miniatures (pass-5 image #3); hairline label; `text-wrap:balance` on `FigureFrame` captions. `components/studio/*`, `components/figures/frame.tsx`. |
| `/warmups` | The lane figure landed but is a 160px-wide inset in the corner of "How a warmup works here"; the routine card and "Today's three" rows still have no `PatternGlyph`. | Put the lane figure at the top of the gate at full card width (min-height 120/200px). Glyph before each "Today's three" row. `components/warmups/*`. |
| `/songs` | The piano-roll example is a 330px centred box under the gate at 1280, leaving 60% of the row empty. | Full content width, or put it in the gate's right column. `components/songs/*`. |
| `/songs/[slug]` (new) | The detail page is all numbers and note-name strings ("C4 C4 G4 G4 A4 A4 G4"): no piano roll, no contour, though both components exist. | `PianoRollFigure` of the transcribed phrase under the h1, or `MelodyContour` at 100% width above each phrase line. `app/songs/[slug]/page.tsx`. |
| `/ear-training`, `/breath` | In-body labels are still boxed: EAR TRAINING ROUTINES, PATH, EASY/MEDIUM/HARD, CHASE THE NOTES, BREATH. The 375 rows "10 ROUNDS · NOT PLAYED YET" wrap to three lines. | Use `SectionLabel hairline`; shorten to "10 rounds · new". `components/ear/ear-training-client.tsx`, `components/breath/*`. |
| `/breath` 375 | Drill figures still take a fixed left column, squeezing text to about 150px; Box breathing's row is about 300px tall. | `flex-col sm:flex-row`, figure `h-16 w-full` above the title. `components/breath/*`. |
| `/recorder` | Takes are now full colour (fixed). The caption "A SAVED TAKE, AS THIS LIST SHOWS / IT" still orphans a word. | Shorten the caption and balance it. `components/figures/frame.tsx`. |
| `/analyze` | The spectrogram still reads as wood grain: about 14 evenly spaced, equal-weight bands with no upward convergence on the log axis. Tone and vocal-load panels show empty zeros. | Regenerate from n·f0 with 1/n amplitude (pass-5 fix). Ghost example values at 28% like /progress. `components/figures/spectrogram-figure.tsx`, `components/analyze/*`. |
| `/progress` | Ghost figures landed and look good. The headings "Practice calendar", "Trends" and "Your data" are bare small serif with no hairline label, unlike every other section. | Use `SectionHeading`. `components/progress/progress-client.tsx`. |
| `/programs` | Week strips landed (violet squares). Each card still has a dense "What gets measured" paragraph of about 90 words in 12px. | Clamp it to 2 lines with a "More" disclosure. Give the strip amber (practice), hollow (rest) and teal (test) marks as specified. `components/programs/programs-client.tsx`. |
| `/learn` | Still no figure. The seven-day plan is a list; boxed pills read START HERE, A REPEATABLE SESSION, FIRST WEEK, VOCAL FUNDAMENTALS, REFERENCE, QUESTIONS. | Reuse the chapter-1 source-filter figure on "Understand your voice"; seven-day strip figure; hairline labels. `app/learn/page.tsx`. |
| `/learn/voice`, `/glossary` 375 | Stage and group figures now show on phones but at about 80x24px, centred above the label, so they read as specks. | Full width at 48-64px height, left-aligned with the stage label. `app/learn/voice/page.tsx`, `app/glossary/page.tsx` (`ReferenceFigure`). |
| `/learn/voice/…/lesson` (new) | The 375 kicker "STAGE 2 · STRAW AND LIP TRILL · SELF-CHECK · 4 MIN" wraps inside a boxed pill, and the breadcrumb wraps to three lines under the CTA. No figure in a lesson about a pattern. | Hairline kicker (no box), breadcrumb above the h1 truncated to the parent module. Add the warmup's `PatternGlyph`/lane figure for the exercise named. `app/learn/voice/[stage]/[module]/[lesson]/page.tsx`. |
| `/book`, `/atlas` | The cover moved beside the h1 but now sits in a cramped three-column row (h1, 160px cover, button stack). The stats card's right half is still empty at 1280. No atlas part figures. | Two columns: text + buttons left, cover 240px right. Put the pull quote or a part-structure figure in the stats card. `app/book/page.tsx`, `app/atlas/page.tsx`. |
| `/book/[chapter]` 375 | The source-filter figure landed but is 240px wide inside a bordered reader card, with labels about 5px. The reader card still costs about 40px of measure. | Reader full-bleed below sm; figure full width with 10px labels. `components/book/reader.tsx`. |
| `/singers` | Hero is unchanged: h1, two paragraphs and a text card, about 900px before the first range bar. | Chart preview figure (pass-5 image #8). `app/singers/page.tsx`. |
| `/can-you-sing` | Range bars landed but have no axis: the bars float with no C3/C4/C5 ticks, so "easiest first" is not legible. The "How these figures work" block is a 12px wall. | A shared C3-C6 tick row above the grid. Split the note into a 3-item list. `components/can-you-sing/*`. |
| `/can-you-sing/[slug]` (new) | All text with five boxed pills; no keyboard, though its subject is a note span. The right column at 1280 is empty below "Songs with similar vocal demands". | `RangeFigure` for the song span (G3-A4) with voice-type bands under it in the stats card. Hairline labels. `app/can-you-sing/[slug]/page.tsx`. |
| `/changelog` | The 1280 right column is still empty for 13.5k px; the page grew 6k px. | Two-column layout with a room shot or figure per story; older releases collapsed in `<details>`. `app/changelog/page.tsx`. |
| `/compare/*` (new) | See Consistency. At 375 the side-by-side table scrolls horizontally inside a card and the Suede column clips mid-word ("Any modern browser ( / Firefox) on a phone or / install. Also a free Chr"). The second column is off-screen. | Below sm render each row as a two-line block (feature, then Suede / competitor stacked), as /pro's free-vs-pro table does. `components/compare/parts.tsx` (`SideBySideTable`, `AppsTable`). |
| `/guides/*` (new) | 24 of 56 posts contain Markdown numbered lists that `lib/markdown.tsx` does not parse; lines like "1. **Choose four chords…** 2. **Sing nonsense first.**" are joined into one paragraph. | Add `^\d+\. ` handling to `Markdown` (render `<ol>` with mono amber numerals like the step cards). `lib/markdown.tsx:88-125`. |
| `/guides/*` (new) | YouTube thumbnails are full-colour third-party frames (a neon-green/yellow "HOW TO MELODY" title card, a low-res man in a suit) at 90% opacity: the only stock-looking imagery on the site. | Show a paper poster with the video title in Instrument Serif and a play glyph, and load the thumbnail only on hover/click; or `grayscale sepia(.25)` the thumbnail until hover. `components/blog/video.tsx`. |
| `/guides/*` 375 | Four-column "Section / Pitch / Rhythm / Feel" table squeezes to 1-2 words per line. | Stack rows below sm (shared `Markdown` table renderer). `lib/markdown.tsx`. |
| `/guides` hub | 56 identical text cards, 16k px at 375. | Group by the existing category (Practice / Technique / Range / Health / Pitch) with hairline headings and a small glyph per category, collapsed after 6. `app/guides/page.tsx`. |
| `/pro/books/[slug]` (new) | Cover is 96px at 375 and the page goes straight into the pricing card. Nothing shows what is inside (lesson list, sample page). The OG image is the portrait cover with no dimensions, so landscape previews crop through the title. | Cover at 160px with the lesson list or a sample spread beside it. An `opengraph-image.tsx` that sets the cover on a 1200x630 paper card. `app/pro/books/[slug]/page.tsx`. |
| `/extension` | No picture of the extension itself, only the web trace figure. Boxed pills. | Screenshot of the Chrome side panel (render via `scripts/render-room-shots.mjs`, or draw it in an HTML frame). Hairline labels. `app/extension/page.tsx`. |
| `/voice` | Good: real iOS screenshots. They use a different (white, bold sans) UI style, which is acceptable for product shots. | None. |

## Consistency findings for new families

| Family | PageShell | Labels | Figures | Cards | Verdict |
|---|---|---|---|---|---|
| Compare (`app/compare/*`, `components/compare/parts.tsx`) | Yes | Boxed `SectionLabel` (no `hairline`) + `text-xl` serif h2, five times per page | None (0 drawn) | Every section is a `Card`, so the page is a stack of five bordered boxes | Uses the house kit, but the pre-4.2 version of it. Switch to `SectionHeading` and drop the Card wrapper on prose sections; add one figure (see image #3). |
| Guides (`app/guides/*`, `components/blog/*`) | No: own layout; at 1280 the article column starts at x≈290 while the breadcrumb starts at x=88 | No section labels; "INFOGRAPHIC" mono header on figure cards; "THE SHORT ANSWER" amber caps | `InfographicFigure` (good: numbered amber dots, bar lists) but not `FigureFrame`; third-party video thumbnails | Own rounded panel | The most divergent family. Wrap in `PageShell`, render infographics in `FigureFrame` with its chip ("Example"/"At a glance") instead of the word "Infographic", and align the column to the page grid. |
| Easy songs (`app/songs/[slug]`) | Yes | Boxed pills | None | `Card` | Consistent with the boxed-pill era; needs a `PianoRollFigure`. |
| Can-you-sing detail | Yes | Boxed pills | None | `Card` | Needs `RangeFigure`. |
| Library / workbooks (`/pro` library band, `/pro/books/[slug]`) | Yes | Boxed kicker | `BookCover` | Pricing card reused | The covers are the strongest imagery on the site; the detail page under-uses them. |
| Lessons (`app/learn/voice/...`) | Yes | Boxed kicker that wraps | None | `Card` | Needs hairline kicker + exercise glyph. |

Rule to adopt: flip `SectionLabel`'s default to `hairline` (`components/ui.tsx:40-60`) and keep the boxed pill only behind an explicit `boxed` prop for the page's own top kicker. That one change fixes compare, can-you-sing, songs, extension, learn, ear and breath at once.

## Ranked next image additions (8, buildable from the repo)

1. **Real iOS screenshot in the homepage iOS band.** Swap `/room-range.png` for `/voice/ios-famous-ranges.jpg` (already shipped for /voice) in a phone frame, and caption it as the app. One-line change in `components/landing/ios-band.tsx:60`; fixes the two-products-in-one-band mismatch flagged in pass 5.
2. **Range keyboard on every can-you-sing detail page.** `RangeFigure` (from `components/figures`) drawn for the song's span (e.g. G3-A4) with the conventional voice-type bands in 12% fills underneath. The data is already on the page ("sits inside the band for baritone, tenor…"). This turns 25 pages from text into a chart. `app/can-you-sing/[slug]/page.tsx`.
3. **Compare-page "what each app measures" strip.** A `FigureFrame` with the Suede `TraceFigure` (example) beside a mono "measured live: pitch · cents · range · sustain" list, placed under the hero on all 13 compare pages. No competitor imagery (avoids trademark/impersonation risk). `app/compare/[slug]/page.tsx`.
4. **Piano roll on each song detail page.** `PianoRollFigure` fed the transcribed phrase that already renders as note strings ("C4 C4 G4 G4 A4 A4 G4"), at full card width under the h1. Also replaces the text-only first screen on 26 pages. `app/songs/[slug]/page.tsx`.
5. **Singer chart preview in the /singers hero** (carried from pass 5, #8). Keyboard axis plus 3 real rows (Adele, Freddie Mercury, Ariana Grande) from the chart row component, static, 600x140 at 1280 and full width at 375.
6. **Exercise figure in each lesson and guide drill.** Reuse the warmup lane figure and `PatternGlyph` for the named pattern (straw slide, five-note scale, siren) at the top of each lesson's "How to practice it" card, and beside each numbered drill in the best-of and beginner guides (`::figure` lines are already supported by `lib/markdown.tsx`).
7. **Source-filter diagram reused on /learn and glossary "Breath, tone and measurement"**, at full card width with 10px labels. The chapter-1 component exists; /learn still has zero drawings.
8. **Book-detail sample spread + landscape share card.** On `/pro/books/[slug]`, show the cover at 160px next to a drawn "page" (first lesson title, its figure, two lines of text) built from the PDF's lesson list. Add `app/pro/books/[slug]/opengraph-image.tsx` placing the cover on a 1200x630 paper card with the serif title (today the portrait `.webp` is cropped by every landscape preview).

## Ranked aesthetic fixes

1. **Fix numbered lists in guides.** `lib/markdown.tsx`: parse `^\d+\.\s` into `<ol>` with mono amber numerals. 24 posts render run-on paragraphs today. This is the only thing that looks broken.
2. **Flip `SectionLabel` to hairline by default** (`components/ui.tsx`), boxed only for the page's top kicker. That one edit removes about 40 boxed in-body pills across compare, can-you-sing, songs, learn, ear, breath, extension and the /pro library.
3. **Bring the footer zone back under 1,300px on phones and onto the palette.** Collapse REFERENCE/PRACTICE/MORE FROM SUEDE into `<details>` like the genre columns. Restyle `GoogleCloudPartnerBadge` with paper background, Manrope and an ink title while keeping it prominent. Fold Skills/GitHub into the bottom mono row. `components/site-footer.tsx`, `components/GoogleCloudPartnerBadge.tsx`.
4. **Put the guide template on the house grid.** `PageShell` wrapper, left edge aligned with the breadcrumb, `FigureFrame` around `InfographicFigure` (drop the word "INFOGRAPHIC"), and the paper-poster video facade. `app/guides/[slug]/page.tsx`, `components/blog/*`.
5. **Responsive tables everywhere.** Compare (`SideBySideTable`, `AppsTable`), the homepage comparison, and Markdown tables should stack below sm instead of scrolling inside a card.
6. **Homepage portrait on phones** (carried from pass 5): full-opacity crop under the CTAs. `components/landing/hero-split.tsx`.
7. **One gate-figure placement rule** (carried from pass 5): figure at full card width, min-height 120/200px, caption ≤ 3 words and balanced. This affects /range (show `RangeFigure` with the Range tab), /songs, /warmups (lane figure currently a 160px inset), /studio and /recorder (orphaned captions). `components/figures/frame.tsx`.
8. **Make the small figures legible:** learn/voice and glossary stage figures full width at 48-64px; book chapter figure full width with 10px labels; /can-you-sing bars with a C3-C6 tick row.
9. **Book/Atlas heroes:** two columns (copy + buttons | 240px cover); fill the stats card's empty half with the pull quote. Reader full-bleed on phones.
10. **Trim the doubled /pro lede on phones** and set the library heading as a standard `SectionHeading`.

## OG images

- `og/og_.png` (sitewide) is fixed. Instrument Serif headline, gold mono kicker and the teal settling trace on paper: on brand.
- `og/og_pro.png` is fixed. It has a serif "Suede Pro" and the example coach report with E4 flagged. The bottom third is empty and the body is in mono; it could use Manrope for the two-line description and lift the tagline.
- New families have no card of their own: `/compare/*` and `/guides/*` serve the sitewide card (byte-identical, `og/og_compare_…png`, `og/og_guides_…png`). A per-family card is cheap: a guide card with its title in serif plus its category glyph, and a compare card reading "Suede Sing vs Yousician" with the trace.
- `/pro/books/[slug]` uses the raw portrait cover (`og/book-cover-og.webp`, 735x950), which landscape previews crop.

## Pass-5 visual plan status

| Pass-5 item | Status |
|---|---|
| Img 1: warmup lane figure | Landed, undersized (160px inset) |
| Img 2: ghost figures on /progress | Landed |
| Img 3: studio card miniatures | Not done |
| Img 4: program week strips | Landed (single-colour) |
| Img 5: ear-training glyphs | Landed |
| Img 6: source-filter diagram | Landed in chapter 1; not reused on /learn |
| Img 7: can-you-sing bars + song contours | Landed (bars lack an axis) |
| Img 8: singers hero chart preview | Not done |
| Img 9: share cards | Landed for sitewide and /pro; new families reuse the default |
| Img 10: phone figures + atlas part figures | Phone figures landed (tiny); atlas part figures not done |
| Fix 1: hairline labels | Partial: guide-section labels in rooms done; in-body pills remain in ear, breath, learn, book parts and all new families |
| Fix 2: gate-figure placement rule | Not done |
| Fix 3: footer summary font + desktop headings | Landed |
| Fix 4: book/atlas hero | Partial (cover moved, three-column cramp) |
| Fix 5: readout tier | Not done (only /singers/adele has a hero number) |
| Fix 6: reader full-bleed on phones | Not done |
| Fix 7: breath rows at 375 | Not done |
| Fix 8: homepage trace dividers | Not done |
| Fix 9: changelog/atlas width | Not done |
| Fix 10: /pro h2 + covers | Landed (and exceeded: the library band) |
| Per-route: home portrait at 375 | Not done |
| Per-route: iOS band screenshot | Not done |
| Per-route: coach-report widening | Partly (slight dip, still near flat) |
| Per-route: recorder take colours | Landed |
| Per-route: spectrogram harmonics | Not done |
| Per-route: OG headline font | Landed |

Score: 11 landed, 4 partial, 11 not done.

## Screenshot index

The screenshots below were kept in the audit scratch folder and are not committed.

- `shots/<slug>-375.png`, `shots/<slug>-1280.png`: full page. `shots/<slug>-375-first.png`, `shots/<slug>-1280-first.png`: first screen. 144 files.
- Slugs: `home`, `pro`, `range`, `studio`, `warmups`, `songs`, `ear-training`, `breath`, `recorder`, `analyze`, `progress`, `programs`, `tools`, `learn`, `learn_voice`, `book`, `book_what-your-voice-is`, `atlas`, `singers`, `singers_adele`, `can-you-sing`, `glossary`, `changelog`, `compare`, `compare_suede-sing-vs-yousician`, `compare_yousician-alternatives`, `guides`, `guides_songwriting-tips-for-singers`, `guides_singing-exercises-for-beginners`, `guides_best-vocal-warm-ups`, `songs_twinkle-twinkle-little-star`, `pro_books_finding-the-note`, `voice`, `extension`, `can-you-sing_espresso`, `learn_voice_steady-tone_straw-and-lip-trill_self-check-an-easy-straw-pattern`.
- `sheets/<slug>-<width>-sN.png`: full-page contact sheets (1,800px strips side by side; 375 at 0.8x, 1280 at 0.5x).
- `crops/home-1280-pro*.png`: the coach report unanimated, settled and with reduced motion. `crops/dot-375*.png`: the agent-view tab check (intentional, not a bug).
- `og/og_.png`, `og/og_pro.png`, `og/og_compare_suede-sing-vs-yousician.png`, `og/og_guides_songwriting-tips-for-singers.png`, `og/book-cover-og.webp`.
- `metrics.json` (per route and width: height, text share, figure list, h1/h2 fonts). Also `sitemap.txt` and `routes.txt`.
- Scripts: `shoot.js`, `sheets.py`, `check.js`, `foot.js`.

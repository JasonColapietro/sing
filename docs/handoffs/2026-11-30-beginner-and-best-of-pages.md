---
type: handoff
status: partial
created: 2026-11-30
agent: claude
tags:
  - handoff
  - suede
  - seo
  - content
---

# Beginner-keyword and best-of pages across the guitar sites

Follows `2026-11-29-claude-suede-songwriting-easy-songs-content.md`. Keyword source is Jason's "Music Lessons Keyword Map" artifact (https://claude.ai/artifact/GntitWNmRkMUse21SmbKnM). Jason asked for (1) pages for the rest of the "Beginner learning paths" bucket and (2) the "Comparison & best-of" bucket. Updated 2026-11-30 (third pass): everything except the sing comparison pages is shipped.

## Shipped and verified live (200, title, FAQPage JSON-LD, in sitemap)

| Site | PR | Pages |
|---|---|---|
| guitarhub.org | JasonColapietro/suede-guitar-hub #108 | /how-hard-is-it-to-learn-guitar, /how-to-learn-guitar-as-an-adult; /how-to-practice-guitar-effectively extended to own the practice-tips terms |
| fretpulse.suedeai.ai | Suede-AI/fretpulse #120 | /guides/how-to-set-up-a-guitar (setup prices checked against guitarcenter.com/Services/Repairs.gc), /guides/guitar-finger-exercises-for-beginners |
| muse.suedeai.ai | JasonColapietro/suede-muse #130, #131 | /articles/how-to-start-songwriting (HowTo), /songwriting-exercises, /song-title-ideas (200 original titles), /songwriting-classes; best-of: /articles/best-ai-lyric-generators (7 tools, each fact checked on the tool's own site/terms; US Copyright Office 2025 Part 2 report), /articles/best-songwriting-tools (owns "best songwriting", "best song ideas") |
| strumly.suedeai.ai | Suede-AI/strumly #261, #262 | /guides/beginner-guitar-learning-path rewritten as "Guitar Lessons for Beginners: First 10 Lessons" (now owns "guitar lessons"; /path keeps "beginner guitar lessons"), /guides/acoustic-guitar-lessons-for-beginners, /guides/bass-guitar-lessons-for-beginners; best-of: /guides/best-app-to-learn-guitar (Yousician, Fender Play, Simply Guitar, Justin Guitar, Ultimate Guitar, Strumly; no competitor prices; also owns "best way to learn guitar") |
| guitar.solutions (served by Strumly) | Suede-AI/strumly #261 | /best-guitar-practice-amps (manufacturer specs only, no prices), /how-to-set-up-a-pedalboard (HowTo; `lib/guides.ts` now builds HowTo from `### Step N:` headings) |
| sing.suedeai.ai | JasonColapietro/sing #310 | 9 new guides: singing-lessons, how-to-teach-yourself-to-sing (now owns "how to sing"), how-to-increase-your-vocal-range, how-to-throat-sing, how-to-scream-sing, how-to-sing-whistle-notes, vocal-warm-ups-for-choir, vocal-warm-ups-for-actors, vocal-warm-ups-by-voice-type. Merged into existing pages: belting, opera, can-anyone-learn-to-sing. Vibrato, harmony, falsetto and singing low already had guides |
| suede.social | Suede-AI/Suede-AI-App #1895 | /guides/best-guitar-effects-pedals, /guides/best-guitar-reverb-pedals. Picks resolve from the /pedal catalog and Suede 100 records (an unknown key fails the build); "best guitar pedals" stays with /suede-100/best-and-worst |

Handoff copies: 2026-11-30 handoff in suede-guitar-hub #109, sing #309, Suede-AI-App #1893 (all merged).

**suede-muse repo:** archived on 2026-11-29 after PR #129; Jason approved unarchiving on 2026-11-30. It is what muse.suedeai.ai deploys from. Leave it unarchived.

**Copy decision applied:** removed a "Pick another app if… Strumly's coach cannot see your hands" paragraph from the Strumly comparison before merge, per the Suede sales-copy rule (no self-disqualifying reasons to choose another provider). Competitors keep their own "Pick X if" lines.

## Data fixes found, not yet made (Suede Social, owner: Jason or next agent)

The pedals writer found four Suede records that disagree with the makers; the new pages follow the makers:
- CXM 1978 catalog entry: lists hall/plate/room/chamber and "modeled on the Lexicon 224". Chase Bliss lists Room, Hall, Plate and names no source unit.
- NightSky catalog entry: "a single hall-reverb algorithm". Strymon lists Sparse, Dense, Diffuse textures.
- Suede 100 blueSky blurb: "spring, plate, hall". Strymon lists Plate, Room, Spring.
- Suede 100 Cathedral blurb: six modes. EHX lists eight.

## Not started

- sing comparison pages: best vocal warm-ups (extend /warmups, ~690/mo) and how to sing like Michael Jackson (880/mo, +418% YoY). sing is free now (no open writer branch).
- Skipped on purpose: local "near me"/city searches, Google Docs voice typing, Sing 2 movie, Siri, Spanish phrases, named-coach warm-ups, wedding/walk-up/tattoo song picks, "best guitar setup near me".

## Rules every writer follows

Real teaching value, answer paragraph first, FAQ with FAQPage JSON-LD, HowTo where steps are the point. Title 50–60 characters, description 150–160 unless the repo's tests set other limits. No lyrics, tabs, invented stats, quotes or prices without a source; verify product facts on the product's own site. Company is "Suede" (former names only as alternateName and "Suede was formerly known as Suede Labs AI and Suede AI."). Never rename App Store titles. No self-disqualifying copy. No cannibalizing existing pages; cross-link instead (curl-verify 200 first). Signed commits, no AI trailers, PR, verify live after merge, remove the worktree. Suede-AI-App merge gate is `ci-success`, never `--auto`.

## Machine notes

Disk filled during the first pass (446 MB at one point); `npm cache clean --force` and `pnpm store prune` help, and each merged worktree should be removed. Load average hit 275–490 with parallel builds, which times out some vitest suites locally (CI passes). Writers were cut off by network outages (ENOTFOUND) and one session restart; each resumed from its worktree.

## Exact next step

Owner: Claude (next session) or Jason. Write the two sing comparison pages in a fresh worktree off sing origin/main, merge, verify live. Optionally fix the four Suede Social pedal records above in a separate Suede-AI-App PR.

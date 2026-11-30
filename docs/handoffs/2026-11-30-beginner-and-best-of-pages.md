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

# Beginner-keyword and best-of pages across the guitar sites (in progress)

Follows `2026-11-29-claude-suede-songwriting-easy-songs-content.md`. Keyword source is still Jason's "Music Lessons Keyword Map" artifact (https://claude.ai/artifact/GntitWNmRkMUse21SmbKnM). Jason asked for (1) pages for the rest of the "Beginner learning paths" bucket and (2) the "Comparison & best-of" bucket. Updated 2026-11-30 (second pass).

## Shipped and verified live (200, title, FAQPage JSON-LD, in sitemap)

| Site | PR | Pages |
|---|---|---|
| guitarhub.org | JasonColapietro/suede-guitar-hub #108 | /how-hard-is-it-to-learn-guitar, /how-to-learn-guitar-as-an-adult; /how-to-practice-guitar-effectively extended to own the practice-tips terms |
| fretpulse.suedeai.ai | Suede-AI/fretpulse #120 | /guides/how-to-set-up-a-guitar (setup prices checked against guitarcenter.com/Services/Repairs.gc: Signature $59.99–$69.99, Platinum $89.99–$109.99, non-standard instruments $19.99–$29.99), /guides/guitar-finger-exercises-for-beginners |
| muse.suedeai.ai | JasonColapietro/suede-muse #130 | /articles/how-to-start-songwriting (HowTo), /articles/songwriting-exercises, /articles/song-title-ideas (200 original titles), /articles/songwriting-classes. "songwriting exercises" and "songwriting prompts" re-homed to the exercises article; a test pins each term to one owner |

**suede-muse repo:** it had been archived on 2026-11-29 right after PR #129. Jason approved unarchiving on 2026-11-30 and it was unarchived; it is the repo muse.suedeai.ai deploys from (confirmed by the #130 deploy). Leave it unarchived.

## In progress (writers running; nothing committed yet)

| Site | Repo, branch, worktree | Scope |
|---|---|---|
| Strumly + guitar.solutions | Suede-AI/strumly, `content/beginner-lessons-and-gear`, `~/code/strumly.worktrees/beginner-pages` | Strumly guides: beginner guitar lessons, acoustic lessons, bass lessons. guitar.solutions articles: best practice amps and headphone rigs (specs from manufacturers, no unsourced prices), how to set up a pedalboard |
| sing.suedeai.ai | JasonColapietro/sing, `content/beginner-voice-guides`, `~/code/sing.worktrees/beginner-voice` | Singing lessons, teach yourself to sing, can anyone learn to sing, vocal range, throat singing, vibrato, belting, harmony, opera, scream, registers, choir/speaking warm-ups, warm-ups by voice type. Local test timeouts under heavy machine load pass with a 60s timeout |
| suede.social | Suede-AI/Suede-AI-App, `content/best-pedals-guides`, `~/code/Suede-AI-App.worktrees/best-pedals` | Best guitar effects pedals, best reverb pedals, built on the /pedal catalog and Suede 100 data. Merge gate `ci-success`, never `--auto` |
| muse.suedeai.ai | JasonColapietro/suede-muse, `content/best-songwriting-tools`, `~/code/suede-muse.worktrees/best-songwriting-tools` | Best AI lyric generators (honest comparison, every tool fact verified on its own site), best songwriting tools and resources |

Writers were cut off twice by network outages (ENOTFOUND) and once by the session ending; each resumed from its worktree.

## Queued (start after that repo's current branch merges)

- Strumly: best app to learn guitar / best way to learn guitar (2,400 + 1,900/mo), honest position among real competitors.
- sing: best vocal warm-ups (extend /warmups, ~690/mo) and how to sing like Michael Jackson (880/mo, +418% YoY).
- Skipped on purpose: local "near me"/city searches, Google Docs voice typing, Sing 2 movie, Siri, Spanish phrases, named-coach warm-ups, wedding/walk-up/tattoo song picks, "best guitar setup near me".

## Rules every writer follows

Real teaching value, answer paragraph first, FAQ with FAQPage JSON-LD, HowTo where steps are the point. Title 50–60 characters, description 150–160 unless the repo's tests set other limits. No lyrics, tabs, invented stats, quotes or prices without a source. Company is "Suede" (former names only as alternateName and the line "Suede was formerly known as Suede Labs AI and Suede AI."). Never rename App Store titles. No cannibalizing existing pages; cross-link instead (curl-verify 200 first). Signed commits, no AI trailers, PR, verify live after merge, remove the worktree.

## Machine notes

Disk filled during the first pass (446 MB at one point); `npm cache clean --force` and `pnpm store prune` help, and each merged worktree should be removed. Machine load average ran 275–490 during parallel builds, which times out some vitest suites locally (CI passes).

## Exact next step

Owner: Claude (current session). As each in-progress writer reports, review facts and copy, merge, verify live and remove its worktree; then launch the queued Strumly and sing comparison pages; then update this handoff to complete.

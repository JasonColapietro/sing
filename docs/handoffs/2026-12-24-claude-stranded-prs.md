---
type: handoff
status: partial
created: 2026-12-24
agent: claude
tags:
  - handoff
  - suede
  - sing
---

# Three stranded pull requests shipped

The owner asked why the site looked reverted. It had not been: production was
serving the newest `main` (#344), and the last 30 Vercel deployments showed no
rollback. Three pull requests (#281, #323, #328) had never been merged.

## Merged

- #323: `/voice` describes iPhone version 2.2.1 (it still said 2.0), with the
  current App Store artwork and listing URL.
- #328: App Store and Chrome Web Store links under the homepage hero buttons.
- #281: singer pages gained "hear the highest and lowest notes" cards and a
  closing "Train for this sound" card. Of 636 profiles, 379 show both ends,
  128 show one end and 129 show the signature song.

`SINGER_PAGE_REVISED` is now 2026-12-24, so every singer page's sitemap date
moved. The freshness pins were updated to match.

## Not verified

- Whether these add traffic or installs. Compare Search Console for
  `/singers/*` and App Store / Chrome Web Store referrals after a few weeks.
- Song-to-note pairs in `lib/singer-cited-songs.ts` date from November 4, 2026
  and were not rechecked against their source. Tests only confirm each note
  sits inside the catalog span.

## Note

The App Store notes for 2.2.1 say full Voice training is free through
December 31, 2026 and needs Pro from January 1. Recheck `/voice` wording then.

## Also done in the same session: internal links (other repos)

Updated 2026-12-25. All merged and checked on the live pages.

- suedeai.ai (`Suede-AI/Suede-AI-App`, `suede-home/`): #2114, #2120 and #2122.
  #2122 added one sentence each to `/about`, `/books`, `/docs/developers` and
  `/white-label`.
- suedeai.org (`Suede-AI/suedeai-org`): #217, #219 and #222. #222 added one
  sentence each to `/contact`, `/voice/terms` and `/voice/privacy`.

## Open

- `/docs/developers` says "To try these in the browser, open the Suede
  Terminal" after the MCP section. The owner chose this wording. The Terminal
  page lists MCP connection details, but its commands do not run the MCP tools.
- Three suggested links were left out: the Spanish and Portuguese Skydive posts
  (the English post already links them from its language switcher), the build
  log (linked from the blog menu) and `/rewards` (no natural place found).
- In `Suede-AI/suedeai-org`, run `node scripts/sync-lastmod.mjs` after
  committing page edits. CI fails when a sitemap date is older than the file's
  last commit.

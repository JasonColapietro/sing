"use client";

import Link from "next/link";
import { Fragment, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { PRO_SONGS, SONGS, type Song } from "./data";
import type { ProgressState } from "@/lib/progress";
import { useIsPro } from "@/lib/pro";
import {
  Button,
  Card,
  EmptyState,
  LinkButton,
  Pill,
  SectionLabel,
} from "@/components/ui";
import { FreeOnly, ProInlineNudge } from "@/components/pro/gate";
import { ProChip } from "@/components/pro/ui";
import {
  BAND_LABEL,
  BAND_ORDER,
  BAND_UNLOCK_MASTERED,
  bandForSong,
  bandOpen,
  bestScoreForSong,
  computeDifficulty,
  formatMinSec,
  loopsFor,
  phraseSeconds,
  rangeFit,
  sessionSeconds,
  songTranspose,
  startableRecents,
  type RangeFit,
} from "./lib";
import {
  recordSongPlayed,
  relativeTime,
  toggleFavorite,
  useFavorites,
  useMastered,
  useRecentlyPlayed,
} from "./favorites";
import {
  addToSetlist,
  beginSetlist,
  clearSetlist,
  moveInSetlist,
  removeFromSetlist,
  useSetlist,
} from "./setlist";
import {
  activeFilterCount,
  applyBrowse,
  browseOptions,
  BrowseControls,
  DEFAULT_BROWSE,
  type BrowseState,
} from "./browse-controls";
import { pickForTaste, tasteGenreOptions } from "@/lib/song-taste";
import { rangeTestHref } from "@/lib/site";
import { saveTaste, skipTaste, useTaste } from "./taste";
import { PickedForYou, TasteQuiz } from "./taste-quiz";
import { MelodyContour } from "@/components/figures";

/**
 * The songbook browser.
 *
 * The catalog a singer can act on is derived from Pro state on every render:
 * `SONGS` for everyone, plus `PRO_SONGS` only when Pro is active. Nothing here
 * ever renders a start affordance for a song outside that set — the locked Pro
 * cards are links to /pro, not buttons — and `songs-client.tsx` re-checks
 * entitlement before a Pro song actually plays.
 */

function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

/** Below Tailwind's `sm`. */
const PHONE = "(max-width: 639px)";
function subscribePhone(onChange: () => void) {
  if (typeof window.matchMedia !== "function") return () => {};
  const query = window.matchMedia(PHONE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}
const phoneNow = () => typeof window.matchMedia === "function" && window.matchMedia(PHONE).matches;

function difficultyTone(label: "Easy" | "Medium" | "Hard"): "ok" | "violet" | "rec" {
  if (label === "Easy") return "ok";
  if (label === "Medium") return "violet";
  return "rec";
}

function semitones(n: number): string {
  return `${n} semitone${n === 1 ? "" : "s"}`;
}

/**
 * Plain-language range verdict for the key the song opens in — fitted to the
 * saved range — or null when there's no saved range to judge against. Judging
 * the written key instead would mark a song "5 semitones high" that the
 * practice room is about to open five semitones lower.
 */
function rangeBadge(
  fit: RangeFit,
): { tone: "ok" | "violet" | "rec"; text: string } | null {
  switch (fit.verdict) {
    case "fits":
      return { tone: "ok", text: "Fits your range" };
    case "high":
      return { tone: "violet", text: `${semitones(fit.offsetSemis)} high` };
    case "low":
      return { tone: "violet", text: `${semitones(Math.abs(fit.offsetSemis))} low` };
    case "wide":
      return { tone: "rec", text: "Wider than your range" };
    default:
      return null;
  }
}

function HeartButton({
  active,
  title,
  onClick,
}: {
  active: boolean;
  title: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={`Favorite ${title}`}
      onClick={onClick}
      className={cn(
        // 28px to look at, 44px to press.
        "relative shrink-0 rounded-full border p-1.5 transition-colors before:absolute before:-inset-2",
        active
          ? "border-rec/50 text-rec"
          : "border-line text-dim hover:border-line2 hover:text-mut",
      )}
    >
      <svg
        width="14"
        height="14"
        viewBox="0 0 14 14"
        aria-hidden="true"
        fill={active ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinejoin="round"
      >
        <path d="M7 11.9C7 11.9 1.9 8.8 1.9 5.5A2.6 2.6 0 0 1 7 4.2a2.6 2.6 0 0 1 5.1 1.3c0 3.3-5.1 6.4-5.1 6.4Z" />
      </svg>
    </button>
  );
}

/** Square icon button for the setlist reorder/remove controls. */
function MiniButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="min-h-11 min-w-11 shrink-0 rounded border border-line font-mono text-sm text-mut transition-colors hover:border-line2 hover:text-ink disabled:cursor-not-allowed disabled:opacity-30"
    >
      {children}
    </button>
  );
}

/** Check mark for a song the singer has mastered — a solo pass in performance mode. */
function MasteredMark() {
  return (
    <span
      role="img"
      aria-label="Mastered"
      title="Mastered"
      className="inline-flex shrink-0 text-violet-ink"
    >
      <svg
        width="14"
        height="14"
        viewBox="0 0 14 14"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M2.6 7.3 5.5 10.2 11.4 3.9" />
      </svg>
    </span>
  );
}

/** Lock mark for a song whose band hasn't opened yet. */
function LockMark() {
  return (
    <span
      role="img"
      aria-label="Locked"
      title="Locked"
      className="inline-flex shrink-0 text-dim"
    >
      <svg
        width="14"
        height="14"
        viewBox="0 0 14 14"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinejoin="round"
      >
        <rect x="2.75" y="6.1" width="8.5" height="5.4" rx="1.2" />
        <path d="M4.9 6.1V4.7a2.1 2.1 0 0 1 4.2 0v1.4" />
      </svg>
    </span>
  );
}

function SongCard({
  song,
  best,
  fit,
  favorite,
  queued,
  mastered,
  locked,
  visitUnlocked,
  pro,
  onStart,
  onFavorite,
  onQueue,
}: {
  song: Song;
  best: number | undefined;
  fit: RangeFit;
  favorite: boolean;
  queued: boolean;
  /** A solo pass sung in performance mode at or above the mastery score. */
  mastered: boolean;
  /** This song's band hasn't opened yet — it still lists, marked with a lock. */
  locked: boolean;
  /** Opened by a song page or lesson link for this visit, while its band stays locked. */
  visitUnlocked: boolean;
  /** True when this song comes from the Pro book (only ever rendered to Pro members). */
  pro: boolean;
  onStart: () => void;
  onFavorite: () => void;
  onQueue: () => void;
}) {
  const difficulty = computeDifficulty(song);
  const badge = rangeBadge(fit);
  const full = song.form === "full";

  return (
    <Card className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-2">
        {/* Wraps, never truncates, like every title in the songs room. */}
        <h3 className="min-w-0 text-lg [overflow-wrap:anywhere]">{song.title}</h3>
        <div className="flex shrink-0 items-center gap-1.5">
          <MelodyContour notes={song.notes} className="mr-1" />
          {mastered && <MasteredMark />}
          {locked && <LockMark />}
          <HeartButton active={favorite} title={song.title} onClick={onFavorite} />
        </div>
      </div>
      <p className="mt-2 text-sm text-mut">{song.origin}</p>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <Pill tone={difficultyTone(difficulty.label)}>{difficulty.label}</Pill>
        <Pill>{song.genre}</Pill>
        {pro && <ProChip />}
        {visitUnlocked && <Pill tone="violet">Open this visit</Pill>}
        {best !== undefined && <Pill tone="ok">Best {best}%</Pill>}
        {badge && <Pill tone={badge.tone}>{badge.text}</Pill>}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] uppercase tracking-[0.14em] text-dim">
        <span className="tabular">{song.notes.length} notes</span>
        <span aria-hidden="true">·</span>
        <span className="tabular">
          {full
            ? `${formatMinSec(sessionSeconds(song))} longer version`
            : `${formatMinSec(phraseSeconds(song))} phrase`}
        </span>
        {!full && (
          <>
            <span aria-hidden="true">·</span>
            <span className="tabular">×{loopsFor(song)} loops</span>
          </>
        )}
      </div>

      <div className={cn("mt-auto flex flex-wrap items-center gap-2", locked && !queued ? "pt-1" : "pt-4")}>
        {/* A page or lesson link opens only its song for this visit; the
            other songs still follow the mastery ladder. A locked card draws
            no buttons it would refuse: its band's heading says what opens it.
            One already in the setlist keeps the way out of it. */}
        {!locked && (
          <Button size="sm" onClick={onStart}>
            Sing
          </Button>
        )}
        {(!locked || queued) && (
          <Button variant="outline" size="sm" aria-pressed={queued} onClick={onQueue}>
            {queued ? "Queued" : "Add to setlist"}
          </Button>
        )}
        <Link
          href={`/songs/${song.slug}`}
          // Alone on a locked card, it starts the row rather than hanging at its far end.
          className={cn(
            "inline-flex min-h-11 items-center font-mono text-[11px] uppercase tracking-[0.14em] text-violet-ink underline decoration-violet/50 underline-offset-4 hover:decoration-violet",
            (!locked || queued) && "ml-auto",
          )}
        >
          About
        </Link>
      </div>
    </Card>
  );
}

export function Library({
  progress,
  onSelect,
  onStartSetlist,
  browse,
  onBrowseChange: setBrowse,
  visitUnlockedSongId,
}: {
  progress: ProgressState;
  /** `autoStart`: a card's Sing opens the player straight into the count-in. */
  onSelect: (song: Song, opts?: { autoStart?: boolean }) => void;
  /** A song explicitly linked into this visit; entitlement still limits the catalog. */
  visitUnlockedSongId?: string | null;
  /**
   * The filters, search and sort, owned by the caller: the library unmounts
   * while a song plays, and the singer comes back to what they had set.
   */
  browse: BrowseState;
  onBrowseChange: (browse: BrowseState) => void;
  /**
   * Karaoke-night entry point. Given the queued songs in order, the caller is
   * expected to play them back to back. Optional: without it the setlist still
   * starts its first song through `onSelect`, and the persisted cursor lets the
   * caller step through with `advanceSetlist()`.
   */
  onStartSetlist?: (songs: Song[]) => void;
}) {
  const hasRange =
    progress.range.lowMidi !== undefined && progress.range.highMidi !== undefined;
  const isPro = useIsPro();
  const favorites = useFavorites();
  const mastered = useMastered();
  const recents = useRecentlyPlayed();
  const setlist = useSetlist();
  const taste = useTaste();
  // Re-opening the quiz is local UI state: saved answers stay in force (and
  // the picks stay correct) until the singer actually submits new ones.
  const [editingTaste, setEditingTaste] = useState(false);

  // Entitlement determines which songs exist in this browser's songbook.
  const accessible = useMemo(
    () => (isPro ? [...SONGS, ...PRO_SONGS] : SONGS),
    [isPro],
  );

  // The player already lets the linked song start for this visit. Keep every
  // library entry point consistent with that rule without opening its band or
  // adding a song outside the entitled book.
  const startableIds = useMemo(
    () => new Set(
      accessible
        .filter((song) => song.id === visitUnlockedSongId || bandOpen(bandForSong(song), mastered, accessible))
        .map((song) => song.id),
    ),
    [accessible, mastered, visitUnlockedSongId],
  );

  const options = useMemo(() => browseOptions(accessible), [accessible]);
  const tasteGenres = useMemo(() => tasteGenreOptions(accessible), [accessible]);
  // Ranked over the same entitlement-aware list and mastery set as the grid,
  // so a pick can never be a song the grid would show locked.
  const picks = useMemo(
    () =>
      taste?.kind === "answered"
        ? pickForTaste(taste, { songs: accessible, pro: isPro, masteredIds: mastered, range: progress.range })
        : [],
    [taste, accessible, isPro, mastered, progress.range],
  );
  const visible = useMemo(
    () =>
      applyBrowse(accessible, browse, {
        range: progress.range,
        favorites,
        sessions: progress.sessions,
        recents,
      }),
    [accessible, browse, progress.range, progress.sessions, favorites, recents],
  );

  const active = activeFilterCount(browse);
  const filtering = active > 0;
  const phone = useSyncExternalStore(subscribePhone, phoneNow, () => false);
  // A phone singer with no history came to pick a first song, so the open band
  // goes above the search field. While they filter it goes back under it with
  // the other results.
  const newOnPhone = phone && recents.length === 0;
  const songsFirst = newOnPhone && !filtering;
  // That move changes the height above the card being used. Typing brings the
  // field to the top of the screen with its results under it; a chip tap keeps
  // the card where it was, so the next chip is not somewhere else.
  const browseRef = useRef<HTMLDivElement | null>(null);
  const browseTop = useRef<number | null>(null);
  const changeBrowse = (next: BrowseState) => {
    browseTop.current = browseRef.current?.getBoundingClientRect().top ?? null;
    setBrowse(next);
  };
  const wasFiltering = useRef(filtering);
  useLayoutEffect(() => {
    if (wasFiltering.current === filtering) return;
    wasFiltering.current = filtering;
    const card = browseRef.current;
    const top = browseTop.current;
    browseTop.current = null;
    if (!newOnPhone || !card) return;
    const focused = document.activeElement;
    if (focused instanceof HTMLInputElement && card.contains(focused)) {
      card.scrollIntoView({ block: "start", behavior: "instant" });
    } else if (top !== null) {
      window.scrollBy({ top: card.getBoundingClientRect().top - top, behavior: "instant" });
    }
  }, [filtering, newOnPhone]);
  const favoriteCount = useMemo(
    () => accessible.filter((s) => favorites.includes(s.id)).length,
    [accessible, favorites],
  );

  // Bands are the spine of the grid: every song sits in exactly one, and a band
  // that hasn't opened still shows its songs — locked, under the one line that
  // says what opens it — so the singer can see where the book goes next.
  const bandSections = useMemo(
    () =>
      BAND_ORDER.map((band, i) => {
        const below = i > 0 ? BAND_ORDER[i - 1] : undefined;
        const done = below
          ? accessible.filter((s) => bandForSong(s) === below && mastered.has(s.id)).length
          : 0;
        return {
          band,
          songs: visible.filter((s) => bandForSong(s) === band),
          open: bandOpen(band, mastered, accessible),
          unlock: below
            ? `${done} of ${BAND_UNLOCK_MASTERED} songs in “${BAND_LABEL[below]}” mastered. Master ${Math.max(BAND_UNLOCK_MASTERED - done, 0)} more to open this band.`
            : "",
        };
      }).filter((section) => section.songs.length > 0),
    [accessible, visible, mastered],
  );

  function start(song: Song, autoStart = false) {
    if (!startableIds.has(song.id)) return;
    // Recorded here too (idempotent per id), so the recently-sung row never looks dead.
    recordSongPlayed(song.id);
    if (autoStart) onSelect(song, { autoStart: true });
    else onSelect(song);
  }

  function surprise() {
    // Respect the filters the singer just set — the dice should pick from what
    // they're looking at — and fall back to the whole accessible book.
    const openSongs = accessible.filter((s) => startableIds.has(s.id));
    const filtered = visible.filter((s) => startableIds.has(s.id));
    const pool = filtered.length > 0 ? filtered : openSongs;
    const song = pool[Math.floor(Math.random() * pool.length)];
    if (song) start(song);
  }

  // Queued ids resolved against the accessible catalog: a Pro song left in the
  // queue by a lapsed subscriber simply stops appearing rather than becoming a
  // start button they can press.
  const queuedSongs = useMemo(
    () =>
      setlist.ids
        .map((id) => accessible.find((s) => s.id === id))
        .filter((s): s is Song => s !== undefined && startableIds.has(s.id)),
    [setlist.ids, accessible, startableIds],
  );
  const nowSingingId = setlist.cursor >= 0 ? setlist.ids[setlist.cursor] : null;

  function startSetlist() {
    if (onStartSetlist) {
      onStartSetlist(queuedSongs);
      return;
    }
    const firstId = beginSetlist();
    const song = firstId ? accessible.find((s) => s.id === firstId) : undefined;
    if (song) start(song);
  }

  // The same visit access as the cards, dice and setlist, newest six first.
  const recentSongs = useMemo(
    () => startableRecents(recents, accessible, mastered, 6, visitUnlockedSongId),
    [recents, accessible, mastered, visitUnlockedSongId],
  );

  const quiz =
    taste === null || editingTaste ? (
      <TasteQuiz
        genres={tasteGenres}
        initial={taste?.kind === "answered" ? taste : undefined}
        skipLabel={taste === null ? "Skip for now" : "Cancel"}
        onSave={(answers) => {
          saveTaste(answers);
          setEditingTaste(false);
        }}
        onSkip={() => {
          // Only a first-visit skip is recorded; cancelling an edit keeps what was saved.
          if (taste === null) skipTaste();
          setEditingTaste(false);
        }}
      />
    ) : null;
  // Under the first band, like the quiz: a visitor without a range came to pick
  // a song, and the card stood between them and the first one.
  const rangeCard = hasRange ? null : (
    <Card className="border-violet/30">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <SectionLabel>No range saved</SectionLabel>
          <p className="mt-2 max-w-md text-sm text-mut">
            Take the range test and each song opens fitted to your
            measured range, ready to shift a semitone either way, and
            every card will say whether it fits.
          </p>
        </div>
        <LinkButton href={rangeTestHref()} variant="outline" size="sm">
          Take the range test
        </LinkButton>
      </div>
    </Card>
  );
  // A first visit opens on a row of songs; the quiz waits under it. Changing saved answers keeps it at the top.
  const quizFirst = quiz !== null && (editingTaste || taste !== null);

  const bandSection = ({ band, songs: bandSongs, open, unlock }: (typeof bandSections)[number]) => (
    <section aria-label={`${BAND_LABEL[band]} band`}>
      <div className="flex flex-wrap items-center gap-2">
        <SectionLabel>{BAND_LABEL[band]}</SectionLabel>
        <span className="tabular font-mono text-[11px] uppercase tracking-[0.14em] text-dim">
          {bandSongs.length} song{bandSongs.length === 1 ? "" : "s"}
        </span>
        {!open && <Pill>Locked</Pill>}
      </div>
      {!open && <p className="mt-1.5 text-sm text-mut">{unlock}</p>}
      <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {bandSongs.map((song) => (
          <SongCard
            key={song.id}
            song={song}
            best={bestScoreForSong(progress.sessions, song.title)}
            fit={rangeFit(song, progress.range, songTranspose(song, progress.range, null))}
            favorite={favorites.includes(song.id)}
            queued={setlist.ids.includes(song.id)}
            mastered={mastered.has(song.id)}
            locked={!startableIds.has(song.id)}
            visitUnlocked={!open && song.id === visitUnlockedSongId}
            pro={isPro && !SONGS.some((s) => s.id === song.id)}
            onStart={() => start(song, true)}
            onFavorite={() => toggleFavorite(song.id)}
            onQueue={() =>
              setlist.ids.includes(song.id)
                ? removeFromSetlist(song.id)
                : addToSetlist(song.id)
            }
          />
        ))}
      </div>
    </section>
  );

  return (
    <div className="space-y-8">
      {quizFirst ? (
        quiz
      ) : taste === null ? null : taste.kind === "answered" ? (
        // Hidden while filtering, like the recents row: the singer is
        // searching for something specific and did not ask for suggestions.
        active === 0 && picks.length > 0 && (
          <PickedForYou
            answers={taste}
            picks={picks}
            onStart={(pick) => start(pick.song, true)}
            onChange={() => setEditingTaste(true)}
          />
        )
      ) : (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-mut">
          <span>Want a few songs picked for you?</span>
          <Button variant="outline" size="sm" onClick={() => setEditingTaste(true)}>
            Answer three questions
          </Button>
        </div>
      )}

      {/* Hidden while filtering: a "recently sung" shortcut row alongside a
          narrowed grid reads as a search result the singer didn't ask for. */}
      {recentSongs.length > 0 && active === 0 && (
        <section>
          <SectionLabel>Recently sung</SectionLabel>
          <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1">
            {recentSongs.map(({ song, at }) => (
              <button
                key={song.id}
                type="button"
                onClick={() => start(song, true)}
                className="w-44 shrink-0 rounded-xl border border-line bg-panel px-4 py-3 text-left transition-colors hover:border-violet/40"
              >
                {/* Wraps, not truncates: a 176px card holds about 20 characters,
                    and "(Opening Lines, Verses 1 & 2)" is what tells the
                    arrangement apart. The row's cards stretch to the tallest. */}
                <div className="text-sm [overflow-wrap:anywhere]">{song.title}</div>
                <div className="mt-1 font-mono text-[11px] uppercase tracking-[0.14em] text-dim">
                  {relativeTime(at)}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {queuedSongs.length > 0 && (
        <Card className="border-violet/30">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <SectionLabel>Setlist</SectionLabel>
              <span className="tabular font-mono text-[11px] uppercase tracking-[0.14em] text-dim">
                {queuedSongs.length} song{queuedSongs.length === 1 ? "" : "s"}
              </span>
            </span>
            <div className="flex items-center gap-2">
              <Button size="sm" onClick={startSetlist}>
                Start setlist
              </Button>
              <Button variant="ghost" size="sm" onClick={clearSetlist}>
                Clear
              </Button>
            </div>
          </div>
          <ol className="mt-4 space-y-1.5">
            {queuedSongs.map((song, i) => (
              <li
                key={song.id}
                className="flex items-center gap-2 rounded-lg border border-line bg-panel2/60 px-3 py-2 max-sm:flex-wrap"
              >
                <span className="tabular w-4 font-mono text-[11px] text-dim">
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1 text-sm [overflow-wrap:anywhere] max-sm:basis-3/5">{song.title}</span>
                {song.id === nowSingingId && <Pill tone="violet">Now</Pill>}
                <MiniButton
                  label={`Move ${song.title} up`}
                  disabled={i === 0}
                  onClick={() => moveInSetlist(song.id, -1)}
                >
                  ↑
                </MiniButton>
                <MiniButton
                  label={`Move ${song.title} down`}
                  disabled={i === queuedSongs.length - 1}
                  onClick={() => moveInSetlist(song.id, 1)}
                >
                  ↓
                </MiniButton>
                <MiniButton
                  label={`Remove ${song.title} from the setlist`}
                  onClick={() => removeFromSetlist(song.id)}
                >
                  ✕
                </MiniButton>
              </li>
            ))}
          </ol>
        </Card>
      )}

      {songsFirst && bandSections[0] && bandSection(bandSections[0])}

      <div ref={browseRef}>
        <BrowseControls
          state={browse}
          onChange={changeBrowse}
          options={options}
          hasRange={hasRange}
          onSurprise={surprise}
          resultCount={visible.length}
          totalCount={accessible.length}
          favoriteCount={favoriteCount}
          compact={phone}
        />
      </div>

      <section>
        <span className="flex items-center gap-2">
          <SectionLabel>Songs</SectionLabel>
          {isPro && <ProChip />}
        </span>

        {visible.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              title="No songs match those filters"
              hint={
                browse.favoritesOnly && favoriteCount === 0
                  ? "Star a song with the heart on its card and it will show up here."
                  : "Try widening the search, or clear the filters to see the whole book."
              }
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setBrowse({ ...DEFAULT_BROWSE, sort: browse.sort })}
                >
                  Clear filters
                </Button>
              }
            />
          </div>
        ) : (
          <div className="mt-4 space-y-8">
            {bandSections.map((section, i) => (
              <Fragment key={section.band}>
              {!(songsFirst && i === 0) && bandSection(section)}
              {i === 0 && rangeCard}
              {i === 0 && !quizFirst && quiz}
              </Fragment>
            ))}
          </div>
        )}

        {/* Every melody is free; what Pro adds here is the per-note report the runs feed. */}
        <FreeOnly>
          <ProInlineNudge>
            Pro adds every song you sing to your per-note accuracy report
          </ProInlineNudge>
        </FreeOnly>
      </section>
    </div>
  );
}

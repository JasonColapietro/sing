/**
 * Which song page search should keep when one melody has two.
 *
 * A longer arrangement (`arrangementOf`) is another way to practise a melody
 * the songbook already holds: same song, origin, key and public-domain note,
 * with more lines. The songbook counts it as the same melody, and the guides
 * and lessons link the melody's own page. Two self-canonical pages for one
 * melody split its ranking between them, so the arrangement names the melody's
 * page as canonical. Only between pages in the same tier: a free page never
 * points at a noindexed Pro page. Both pages stay live and linked to each
 * other, with the practice room behind each unchanged.
 */
import { PRO_SONGS, SONGS } from "@/components/songs/data";
import type { Song } from "@/components/songs/types";

export function canonicalSongSlug(song: Pick<Song, "id" | "slug" | "arrangementOf">): string {
  if (!song.arrangementOf) return song.slug;
  const tier = SONGS.some((s) => s.id === song.id) ? SONGS : PRO_SONGS;
  return tier.find((s) => s.id === song.arrangementOf)?.slug ?? song.slug;
}

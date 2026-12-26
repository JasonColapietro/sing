import { midiToLabel } from "@/lib/audio/notes";
import { CITED_ENDPOINT_SONGS } from "@/lib/singer-cited-songs";
import type { Singer } from "@/lib/singers-data";

/**
 * The songs to press play on for a singer's top and bottom notes.
 *
 * - Catalog songs (`highSource` / `lowSource`) are where the catalog cites
 *   each reported endpoint, so they carry the endpoint note, always as
 *   "reported": no recording was checked for it.
 * - Where the catalog has none, lib/singer-cited-songs.ts supplies the songs
 *   most often cited for the singer's top and bottom notes, with the note the
 *   song itself reaches. Those are labeled "most cited" because the note can
 *   differ from the catalog span.
 *
 * Neither verifies an endpoint; copy built from these keeps the page's
 * "reported" framing.
 */

type EndpointFields = Pick<Singer, "slug" | "name" | "lowMidi" | "highMidi" | "lowSource" | "highSource" | "signatureSong">;

export interface EndpointSong {
  end: "high" | "low";
  /** Note label as the page prints it, e.g. "D6". */
  note: string;
  song: string;
  /** "catalog": the catalog's cited recording for its endpoint; "cited": the most cited song for that end. */
  origin: "catalog" | "cited";
  /** A YouTube search for the artist and song: no embed, no API, no tracking. */
  listenUrl: string;
}

function clean(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export function listenUrl(name: string, song: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${name} ${song}`)}`;
}

function pick(s: EndpointFields, end: "high" | "low"): EndpointSong | null {
  const catalogSong = clean(end === "high" ? s.highSource : s.lowSource);
  if (catalogSong) {
    return {
      end,
      note: midiToLabel(end === "high" ? s.highMidi : s.lowMidi),
      song: catalogSong,
      origin: "catalog",
      listenUrl: listenUrl(s.name, catalogSong),
    };
  }
  const cited = CITED_ENDPOINT_SONGS[s.slug]?.[end];
  if (!cited) return null;
  return { end, note: cited.note, song: cited.song, origin: "cited", listenUrl: listenUrl(s.name, cited.song) };
}

/** Highest first: the top note is what most searchers came to hear. */
export function endpointSongs(s: EndpointFields): EndpointSong[] {
  return [pick(s, "high"), pick(s, "low")].filter((x): x is EndpointSong => x !== null);
}

/** "The reported top note, F6," for a catalog endpoint: a figure, not a fact. */
function reportedEnd(item: EndpointSong): string {
  return `reported ${item.end === "high" ? "top" : "bottom"} note, ${item.note},`;
}

/**
 * Card heading: names only the ends the page has a song for. One catalog
 * endpoint is enough for the reported form, since no recording was checked
 * for it.
 */
export function endpointSongsHeading(s: EndpointFields): string {
  const songs = endpointSongs(s);
  const both = songs.length === 2;
  const which = both ? "highest and lowest notes" : `${songs[0].end === "high" ? "highest" : "lowest"} note`;
  if (songs.some((x) => x.origin === "catalog")) {
    const oneSong = !both || songs[0].song === songs[1].song;
    return `The ${oneSong ? "song" : "songs"} tied to ${s.name}’s reported ${which}`;
  }
  return `Hear ${s.name}’s ${which}`;
}

/** Card label for one song. */
export function endpointSongLabel(item: EndpointSong): string {
  if (item.origin === "cited") return item.end === "high" ? "High note" : "Low note";
  return item.end === "high" ? "Reported highest note" : "Reported lowest note";
}

/** The lead line above the songs: why the reader should press play. */
export function endpointSongsLead(s: EndpointFields): string | null {
  const songs = endpointSongs(s);
  if (songs.length === 0) return null;
  const high = songs.find((x) => x.end === "high");
  const low = songs.find((x) => x.end === "low");
  const catalog = songs.filter((x) => x.origin === "catalog");

  if (catalog.length === 2 && high && low) {
    return high.song === low.song
      ? `Both ends of ${s.name}’s reported range, ${low.note} and ${high.note}, are tied to one song: “${high.song}.” Play it and judge for yourself.`
      : `The ${reportedEnd(high)} is tied to “${high.song},” and the ${reportedEnd(low)} to “${low.song}.” Play them and judge for yourself.`;
  }
  if (catalog.length === 1) {
    const [reported] = catalog;
    const lead = `The ${reportedEnd(reported)} is tied to “${reported.song}.” Play it and judge for yourself.`;
    // The cited song's note is what that song reaches, which can stop short
    // of the reported span, so it is never called the reported end.
    const cited = songs.find((x) => x.origin === "cited");
    return cited
      ? `${lead} For the ${cited.end === "high" ? "top" : "bottom"} of ${s.name}’s range, listen for the ${cited.note} in “${cited.song}.”`
      : lead;
  }
  if (high && low) {
    return high.song === low.song
      ? `Both ends of ${s.name}’s range come from one song: “${high.song}.” Play it and listen for the ${low.note} at the bottom and the ${high.note} at the top.`
      : `These songs show the top and bottom of ${s.name}’s range: the ${high.note} in “${high.song}” and the ${low.note} in “${low.song}.” Press play and listen for them.`;
  }
  const only = (high ?? low)!;
  return `The song below shows the ${only.end === "high" ? "top" : "bottom"} of ${s.name}’s range: the ${only.note} in “${only.song}.” Play it and listen for it.`;
}

/** FAQ clause naming the song for one end, or "" when there is none. */
export function endpointSongFaqClause(s: EndpointFields, end: "high" | "low"): string {
  const item = endpointSongs(s).find((x) => x.end === end);
  if (!item) return "";
  if (item.origin === "catalog") return ` The catalog ties it to “${item.song}.” Play it and judge for yourself.`;
  return ` For the ${end === "high" ? "top" : "bottom"} of ${s.name}’s range, listen to “${item.song},” at ${item.note}.`;
}

/**
 * The search-snippet hook: "Hear the D6 in “Grace”". The top note wins
 * when both are known, and a catalog note is called reported, as it is on the
 * page. Null when no song is tied to either end.
 */
export function endpointSongHook(s: EndpointFields): string | null {
  const [first] = endpointSongs(s);
  if (!first) {
    const sig = clean(s.signatureSong);
    return sig ? `Hear “${sig}”` : null;
  }
  const reported = first.origin === "catalog" ? "reported " : "";
  return first.end === "high"
    ? `Hear the ${reported}${first.note} in “${first.song}”`
    : `Hear the ${reported}low ${first.note} in “${first.song}”`;
}

/**
 * For a page with no song tied to either end: the singer's signature song, so
 * every page still has something to press play on. It names no note.
 */
export function signatureListen(s: EndpointFields): { song: string; listenUrl: string } | null {
  if (endpointSongs(s).length > 0) return null;
  const song = clean(s.signatureSong);
  return song ? { song, listenUrl: listenUrl(s.name, song) } : null;
}

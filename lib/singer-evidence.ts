import "server-only";

import rawEvidence from "@/data/singer-evidence.json";
import rawReviewConfirmation from "@/data/singer-review-confirmation.json";
import { endpointSongs } from "@/lib/singer-endpoint-songs";
import { SINGERS, type Singer } from "@/lib/singers-data";

/** Server-only provenance for individually reviewed singer profiles. */
export type SingerReviewStatus = "pending" | "reviewed" | "disputed";
export type EvidenceConfidence = "limited" | "moderate" | "high";
export type EvidenceSourceKind =
  | "artist-biography"
  | "artist-study"
  | "coach-interview"
  | "expert-analysis"
  | "expert-profile"
  | "first-person-statement"
  | "licensed-score"
  | "press-description"
  | "producer-interview"
  | "song-analysis";

export interface SingerEvidenceSource {
  title: string;
  publisher: string;
  url: string;
  accessedAt: string;
  supportedClaim: string;
  scope: string;
  confidence: EvidenceConfidence;
  kind: EvidenceSourceKind;
  song?: string;
  performance?: string;
  octaveConvention?: string;
}

export interface SingerEvidence {
  status: SingerReviewStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  voiceTypeCopy?: string;
  sources: SingerEvidenceSource[];
  reviewConfirmation?: SingerReviewConfirmation;
}

export interface SingerReviewConfirmation {
  confirmedBy: string;
  confirmedAt: string;
  basis: "owner-confirmed-prior-review";
}

export interface SingerEvidenceGroup {
  label: string;
  song?: string;
  performance?: string;
  sources: SingerEvidenceSource[];
}

const PENDING_EVIDENCE: SingerEvidence = { status: "pending", sources: [] };
const REVIEW_STATUSES = new Set<SingerReviewStatus>([
  "pending",
  "reviewed",
  "disputed",
]);
const CONFIDENCES = new Set<EvidenceConfidence>(["limited", "moderate", "high"]);
const SOURCE_KINDS = new Set<EvidenceSourceKind>([
  "artist-biography",
  "artist-study",
  "coach-interview",
  "expert-analysis",
  "expert-profile",
  "first-person-statement",
  "licensed-score",
  "press-description",
  "producer-interview",
  "song-analysis",
]);
const KNOWN_SLUGS = new Set(SINGERS.map((singer) => singer.slug));

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredText(value: unknown, path: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`${path} must be a non-empty string`);
  }
  return value.trim();
}

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

function requiredDate(value: unknown, path: string): string {
  const date = requiredText(value, path);
  if (!validDate(date)) throw new Error(`${path} is an invalid date`);
  return date;
}

function httpUrl(value: unknown, path: string): string {
  const url = requiredText(value, path);
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error();
    }
  } catch {
    throw new Error(`${path} must use an HTTP(S) URL`);
  }
  return url;
}

function optionalText(value: unknown, path: string): string | undefined {
  if (value === undefined) return undefined;
  return requiredText(value, path);
}

function claimsLicensedScoreProof(text: string): boolean {
  const proofVerb = "prove|establish|demonstrate|confirm|verify|show";
  const withoutExplicitLimitations = text.replace(
    new RegExp(`\\b(?:does|do|did)?\\s*not\\s+(?:${proofVerb})(?:s|d|es)?\\b`, "gi"),
    "",
  );
  return new RegExp(
    `\\b(?:${proofVerb})(?:s|d|es)?\\b[^.]*\\b(?:full[- ]career|career[- ]wide|physiological|tessitura|voice type|classical type|type)\\b`,
    "i",
  ).test(withoutExplicitLimitations);
}

function validateSource(value: unknown, path: string): SingerEvidenceSource {
  if (!isRecord(value)) throw new Error(`${path} must be an object`);

  const kind = requiredText(value.kind, `${path}.kind`);
  if (!SOURCE_KINDS.has(kind as EvidenceSourceKind)) {
    throw new Error(`${path}.kind is not a supported source kind`);
  }
  if (typeof value.scope !== "string" || !value.scope.trim()) {
    throw new Error(`${path} is missing scope`);
  }
  const source: SingerEvidenceSource = {
    title: requiredText(value.title, `${path}.title`),
    publisher: requiredText(value.publisher, `${path}.publisher`),
    url: httpUrl(value.url, `${path}.url`),
    accessedAt: requiredDate(value.accessedAt, `${path}.accessedAt`),
    supportedClaim: requiredText(value.supportedClaim, `${path}.supportedClaim`),
    scope: value.scope.trim(),
    confidence: requiredText(value.confidence, `${path}.confidence`) as EvidenceConfidence,
    kind: kind as EvidenceSourceKind,
    song: optionalText(value.song, `${path}.song`),
    performance: optionalText(value.performance, `${path}.performance`),
    octaveConvention: optionalText(value.octaveConvention, `${path}.octaveConvention`),
  };

  if (!CONFIDENCES.has(source.confidence)) {
    throw new Error(`${path}.confidence is not a supported confidence level`);
  }
  if (source.kind === "licensed-score") {
    if (!source.song) throw new Error(`${path} licensed scores require a song`);
    if (!/(song|arrangement|written)/i.test(source.scope)) {
      throw new Error(`${path} licensed score scope must be limited to the song arrangement`);
    }
    if (claimsLicensedScoreProof(source.supportedClaim) || claimsLicensedScoreProof(source.scope)) {
      throw new Error(
        `${path} licensed score cannot prove a full-career range, physiology, tessitura, or voice type`,
      );
    }
  }
  return source;
}

/**
 * Runtime validation makes the JSON data a strict boundary rather than an
 * unchecked editorial blob. Exported for focused tests and future data edits.
 */
export function validateSingerEvidence(value: unknown): Record<string, SingerEvidence> {
  if (!isRecord(value)) throw new Error("singer evidence must be keyed by singer slug");

  const validated: Record<string, SingerEvidence> = {};
  for (const [slug, rawRecord] of Object.entries(value)) {
    if (!KNOWN_SLUGS.has(slug)) throw new Error(`unknown singer slug "${slug}"`);
    if (!isRecord(rawRecord)) throw new Error(`evidence for ${slug} must be an object`);

    const status = requiredText(rawRecord.status, `${slug}.status`);
    if (!REVIEW_STATUSES.has(status as SingerReviewStatus)) {
      throw new Error(`${slug}.status is not a supported review status`);
    }
    if (!Array.isArray(rawRecord.sources)) throw new Error(`${slug}.sources must be an array`);
    const sources = rawRecord.sources.map((source, index) =>
      validateSource(source, `${slug}.sources[${index}]`),
    );
    const evidence: SingerEvidence = {
      status: status as SingerReviewStatus,
      reviewedBy: optionalText(rawRecord.reviewedBy, `${slug}.reviewedBy`),
      reviewedAt: rawRecord.reviewedAt === undefined
        ? undefined
        : requiredDate(rawRecord.reviewedAt, `${slug}.reviewedAt`),
      voiceTypeCopy: optionalText(rawRecord.voiceTypeCopy, `${slug}.voiceTypeCopy`),
      sources,
    };

    if (evidence.status !== "pending") {
      if (!evidence.reviewedBy || !evidence.reviewedAt) {
        throw new Error(`${slug} ${evidence.status} evidence requires a reviewer and review date`);
      }
      if (!evidence.voiceTypeCopy) {
        throw new Error(`${slug} ${evidence.status} evidence requires honest voice-type copy`);
      }
      if (!sources.length) throw new Error(`${slug} ${evidence.status} evidence requires sources`);
    }
    validated[slug] = evidence;
  }
  return validated;
}

const SINGER_EVIDENCE = validateSingerEvidence(rawEvidence);

/**
 * A fixed cohort prevents future additions inheriting a past confirmation.
 * To reopen a confirmed profile's review, remove its slug from this manifest;
 * a stale pending field alone must not override the recorded owner confirmation.
 */
export function validateSingerReviewConfirmation(value: unknown): SingerReviewConfirmation & { slugs: string[] } {
  if (!isRecord(value) || value.basis !== "owner-confirmed-prior-review") {
    throw new Error("singer review confirmation requires owner-confirmed-prior-review basis");
  }
  if (!Array.isArray(value.slugs) || value.slugs.length === 0) {
    throw new Error("singer review confirmation requires explicit singer slugs");
  }
  const slugs = value.slugs.map((slug) => requiredText(slug, "confirmation.slug"));
  if (new Set(slugs).size !== slugs.length || slugs.some((slug) => !KNOWN_SLUGS.has(slug))) {
    throw new Error("singer review confirmation contains duplicate or unknown slugs");
  }
  return {
    confirmedBy: requiredText(value.confirmedBy, "confirmation.confirmedBy"),
    confirmedAt: requiredDate(value.confirmedAt, "confirmation.confirmedAt"),
    basis: value.basis,
    slugs,
  };
}

const { slugs: confirmedSlugs, ...REVIEW_CONFIRMATION } =
  validateSingerReviewConfirmation(rawReviewConfirmation);
const CONFIRMED_SLUGS = new Set(confirmedSlugs);

/** Original cited-source reviews remain distinct from a confirmed prior catalog review. */
export function hasDocumentedSourceReview(slug: string): boolean {
  return (SINGER_EVIDENCE[slug]?.status ?? "pending") !== "pending";
}

/** Reconcile the owner's confirmed prior review without inventing dates or sources. */
export function getSingerEvidence(slug: string): SingerEvidence {
  const evidence = SINGER_EVIDENCE[slug] ?? PENDING_EVIDENCE;
  if (evidence.status !== "pending" || !CONFIRMED_SLUGS.has(slug)) return evidence;
  return { ...evidence, status: "reviewed", reviewConfirmation: REVIEW_CONFIRMATION };
}

export function getSingerReviewStatus(slug: string): SingerReviewStatus {
  return getSingerEvidence(slug).status;
}

/** Shared by the visible answer and share image; review is not endpoint verification. */
export function singerReviewLabel(slug: string): string {
  if (getSingerEvidence(slug).reviewConfirmation) return "Review confirmed";
  const status = getSingerReviewStatus(slug);
  if (status === "disputed") return "Evidence disputed";
  return status === "reviewed" ? "Sources reviewed" : "Individual review pending";
}

/** `disputed` still means a human reviewed the record and its sources. */
export function isSingerReviewed(slug: string): boolean {
  return getSingerReviewStatus(slug) !== "pending";
}

/**
 * Human-facing voice-type wording. Pending entries must not turn a catalog
 * label into an unreviewed conclusion.
 */
export function voiceTypeEvidenceCopy(
  singer: Pick<Singer, "slug" | "name" | "voiceType">,
): string {
  const evidence = getSingerEvidence(singer.slug);
  if (evidence.reviewConfirmation) {
    return evidence.voiceTypeCopy ??
      `The catalog lists ${singer.name} as a ${singer.voiceType.toLowerCase()}; this is a reported reference classification.`;
  }
  if (evidence.status === "pending" && evidence.voiceTypeCopy) {
    return `${evidence.voiceTypeCopy} Individual evidence review is pending.`;
  }
  return (
    evidence.voiceTypeCopy ??
    `The catalog lists ${singer.name} as a ${singer.voiceType.toLowerCase()}; individual evidence review is pending.`
  );
}

/**
 * Pending profiles whose own cited source names a different voice type from
 * the catalog label (Peter Steele: a memorial calls him a baritone and does not
 * establish bass-baritone). Like a reviewed correction, the page then reads
 * nothing that treats the label as the singer's settled type. Guarded by
 * lib/singer-range-profile.test.tsx, which reads every evidence entry.
 */
const LABEL_CONTESTED_BY_EVIDENCE: ReadonlySet<string> = new Set(["peter-steele"]);

export function evidenceContestsCatalogLabel(slug: string): boolean {
  return LABEL_CONTESTED_BY_EVIDENCE.has(slug);
}

/** Groups source cards by the song/performance they document. */
export function groupEvidenceSources(
  sources: readonly SingerEvidenceSource[],
): SingerEvidenceGroup[] {
  const groups = new Map<string, SingerEvidenceGroup>();
  for (const source of sources) {
    const key = source.song
      ? `song:${source.song}|${source.performance ?? ""}`
      : "general";
    const existing = groups.get(key);
    if (existing) {
      existing.sources.push(source);
      continue;
    }
    groups.set(key, {
      label: source.song ? `Song evidence: ${source.song}` : "General source evidence",
      song: source.song,
      performance: source.performance,
      sources: [source],
    });
  }
  return [...groups.values()];
}

/** The original review date, when documented; confirmation never invents one. */
export function getSingerLastModified(slug: string): string | undefined {
  const evidence = getSingerEvidence(slug);
  return isSingerReviewed(slug) ? evidence.reviewedAt : undefined;
}

/** Hand-set date of the last shared-template content change; never a build timestamp. */
export const SINGER_PAGE_REVISED = "2026-12-24";

/** Days a page's words or its row on other pages moved after SINGER_PAGE_REVISED because catalog figures moved (not a review date). */
export const SINGER_DATA_REVISED: Readonly<Record<string, string>> = {
  // Round 8: Alex Warren A2–F#4 → G2–A4 from the cited Musicnotes scores,
  // which moved his own page and three other reviewed pages' catalog facts.
  "alex-warren": "2026-10-13",
  "reba-mcentire": "2026-10-13", // span rank 539 → 540 of 636
  "sam-smith": "2026-10-13", // "also listed from G2" 67 → 68, now naming Alex Warren
  "arijit-singh": "2026-10-13", // span rank 552 → 553; Pop rank 268 → 269
  // Seven catalog voice types changed to the type their cited sources name. Each
  // changed profile's row moved on every list that shows it; adele is the one
  // reviewed page whose own words moved with its voice-type group. Avril
  // Lavigne's type moved to soprano and back the same day: her second source
  // is an editors' note, so the catalog keeps mezzo-soprano and her page shows
  // both sources as differing from it.
  "billie-eilish": "2026-12-19", // mezzo-soprano → soprano
  "kelly-clarkson": "2026-12-19", // mezzo-soprano → soprano
  "avril-lavigne": "2026-12-19", // blurb and source cards; type stays mezzo-soprano
  "faith-evans": "2026-12-19", // mezzo-soprano → soprano
  "jazmine-sullivan": "2026-12-19", // mezzo-soprano → contralto
  "george-michael": "2026-12-19", // baritone → tenor
  "willie-nelson": "2026-12-19", // tenor → baritone
  "chris-cornell": "2026-12-19", // tenor → baritone
  adele: "2026-12-19", // 133 → 129 mezzo-sopranos; her span rank in that group moved with it
};

/** Changes to a profile's search copy do not change its row on other pages. */
const SNIPPET_REVISED: Readonly<Record<string, string>> = {
  "olivia-rodrigo": "2026-12-12",
  "celine-dion": "2026-12-12",
};

/** Day the source cards began showing the date each source was checked; moves only pages that list sources. */
export const SOURCE_CARDS_REVISED = "2026-12-18";

/** Day the catalog's own high and low notes began reading "reported"; moves only pages with a catalog endpoint song. */
export const CATALOG_ENDPOINTS_REVISED = "2026-12-26";

const CATALOG_ENDPOINT_SLUGS: ReadonlySet<string> = new Set(
  SINGERS.filter((singer) => endpointSongs(singer).some((song) => song.origin === "catalog")).map((singer) => singer.slug),
);

/** A profile's source list and endpoint songs are on its own page only, so a change to them moves that page and no listing row. */
export function getSingerPageLastModified(slug: string): string {
  const sources = getSingerEvidence(slug).sources;
  const dates = [
    getSingerListingLastModified(slug),
    SNIPPET_REVISED[slug],
    CATALOG_ENDPOINT_SLUGS.has(slug) ? CATALOG_ENDPOINTS_REVISED : undefined,
    ...(sources.length ? [SOURCE_CARDS_REVISED, ...sources.map((source) => source.accessedAt)] : []),
  ];
  return dates.filter((date): date is string => Boolean(date)).sort().at(-1)!;
}

export function getSingerListingLastModified(slug: string): string {
  const dates = [SINGER_PAGE_REVISED, getSingerLastModified(slug), SINGER_DATA_REVISED[slug],
    getSingerEvidence(slug).reviewConfirmation?.confirmedAt];
  return dates.filter((date): date is string => Boolean(date)).sort().at(-1)!;
}

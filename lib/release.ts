/**
 * The release /changelog leads with. One constant, so the home hero's
 * "What's new" chip, the footer's changelog link and the changelog's own
 * title, record head and log line cannot name different versions.
 *
 * When a release ships: bump both values here, then add its stories and its
 * log line in app/changelog/page.tsx. app/changelog/page.test.tsx checks that
 * the changelog's newest release line is this one.
 */
export const CURRENT_RELEASE = "4.3";

/** The day CURRENT_RELEASE shipped (the changelog's dateModified and sitemap lastModified). */
export const CURRENT_RELEASE_DATE = "2026-11-10";

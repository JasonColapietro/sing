#!/usr/bin/env node
/**
 * Tell the IndexNow network which URLs a site serves, after a production deploy.
 *
 * IndexNow reaches Bing (which ChatGPT search and Copilot draw on), plus Yandex,
 * Seznam, Naver and Yep. Submitting to one participant shares it with all of them.
 * Google does not take part; the sitemap in Search Console is what covers Google.
 *
 * It reads the LIVE sitemaps, not a local build, so what it submits is exactly
 * what the deploy serves. It also fetches the live key file and refuses to post
 * unless it matches, because IndexNow answers a missing or wrong key with a bare
 * 403. A run that fires early, late or twice therefore cannot submit anything
 * wrong.
 *
 * With --snapshot it submits only pages that are new or changed since the last
 * run. The snapshot maps each URL to a fingerprint: the sitemap's lastmod, or,
 * for a page listed without one, a hash of its title, description and <main>
 * text. The first run has nothing to compare with, so it records the snapshot
 * and sends nothing. --all sends every URL anyway.
 *
 *   node scripts/indexnow-submit.mjs --site https://example.com \
 *     --sitemap /sitemap.xml --key-file public/<key>.txt \
 *     [--snapshot indexnow-snapshot.json] [--all] [--dry-run]
 *
 * --site may repeat (one key file served on every host); each host is submitted
 * in its own request, because IndexNow rejects a URL outside the request's host
 * with a 422. --sitemap may repeat and is read on every --site. A <sitemapindex>
 * is followed one level down, same host only.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const ENDPOINT = "https://api.indexnow.org/indexnow";
const MAX_URLS_PER_REQUEST = 10000;
const KEY_PATTERN = /^[A-Za-z0-9-]{8,128}$/;

export function parseArgs(argv) {
  const opts = { sites: [], sitemaps: [], keyFile: null, dryRun: false, snapshot: null, all: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--dry-run") opts.dryRun = true;
    else if (arg === "--all") opts.all = true;
    else if (arg === "--snapshot") opts.snapshot = argv[++i];
    else if (arg === "--site") opts.sites.push(argv[++i]);
    else if (arg === "--sitemap") opts.sitemaps.push(argv[++i]);
    else if (arg === "--key-file") opts.keyFile = argv[++i];
    else throw new Error(`unknown argument: ${arg}`);
  }
  if (opts.sites.length === 0) throw new Error("--site is required");
  if (opts.sitemaps.length === 0) opts.sitemaps.push("/sitemap.xml");
  if (!opts.keyFile) throw new Error("--key-file is required");
  for (const site of opts.sites) {
    const url = new URL(site);
    if (url.protocol !== "https:" || url.pathname !== "/" || url.search || url.hash) {
      throw new Error(`--site must be a bare https origin, got ${site}`);
    }
  }
  return opts;
}

/** The key is the file's basename; IndexNow requires the body to be exactly that. */
export function readKey(keyFile) {
  const name = path.basename(keyFile);
  if (!name.endsWith(".txt")) throw new Error(`${keyFile} must be named <key>.txt`);
  const key = name.slice(0, -4);
  if (!KEY_PATTERN.test(key)) throw new Error(`${name}: key must be 8-128 of [A-Za-z0-9-]`);
  const body = readFileSync(keyFile, "utf8");
  if (body.trim() !== key) throw new Error(`${name} must contain exactly its own key`);
  return { key, name };
}

function locs(xml) {
  return [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map(([, loc]) => loc.replace(/&amp;/g, "&"));
}

/** loc -> lastmod for every <url> entry that carries one. */
function lastmods(xml) {
  const out = new Map();
  for (const [, entry] of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const loc = locs(entry)[0];
    const lastmod = entry.match(/<lastmod>\s*([^<\s]+)\s*<\/lastmod>/)?.[1];
    if (loc && lastmod) out.set(loc, lastmod);
  }
  return out;
}

async function getText(fetchImpl, url) {
  const res = await fetchImpl(url, { redirect: "follow", headers: { "user-agent": "indexnow-submit" } });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res.text();
}

/** Every page URL in the given sitemaps, same host only, de-duplicated, in order. */
export async function collectUrls(fetchImpl, origin, sitemapPaths) {
  const host = new URL(origin).host;
  const seen = new Set();
  const offHost = [];
  const dates = new Map();
  const add = (loc, lastmod) => {
    let url;
    try { url = new URL(loc); } catch { offHost.push(loc); return; }
    if (url.protocol !== "https:" || url.host !== host) { offHost.push(loc); return; }
    seen.add(url.href);
    if (lastmod) dates.set(url.href, lastmod);
  };
  for (const sitemapPath of sitemapPaths) {
    const sitemapUrl = new URL(sitemapPath, origin).href;
    const xml = await getText(fetchImpl, sitemapUrl);
    if (/<sitemapindex[\s>]/.test(xml)) {
      for (const child of locs(xml)) {
        if (new URL(child, origin).host !== host) { offHost.push(child); continue; }
        const childXml = await getText(fetchImpl, child);
        const childDates = lastmods(childXml);
        for (const loc of locs(childXml)) add(loc, childDates.get(loc));
      }
    } else {
      const pageDates = lastmods(xml);
      for (const loc of locs(xml)) add(loc, pageDates.get(loc));
    }
  }
  return { urls: [...seen], offHost, dates };
}

/**
 * A hash of what a reader sees: title, description and <main> text. Script tags,
 * attributes and comments are left out, because every build renames its assets.
 */
export function contentHash(html) {
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "";
  const description = html.match(/<meta\s+name="description"\s+content="([^"]*)"/i)?.[1] ?? "";
  const main = html.match(/<main[\s>][\s\S]*<\/main>/i)?.[0] ?? html;
  const text = main
    .replace(/<(script|style|template)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return createHash("sha256").update(`${title}\n${description}\n${text}`).digest("hex").slice(0, 16);
}

/**
 * URL -> fingerprint. A page that cannot be read keeps its previous fingerprint,
 * so a passing error is neither submitted as a change nor forgotten.
 */
export async function fingerprints(fetchImpl, urls, dates, previous = {}, concurrency = 8) {
  const out = {};
  const queue = [];
  for (const url of urls) {
    if (dates.has(url)) out[url] = dates.get(url);
    else queue.push(url);
  }
  let unread = 0;
  await Promise.all(Array.from({ length: concurrency }, async () => {
    while (queue.length) {
      const url = queue.shift();
      try {
        out[url] = contentHash(await getText(fetchImpl, url));
      } catch {
        unread += 1;
        if (url in previous) out[url] = previous[url];
      }
    }
  }));
  return { current: out, unread };
}

export function chunk(list, size = MAX_URLS_PER_REQUEST) {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

/**
 * Submit one host. Returns "submitted", "dry-run", "throttled", or, with a
 * snapshot, "baseline" (first run) or "unchanged". `snapshot` is updated in
 * place, and only once IndexNow has accepted the URLs.
 * Throws on anything that means the submission is broken rather than busy.
 */
export async function submitSite({ fetchImpl = fetch, origin, sitemaps, key, keyName, dryRun = false, snapshot = null, all = false, log = console }) {
  const host = new URL(origin).host;
  const keyLocation = new URL(`/${keyName}`, origin).href;
  const { urls: listed, offHost, dates } = await collectUrls(fetchImpl, origin, sitemaps);
  let urls = listed;
  if (offHost.length) log.warn(`${host}: skipped ${offHost.length} sitemap URL(s) outside the host, e.g. ${offHost[0]}`);
  if (urls.length === 0) throw new Error(`${host}: the sitemaps listed no URLs on this host`);
  let commit = () => {};
  if (snapshot) {
    const previous = snapshot[origin];
    const { current, unread } = await fingerprints(fetchImpl, listed, dates, previous);
    if (unread) log.warn(`${host}: ${unread} page(s) could not be read and will be checked again next run`);
    commit = () => { if (!dryRun) snapshot[origin] = current; };
    if (!all) {
      if (!previous) {
        log.log(`${host}: first run, recorded ${Object.keys(current).length} page(s) and sent nothing`);
        commit();
        return "baseline";
      }
      urls = listed.filter((url) => url in current && current[url] !== previous[url]);
      if (urls.length === 0) {
        log.log(`${host}: none of ${listed.length} page(s) changed; nothing to send`);
        commit();
        return "unchanged";
      }
      log.log(`${host}: ${urls.length} of ${listed.length} page(s) are new or changed`);
    }
  }
  log.log(`${host}: ${urls.length} URL(s), keyLocation ${keyLocation}`);
  if (dryRun) {
    log.log(`${host}: dry run, nothing sent. First ${urls[0]}, last ${urls[urls.length - 1]}`);
    return "dry-run";
  }

  const liveKey = (await getText(fetchImpl, keyLocation).catch((error) => {
    throw new Error(`${keyLocation} is not reachable (${error.message}); deploy the key file before submitting`);
  })).trim();
  if (liveKey !== key) throw new Error(`${keyLocation} does not serve the key; deploy it before submitting`);

  for (const urlList of chunk(urls)) {
    const res = await fetchImpl(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host, key, keyLocation, urlList }),
    });
    if (res.status === 429) {
      // Busy, not broken: the snapshot stays as it was, so the next run retries.
      log.warn(`${host}: IndexNow answered 429 (too many requests); leaving it for the next run`);
      return "throttled";
    }
    if (res.status !== 200 && res.status !== 202) {
      const detail = await res.text().catch(() => "");
      throw new Error(`${host}: IndexNow answered ${res.status} ${detail}`.trim());
    }
    log.log(`${host}: IndexNow accepted ${urlList.length} URL(s) (${res.status})`);
  }
  commit();
  return "submitted";
}

export async function main(argv = process.argv.slice(2), { fetchImpl = fetch, log = console } = {}) {
  const opts = parseArgs(argv);
  const { key, name } = readKey(opts.keyFile);
  const snapshot = opts.snapshot
    ? (existsSync(opts.snapshot) ? JSON.parse(readFileSync(opts.snapshot, "utf8")) : {})
    : null;
  let failed = 0;
  for (const origin of opts.sites) {
    try {
      await submitSite({ fetchImpl, origin, sitemaps: opts.sitemaps, key, keyName: name, dryRun: opts.dryRun, snapshot, all: opts.all, log });
    } catch (error) {
      failed += 1;
      log.error(error.message);
    }
  }
  if (snapshot && !opts.dryRun) writeFileSync(opts.snapshot, `${JSON.stringify(snapshot)}\n`);
  return failed === 0 ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().then((code) => { process.exitCode = code; }, (error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

/**
 * Re-encode the library cover art (content/cover-art/*.jpg) to a size worth
 * committing: at most 1600 px on the long side, quality 82, progressive, 4:2:0.
 *
 * Usage: node scripts/compress-cover-art.mjs [--check]
 *
 * scripts/library-cover.mjs inlines each JPEG into its PDF unchanged (Chromium
 * passes a JPEG through to the PDF as is), so every byte here is paid twice:
 * once in the tree and once in each PDF built from it. The art as generated was
 * about 0.9-1 MB a cover; at quality 82 it is about 0.3-0.4 MB with no visible
 * change at the printed size (the cover strip is 15-22 cm wide, so 1536 px is
 * roughly 180-260 dpi).
 *
 * A file that is already progressive is skipped, so running this again never
 * re-encodes (and degrades) a cover twice. Replace a cover with the original
 * art and run it once. With --check it only reports, and exits non-zero if any
 * cover still needs re-encoding (or is over MAX_BYTES).
 *
 * sharp ships with Next.js; it is not a dependency of the app for this.
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const COVER_ART_DIR = "content/cover-art";
const MAX_SIDE = 1600;
const QUALITY = 82;
/** A re-encoded cover is 0.3-0.4 MB; one over this was not re-encoded. */
const MAX_BYTES = 500_000;

const check = process.argv.includes("--check");
let stale = 0;
for (const name of readdirSync(COVER_ART_DIR).filter((f) => f.endsWith(".jpg")).sort()) {
  const path = join(COVER_ART_DIR, name);
  const before = statSync(path).size;
  const input = readFileSync(path);
  const meta = await sharp(input).metadata();
  if (meta.isProgressive && before <= MAX_BYTES) {
    console.log(`${name}: already compressed (${meta.width}x${meta.height}, ${before} B)`);
    continue;
  }
  if (check) {
    console.log(`${name}: needs re-encoding (${meta.width}x${meta.height}, ${before} B)`);
    stale++;
    continue;
  }
  const output = await sharp(input)
    .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: QUALITY, progressive: true, chromaSubsampling: "4:2:0", mozjpeg: true })
    .toBuffer();
  writeFileSync(path, output);
  const after = await sharp(output).metadata();
  console.log(`${name}: ${meta.width}x${meta.height} ${before} B -> ${after.width}x${after.height} ${output.length} B`);
}
if (stale) process.exit(1);

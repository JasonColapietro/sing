import { readFileSync, statSync } from "node:fs";
import { createJiti } from "jiti";

const { AUTHOR_NAME } = await createJiti(import.meta.url).import("../lib/author.ts");

// The books are A5 and the workbooks are US Letter. Sizing the typography
// relative to the printed width keeps the same proportions on both shelves.
export const COVER_STYLES = `
  @page :first { margin: 0; @top-right { content: none; } @bottom-center { content: none; } }
  .library-cover {
    container-type: inline-size;
    height: 209.8mm;
    width: 100%;
    padding: 0;
    display: grid;
    grid-template-rows: 37% 46% 17%;
    color: #fff9eb;
    background: var(--cover-ink);
    box-shadow: 0 0 0 3mm var(--cover-ink);
    break-after: page;
    break-inside: avoid;
    print-color-adjust: exact;
  }
  .library-cover.letter { height: 11in; }
  .library-cover .masthead {
    margin: 0 6.8cqw;
    height: 100%;
    display: flex;
    flex-direction: column;
  }
  .library-cover .imprint {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    padding: 4cqw 0 2.2cqw;
    color: var(--paper);
    border-bottom: .15cqw solid;
    font: 600 1.7cqw/1.2 Arial, sans-serif;
    text-transform: uppercase;
    letter-spacing: .14em;
  }
  .library-cover .imprint b {
    font: bold 3.5cqw/1 Georgia, serif;
    text-transform: none;
    letter-spacing: -.045em;
  }
  .library-cover h1 {
    color: inherit;
    margin: auto 0;
    font: 13.6cqw/.96 "Baskerville", "Times New Roman", serif;
    letter-spacing: -.055em;
    white-space: nowrap;
  }
  .library-cover h1 em {
    display: block;
    color: var(--paper);
    font-weight: normal;
  }
  .library-cover img {
    display: block;
    width: 100%;
    height: 100%;
    min-height: 0;
    object-fit: cover;
  }
  .library-cover .caption-line {
    color: inherit;
    align-self: center;
    margin: 0 6.8cqw;
    font: 3.7cqw/1.24 Georgia, serif;
    letter-spacing: -.023em;
    text-wrap: balance;
  }
`;

// Chromium's headerTemplate is printed even on a full-bleed cover. Native
// margin boxes allow the running title and folio to start on the contents.
export function bookPageStyles(title) {
  return `
    @page {
      size: A5;
      margin: 18mm 16mm;
      @top-right {
        content: "${title}";
        font: 6.5pt Menlo, monospace;
        text-transform: uppercase;
        letter-spacing: .18em;
        color: #8a8272;
      }
      @bottom-center {
        content: counter(page);
        font: 7pt Helvetica, Arial, sans-serif;
        color: #8a8272;
      }
    }
  `;
}

const covers = {
  "the-measured-voice": {
    ink: "#211d1b",
    paper: "#f0c47a",
    emphasis: "Voice",
    caption: "A 12-week plan to find your range, smooth your vocal breaks and hear your progress.",
  },
  "the-voice-atlas": {
    ink: "#102239",
    paper: "#90ceff",
    emphasis: "Atlas",
  },
  "finding-the-note": {
    ink: "#0d2927",
    paper: "#abeacf",
    emphasis: "the Note",
    caption: "14 lessons to hear the next note before you sing it.",
  },
  "inside-the-beat": {
    ink: "#361d27",
    paper: "#ffac87",
    emphasis: "the Beat",
    caption: "14 lessons to find the groove and make a lyric swing.",
  },
  "making-a-song-your-own": {
    ink: "#201e3d",
    paper: "#cec3ff",
    emphasis: "Your Own",
    caption: "14 lessons to turn a lyric into a performance that sounds like you.",
  },
};

// Chromium copies the JPEG into the PDF byte for byte, so the cover art must
// already be the compressed one: scripts/compress-cover-art.mjs (quality 82,
// progressive) brings a 1 MB original to about 0.35 MB.
const MAX_COVER_BYTES = 500_000;

function coverArt(slug) {
  const path = `content/cover-art/${slug}.jpg`;
  const bytes = statSync(path).size;
  if (bytes > MAX_COVER_BYTES) {
    throw Error(`${path} is ${bytes} B; run node scripts/compress-cover-art.mjs before building the PDFs`);
  }
  return readFileSync(path, "base64");
}

export function libraryCover(slug, title, { workbookNumber, caption = covers[slug].caption } = {}) {
  const { ink, paper, emphasis } = covers[slug];
  const art = coverArt(slug);
  const credit = workbookNumber ? `Practice workbook &nbsp; / &nbsp; ${workbookNumber}` : AUTHOR_NAME;
  const leading = title.slice(0, -emphasis.length).trimEnd();
  if (leading + " " + emphasis !== title) throw Error(`Check the title split for ${slug}`);
  return `<section class="library-cover${workbookNumber ? " letter" : ""}" style="--cover-ink:${ink};--paper:${paper}">
    <div class="masthead">
      <div class="imprint"><b>Suede Sing</b><span>${credit}</span></div>
      <h1 aria-label="${title}">${leading} <em>${emphasis}</em></h1>
    </div>
    <img src="data:image/jpeg;base64,${art}" alt="">
    <p class="caption-line">${caption}</p>
  </section>`;
}

/** Run from the repo root with node scripts/build-workbooks.mjs. Use
 * CHROME_PATH to print with a local Chromium installation. */
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const json = (file) => JSON.parse(readFileSync(file, "utf8"));
const catalog = json("lib/workbooks.json");
const css = readFileSync("scripts/workbooks.css", "utf8");
const art = {
  "finding-the-note": { lines: ["Finding", "the Note"], ink: "#142f32", accent: "#116257", tint: "#e1f2eb", light: "#aae9c6", shape: "pitch" },
  "inside-the-beat": { lines: ["Inside", "the Beat"], ink: "#412039", accent: "#8f3054", tint: "#fae9e7", light: "#ffae88", shape: "pulse" },
  "making-a-song-your-own": { lines: ["Making a Song", "Your Own"], ink: "#1c2851", accent: "#374c97", tint: "#e8ebfc", light: "#c0caff", shape: "stage" },
};
const esc = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const two = (n) => String(n).padStart(2, "0");
const paragraphs = (lines) => lines.map((line) => `<p>${esc(line)}</p>`).join("");

function cover(book, index, theme) {
  const marks = Array.from({ length: 31 }, (_, i) => {
    const wave = Math.sin(i / 3.5);
    const pulse = [45, 80, 34, 58, 22, 96, 22, 58][i % 8];
    return `<i style="--i:${i};--rise:${wave * 90}px;--pulse:${pulse}%"></i>`;
  }).join("");
  return `<section class="cover">
    <header><b>Suede Sing</b><span>Practice library &nbsp; / &nbsp; Vol. ${two(index + 1)}</span></header>
    <div class="topic">${esc(book.topic)}</div>
    <h1>${theme.lines[0]}<br><em>${theme.lines[1]}</em></h1>
    <div class="art ${theme.shape}" aria-hidden="true">${marks}</div>
    <p>${esc(book.description)}</p>
    <div class="colophon">14 lessons &nbsp; / &nbsp; Guided practice &nbsp; / &nbsp; Seven-day review</div>
  </section>`;
}

function workbook(book, index, data) {
  const theme = art[book.slug];
  if (data.lessons.length !== 14 || data.plan.length !== 7) throw Error("Expected 14 lessons and 7 review days");
  let page = 1;
  function sheet(id, label, body) {
    page++;
    return `<section id="${id}">
      <header><b>Suede Sing</b><span>${esc(book.title)}</span></header>
      <main><div class="eyebrow">${label}</div>${body}</main>
      <footer><a href="#contents">Contents</a><span>${esc(book.topic)}</span><b>${two(page)}</b></footer>
    </section>`;
  }
  const intro = sheet("start", "Before you sing", `<h2>Start with one take</h2>
    ${paragraphs(data.intro.split(/\n+/))}
    <div class="panel"><h3>What to have nearby</h3>
    <ul>${data.tools.map(t => `<li>${esc(t)}</li>`).join("")}</ul></div>
    <h3>Working through a lesson</h3>
    <p>Read the example on the first page, then turn to the practice page. Keep the notes in a comfortable part of your voice. Move the whole pattern up or down as needed. Stop if singing hurts.</p>
    <p>Write down what you heard while the take is fresh. Return to that note next time, and repeat the lesson if the check still feels uncertain.</p>`);
  const contents = sheet("contents", "Practice library &nbsp; / &nbsp; " + two(index + 1), `<h2>Contents</h2>
    <nav>${data.lessons.map((lesson, i) => `<a href="#lesson-${i}"><b>${two(i + 1)}</b>${esc(lesson.title)}<span>${two(4 + i * 2)}</span></a>`).join("")}
    <a href="#review"><b>+</b>Seven-day review<span>32</span></a></nav>`);
  const lessons = data.lessons.map((lesson, i) => {
    const id = "lesson-" + i;
    const number = "Lesson " + two(i + 1);
    const reading = sheet(id, number + " &nbsp; / &nbsp; Listen", `
      <h2>${esc(lesson.title)}</h2><p class="goal">${esc(lesson.goal)}</p>
      ${paragraphs(lesson.explain)}
      <div class="panel"><h3>Try the line</h3>
      <div class="strip">${lesson.pattern.map(cell => `<b>${esc(cell)}</b>`).join("")}</div>
      <div class="caption">${esc(lesson.caption)}</div>
      <p>${esc(lesson.example)}</p></div>`);
    const practice = sheet(id + "-practice", number + " &nbsp; / &nbsp; Practice", `
      <h2 class="practice">${esc(lesson.title)}</h2>
      <ol>${lesson.drill.map(step => `<li>${esc(step)}</li>`).join("")}</ol>
      <div class="rescue"><h3>If you get stuck</h3><p>${esc(lesson.rescue)}</p></div>
      <div class="check"><h3>Listen back</h3><p>${esc(lesson.check)}</p></div>
      <div class="journal"><h3>Session notes</h3><p>${esc(lesson.prompt)}</p><div></div><div></div></div>`);
    return reading + practice;
  }).join("");
  const review = sheet("review", "After lesson 14", `<h2>Seven-day review</h2>
    <div class="review">${data.plan.map((day, i) => `<div><b>Day ${i + 1}</b><p>${esc(day)}</p></div>`).join("")}</div>
    <a class="return" href="#start">Return to your starting exercise</a>`);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(book.title)} · Suede Sing</title>
    <style>${css}</style></head><body style="--ink:${theme.ink};--accent:${theme.accent};--tint:${theme.tint};--light:${theme.light}">
    ${cover(book, index, theme)}${intro}${contents}${lessons}${review}</body></html>`;
}

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
try {
  const page = await browser.newPage();
  await page.emulateMedia({ media: "print" });
  for (const [index, book] of catalog.entries()) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(book.slug)) continue;
    const data = json(`content/workbooks/${book.slug}.json`);
    await page.setContent(workbook(book, index, data));
    const problems = await page.evaluate(async () => {
      await document.fonts.ready;
      const errors = [];
      for (const main of document.querySelectorAll("main")) {
        for (let pt = 13; pt >= 11 && main.scrollHeight > main.clientHeight; pt -= 0.25) {
          main.style.fontSize = pt + "pt";
        }
        if (main.scrollHeight > main.clientHeight + 1) errors.push(main.parentElement.id + " overflow");
      }
      for (const item of document.querySelectorAll("h1, h2, .strip b, nav a, footer")) {
        if (item.scrollWidth > item.clientWidth + 1) errors.push(item.textContent + " is too wide");
      }
      return errors;
    });
    if (problems.length) throw Error(book.slug + " – " + problems.join(", "));
    const path = `content/pdfs/${book.slug}.pdf`;
    await page.pdf({ path, preferCSSPageSize: true, printBackground: true, outline: true, tagged: true });
    console.log(path);
  }
} finally {
  await browser.close();
}

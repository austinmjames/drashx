// Chapter study notes: quotations match the public text, neighbours, book and related verses are in the first response,
// the row opens by keyboard, and a related verse opens at that verse (#824). Needs a finished build.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import { chapterStudies } from "../data/chapter-studies.ts";
import { findCatalogBook, publicBooks, publicReferenceVerse } from "../lib/scripture.ts";
import { chapterSeo } from "../lib/public-seo.ts";

const plain = value => value.replace(/[‘’']/g, "'").replace(/[^\p{L}\p{N}' ]+/gu, " ").replace(/\s+/g, " ").trim().toLowerCase();
// Quoted from another passage, or a name or paraphrase rather than a quotation from the chapter.
const elsewhere = { "genesis/1": ["the lord"], "genesis/3": ["sin"], "matthew/1": ["i am with you always"], "matthew/16": ["church"], "psalms/91": ["thee"], "isaiah/53": ["my servant", "we"], "proverbs/3": ["not", "do not", "come back tomorrow"], "zephaniah/3": ["the lord thy god is in the midst of thee"] };
const words = new Set();
for (const [key, study] of Object.entries(chapterStudies)) {
  const [slug, number] = key.split("/"), book = findCatalogBook(slug), chapter = Number(number); assert(book?.chapters.includes(chapter), key);
  let text = ""; for (let verse = 1; ; verse++) { const found = publicReferenceVerse(book, chapter, verse); if (!found) break; text += " " + found.translation; }
  text = plain(text);
  for (const [, quote] of study.context.concat(study.questions).join(" ").matchAll(/“([^”]+)”/g)) for (const part of quote.split("…").map(plain).filter(Boolean)) assert(text.includes(part) || elsewhere[key]?.includes(part), `${key} quotes: ${part}`);
  const length = [...study.context, ...study.questions].join(" ").split(/\s+/).length; assert(length >= 150 && length <= 300, `${key} has ${length} words`);
  assert(study.questions.length >= 2 && study.questions.length <= 3, key);
  for (const line of study.context) { assert(!words.has(line), key); words.add(line); }
  for (const at of study.sources ?? []) assert(at.label && (!at.href || /^(https:\/\/|\/read\/)/.test(at.href)), at.label);
  for (const at of study.related ?? []) assert(publicReferenceVerse(findCatalogBook(at.book), at.chapter, at.verse), JSON.stringify(at));
}
console.log(Object.keys(chapterStudies).length + " study notes: quotations, length and references PASS");

const port = process.env.DRASHX_TEST_PORT ?? "4583", root = "http://127.0.0.1:" + port, shots = process.env.DRASHX_SHOT_DIR;
const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port], { env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", DRASHX_PUBLIC_METRICS_ENABLED: "0" }, stdio: ["ignore", "ignore", "pipe"] });
let browser, log = ""; app.stderr.on("data", chunk => { log += chunk; });
try {
  for (let i = 0; ; i++) { try { if ((await fetch(root + "/browse")).ok) break; } catch {} assert(i < 60, "server starts\n" + log); await sleep(250); }
  // Every study chapter, and the first and last chapter of every book.
  const books = publicBooks().filter(book => book.chapters.length), all = books.flatMap(book => book.chapters.map(chapter => ({ book, chapter }))), paths = new Set(Object.keys(chapterStudies).map(key => "/read/" + key));
  for (const book of books) { paths.add(`/read/${book.slug}/${book.chapters[0]}`); paths.add(`/read/${book.slug}/${book.chapters.at(-1)}`); }
  let related = 0; const queue = [...paths];
  await Promise.all(Array.from({ length: 6 }, async () => { for (let path; (path = queue.pop());) {
    const html = await (await fetch(root + path)).text(), [, , slug, number] = path.split("/"), seo = chapterSeo(slug, number), at = all.findIndex(item => item.book.slug === slug && item.chapter === Number(number)), study = chapterStudies[`${slug}/${number}`];
    assert.equal([...html.matchAll(/<link rel="canonical" href="([^"]*)"/g)].length, 1, path);
    assert(html.includes(`href="${seo.crumbs.at(-2).path}"`), path + " links its book");
    for (const [rel, item] of [["prev", all[at - 1]], ["next", all[at + 1]]]) if (item && item.book.work === all[at].book.work) assert(new RegExp(`<a [^>]*rel="${rel}"[^>]*href="/read/${item.book.slug}/${item.chapter}"|<a [^>]*href="/read/${item.book.slug}/${item.chapter}"[^>]*rel="${rel}"`).test(html), `${path} links ${rel}`);
    const start = html.search(/<details[^>]*data-chapter-study/), block = start < 0 ? "" : html.slice(start, html.indexOf("</details>", start)), links = [...block.matchAll(/href="\/read\/([^/]+)\/\d+#[^"]+"/g)];
    if (links.length) related++; if (links.length && !study?.related) assert(block.includes("openbible.info"), path + " credits its related verses");
    if (["tanakh", "nt"].includes(seo.book.work)) assert(links.length, path + " links related verses");
    if (seo.book.work === "tanakh") for (const [, other] of links) assert.equal(findCatalogBook(other).work, "tanakh", `${path} stays in the Hebrew Bible`);
    if (study) { const shown = block.replace(/&#x27;/g, "'").replace(/&quot;/g, '"'); for (const line of [...study.context, ...study.questions, ...(study.sources ?? []).map(item => item.label)]) assert(shown.includes(line), path + ": " + line); assert(block.includes("/register?next=%2Fprojects%2Fnew%3Fbook%3D" + slug), path + " starts a book"); }
    assert(!/href="[^"]*\?v=/.test(block), path);
  } }));
  console.log(`${paths.size} chapters served with neighbours and their book; ${related} with related verses PASS`);

  browser = await chromium.launch({ executablePath: process.env.DRASHX_CHROMIUM_PATH ?? await bundled.executablePath(), headless: true, args: [...bundled.args, "--no-sandbox"] });
  for (const [width, colorScheme] of [[390, "light"], [768, "dark"], [1280, "light"]]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme, deviceScaleFactor: 2 }), page = await context.newPage(), errors = []; page.on("pageerror", error => errors.push(error.message));
    await page.goto(root + "/read/psalms/1"); const row = page.locator("[data-chapter-study]"); await row.waitFor(); assert.equal(await row.count(), 1);
    assert.equal(await row.evaluate(element => element.open), false, "closed until asked for");
    const summary = row.locator("summary"); assert((await summary.boundingBox()).height >= 44); await summary.focus(); await page.keyboard.press("Enter");
    assert(await row.getByRole("heading", { name: "Questions to think about" }).isVisible());
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), width + " fits");
    for (const link of await row.getByRole("link").all()) assert((await link.boundingBox()).height >= 44);
    if (shots) { await row.scrollIntoViewIfNeeded(); await row.screenshot({ path: `${shots}/chapter-study-${width}.png` }); }
    const link = row.getByRole("link", { name: "Jeremiah 17:8", exact: true }); await link.click(); await page.waitForURL(/jeremiah\/17/);
    const landed = async how => {
      const verse = page.locator('[id="Jer.17.8"]'); await verse.waitFor(); await sleep(500);
      for (let i = 0; !(await verse.evaluate(element => { const box = element.getBoundingClientRect(); return box.height > 0 && box.top > 0 && box.top < innerHeight; })); i++) { assert(i < 30, `${width} ${how} opens at the verse`); await sleep(200); }
    };
    await landed("click");
    for (const how of ["#verse-number-8", "#Jer.17.8", "?v=8"]) { await page.goto("about:blank"); await page.goto(`${root}/read/jeremiah/17${how}`); await landed(how); }
    assert.deepEqual(errors, [], width + " no page errors"); await context.close(); console.log(`${width}px ${colorScheme} PASS`);
  }
} finally { await browser?.close(); app.kill(); }

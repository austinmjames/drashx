// Writing guides and audience pages: complete in the first response, one address each, structured data that matches
// what people see, traditions kept apart, and no overflow on phone, tablet or desktop (#825). Needs a finished build.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import { audiencePages } from "../lib/audience-pages.ts";
import { guidePath, guides } from "../lib/guides.ts";
import { absoluteUrl } from "../lib/public-seo.ts";
import { guideImagePath } from "../lib/guide-seo.ts";
import { createHash } from "node:crypto";

const port = process.env.DRASHX_TEST_PORT ?? "4581", root = "http://127.0.0.1:" + port, shots = process.env.DRASHX_SHOT_DIR;
const audiences = Object.keys(audiencePages).map(name => "/for/" + name), paths = ["/guides", ...guides.map(guide => guidePath(guide.slug)), ...audiences];
const text = value => value.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ");
/** What a reader sees for a block of guide text: no bold, italic or link marks. */
const plain = value => value.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/\*+/g, "").replace(/\s+/g, " ");
const joined = value => value.replace(/\s/g, "");
const runText = runs => runs.map(run => run.text).join("");
const shown = block => typeof block === "string" ? [plain(block)] : block.rich ? [runText(block.rich)] : block.richList ? block.richList.map(runText) : block.richTable ? [...block.richTable.head, ...block.richTable.rows.flat()].map(runText) : block.subheading ? [block.subheading.title] : (block.list ?? block.quote ?? [...block.table.head, ...block.table.rows.flat()]).map(plain);
const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port], { env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", DRASHX_PUBLIC_METRICS_ENABLED: "0" }, stdio: ["ignore", "ignore", "pipe"] });
let browser, log = ""; app.stderr.on("data", chunk => { log += chunk; });
try {
  for (let i = 0; ; i++) { try { if ((await fetch(root + "/guides")).ok) break; } catch {} assert(i < 60, "server starts\n" + log); await sleep(250); }
  const seen = new Set(), imageHashes = new Set(), sitemap = await (await fetch(root + "/sitemap-pages.xml")).text();
  for (const path of paths) {
    const html = await (await fetch(root + path)).text(), main = html.slice(html.indexOf("<main"), html.indexOf("</main>")), words = text(main);
    const one = (pattern, name) => { const found = [...html.matchAll(pattern)].map(match => text(match[1])); assert.equal(found.length, 1, `${path} has one ${name}`); return found[0]; };
    assert.equal(one(/<link rel="canonical" href="([^"]*)"/g, "canonical"), absoluteUrl(path));
    for (const value of [one(/<title>([^<]*)<\/title>/g, "title"), one(/<meta name="description" content="([^"]*)"/g, "description")]) { assert(!seen.has(value), `${path} repeats: ${value}`); seen.add(value); }
    assert(!/noindex/.test(html), path); assert(sitemap.includes(`<loc>${absoluteUrl(path)}</loc>`), path + " in sitemap");
    const data = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map(match => JSON.parse(match[1])), kind = name => data.find(item => item["@type"] === name);
    const guide = guides.find(item => guidePath(item.slug) === path);
    if (guide || path === "/guides") {
      const imagePath = guideImagePath(guide?.slug ?? "library");
      assert.equal(one(/<meta property="og:image" content="([^"]*)"/g, "OG image"), absoluteUrl(imagePath));
      assert.equal(one(/<meta name="twitter:image" content="([^"]*)"/g, "Twitter image"), absoluteUrl(imagePath));
      assert.equal(one(/<meta property="og:site_name" content="([^"]*)"/g, "OG site"), "DrashX");
      assert.equal(one(/<meta name="twitter:card" content="([^"]*)"/g, "Twitter card"), "summary_large_image");
      assert.equal(one(/<meta property="og:type" content="([^"]*)"/g, "OG type"), guide ? "article" : "website");
      const res = await fetch(root + imagePath); assert.equal(res.status, 200);
      assert.match(res.headers.get("content-type"), /image\/png/);
      const png = Buffer.from(await res.arrayBuffer()); assert.equal(png.subarray(1,4).toString(), "PNG");
      assert.equal(png.readUInt32BE(16),1200); assert.equal(png.readUInt32BE(20),630);
      const hash = createHash("sha256").update(png).digest("hex"); assert(!imageHashes.has(hash), "distinct share card"); imageHashes.add(hash);
      if (shots) { const { writeFileSync } = await import("node:fs"); writeFileSync(`${shots}/og-${guide?.slug ?? "library"}.png`, png); }
    }
    if (guide) {
      assert.equal(kind("Article").dateModified, guide.published);
      assert.equal(kind("Article").image, absoluteUrl(guideImagePath(guide.slug)));
      const crumbs = kind("BreadcrumbList").itemListElement;
      assert.equal(crumbs.at(-1).item, absoluteUrl(path)); assert.equal(kind("Article").headline, guide.title);
      for (const value of [guide.title, "By DrashX", ...(guide.deck ? [guide.deck] : []), ...guide.opening.flatMap(shown), ...guide.sections.flatMap(section => [section.title, ...section.body.flatMap(shown), ...(section.steps ?? [])]), ...(guide.example ? [guide.example.note] : []), ...guide.questions.flatMap(item => [item.question, item.answer]), ...crumbs.map(item => item.name)]) assert(joined(words).includes(joined(value)), `${path} shows without JavaScript: ${value}`);
      for (const [, href] of JSON.stringify(guide).matchAll(/"href":"(\/[^"]+)"/g)) { assert(main.includes(`href="${href}"`), href); assert((await fetch(root + href)).ok, href + " opens"); }
      assert(words.split(" ").length > 500, path + " has real length");
      assert(!/\*\*|\]\(|Publishing details|Target search|Word count/.test(words), path + " shows no raw marks or publishing details");
      for (const [, href] of JSON.stringify(guide).matchAll(/\]\((\/[^)]*)\)/g)) { assert(main.includes(`href="${href}"`), href); assert((await fetch(root + href)).ok, href + " opens"); }
    } else if (path === "/guides") for (const item of guides) assert(main.includes(`href="${guidePath(item.slug)}"`), item.slug);
    else {
      assert.equal(kind("WebApplication").url, absoluteUrl(path)); assert.equal(kind("WebApplication").offers.price, "0");
      for (const item of audiencePages[path.slice(5)].questions) assert(words.includes(item.question) && words.includes(item.answer), item.question);
      assert(words.split(" ").length > 350, path + " has real length");
    }
  }
  const only = (slug, pattern) => { const guide = guides.find(item => item.slug.includes(slug)); assert(guide); assert(!pattern.test(JSON.stringify(guide)), slug + " keeps to its own texts"); };
  only("sefer", /New Testament|Greek|Gospel|Christ|Old Testament|Jesus|ArtScroll|Quran/i); only("lectio", /Book of Mormon|Quran|parash|Latter-day/i); only("come-follow", /Quran|parash|Mass\b|Catholic/i);
  for (const slug of ["sermon", "word-study", "grandchildren"]) only(slug, /Book of Mormon|Quran|parash|Latter-day|Catholic|\bMass\b/i);
  // AUS-364 names external editions for textual comparison, not as available DrashX translations.
  assert(!/ArtScroll/i.test(JSON.stringify([guides.filter(g=>g.slug!=="jeremiah-dead-sea-scrolls-shorter-version"), audiencePages])));
  assert(JSON.stringify(guides.find(g=>g.slug==="jeremiah-dead-sea-scrolls-shorter-version")).includes("not necessarily available in DrashX"));
  assert.equal((await fetch(root + "/guides/not-a-guide")).status === 200 && !/noindex/.test(await (await fetch(root + "/guides/not-a-guide")).text()), false, "an unknown guide is not indexable");
  console.log(paths.length + " pages: content, metadata, structured data and sitemap PASS");

  const executablePath = process.env.DRASHX_CHROMIUM_PATH ?? await bundled.executablePath();
  browser = await chromium.launch({ executablePath, headless: true, args: [...bundled.args, "--no-sandbox"] });
  for (const [width, colorScheme] of [[320, "light"], [390, "light"], [768, "dark"], [1280, "light"]]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme, deviceScaleFactor: 2 }), page = await context.newPage(), errors = [];
    page.on("pageerror", error => errors.push(error.message));
    for (const path of paths) {
      await page.goto(root + path); await page.locator("h1").waitFor();
      assert.equal(await page.locator("h1").count(), 1, path);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${path} fits ${width}`);
      assert(await page.locator(`footer a[href="/guides"]`).count(), path + " footer links the guides");
      const guide = guides.find(item => guidePath(item.slug) === path);
      if (guide?.start) {
        const start = page.getByRole("link", { name: guide.start.label, exact: true }); await start.waitFor();
        const next = new URL(await start.getAttribute("href"), root).searchParams.get("next");
        assert.match(next, new RegExp(`^/projects/new\\?.*book=${guide.start.book}.*chapter=${guide.start.chapter}`));
      }
      for (const table of await page.locator("main table").all()) assert.equal((await table.locator("thead").boundingBox()).height > 20, width >= 640, `${path} column headings at ${width}`);
      if (path !== "/guides" && (!guide || guide.questions.length > 0)) {
        const summary = page.locator("details summary").first(); await summary.focus(); await page.keyboard.press("Enter");
        assert(await page.locator("details p").first().isVisible(), path + " opens with the keyboard");
        assert((await summary.boundingBox()).height >= 44);
      } else if (guide) {
        assert.equal(await page.locator("main #guide-questions").count(), 0, path + " has no invented FAQ");
      }
      if (shots && ["/guides", "/for/authors", ...guides.slice(4).map(item => guidePath(item.slug))].includes(path)) { await page.evaluate(() => { for (const image of document.images) image.loading = "eager"; }); await page.waitForLoadState("networkidle"); await page.screenshot({ path: `${shots}/${path.slice(1).replaceAll("/", "-")}-${width}.png`, fullPage: true }); }
    }
    assert.deepEqual(errors, [], width + " no page errors"); await context.close();
    console.log(`${width}px ${colorScheme} PASS`);
  }
} finally { await browser?.close(); app.kill(); }

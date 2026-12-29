// Every collection and book page is complete in the HTML the host stores and in the first response,
// and keeps one matching canonical address once the page is running (#822). Needs a finished build.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import { findCatalogBook } from "../lib/scripture.ts";
import { absoluteUrl, browseStaticPaths, publicSitemapPaths } from "../lib/public-seo.ts";
import { resolveBrowsePath } from "../lib/library.ts";
import { traditionView } from "../lib/tradition-browse.ts";

const port = process.env.DRASHX_TEST_PORT ?? "4579", root = "http://127.0.0.1:" + port;
const nested = publicSitemapPaths().filter(path => path.startsWith("/browse/"));
const text = value => value.replace(/&amp;/g, "&").replace(/&#x27;/g, "'").replace(/&quot;/g, '"');
const facts = html => ({
  titles: [...html.matchAll(/<title>([^<]*)<\/title>/g)].map(match => text(match[1])),
  canonicals: [...html.matchAll(/<link rel="canonical" href="([^"]*)"/g)].map(match => match[1]),
  descriptions: [...html.matchAll(/<meta name="description" content="([^"]*)"/g)].map(match => text(match[1])),
  data: [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map(match => JSON.parse(match[1])),
});

function complete(path, html, where) {
  const { titles, canonicals, descriptions, data } = facts(html), at = `${path} ${where}`;
  const segments = path.slice("/browse/".length).split("/"), target = resolveBrowsePath(segments);
  assert.equal(titles.length, 1, at); assert.notEqual(titles[0], "Books | DrashX", at);
  assert.deepEqual(canonicals, [absoluteUrl(path)], at); assert.equal(descriptions.length, 1, at);
  assert(!html.includes('aria-label="Loading texts"') && !/<div hidden id="S:/.test(html.slice(html.indexOf("<main"), html.indexOf("</main>"))), at + " shows its content without JavaScript");
  assert(data.some(item => item["@type"] === "BreadcrumbList" && item.itemListElement.at(-1).item === absoluteUrl(path)), at);
  const main = html.slice(html.indexOf("<main"), html.indexOf("</main>")), links = new Set([...main.matchAll(/<a [^>]*href="([^"]*)"/g)].map(match => match[1]));
  if (target.kind === "book") {
    const book = findCatalogBook(target.book.slug);
    assert(data.some(item => item["@type"] === "Book" && item.url === absoluteUrl(path)), at);
    for (const chapter of book.chapters) assert(links.has(`/read/${book.slug}/${chapter}`), `${at} links chapter ${chapter}`);
  } else for (const child of nested.filter(item => item.startsWith(path + "/") && item.split("/").length === path.split("/").length + 1)) {
    // The Quran page opens each surah's text directly; a surah is a single chapter.
    const found = resolveBrowsePath(child.slice("/browse/".length).split("/")), book = found.kind === "book" && findCatalogBook(found.book.slug);
    assert(links.has(child) || (book && links.has(`/read/${book.slug}/${book.chapters[0]}`)), `${at} links ${child}`);
  }
  return { title: titles[0], description: descriptions[0] };
}

// What the host stores at build time.
const seen = new Map();
for (const path of nested) {
  const file = `.next/server/app${path}.html`; assert(existsSync(file), path + " is built");
  const { title, description } = complete(path, readFileSync(file, "utf8"), "built");
  for (const value of [title, description]) { assert(!seen.has(value), `${path} repeats ${seen.get(value)}: ${value}`); seen.set(value, path); }
}
// Pages in a religion's own order point to the shared book page.
for (const path of browseStaticPaths().filter(path => path.length && traditionView(path)?.book)) {
  const { canonicals } = facts(readFileSync(`.next/server/app/browse/${path.join("/")}.html`, "utf8"));
  assert.equal(canonicals.length, 1); assert(nested.some(item => absoluteUrl(item) === canonicals[0]), path.join("/"));
}
console.log(nested.length + " built pages: own title, description, canonical, structured data and child links PASS");

const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port], { env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", DRASHX_PUBLIC_METRICS_ENABLED: "0" }, stdio: ["ignore", "ignore", "pipe"] });
let browser, log = ""; app.stderr.on("data", chunk => { log += chunk; });
try {
  let ready = false; for (let i = 0; i < 60 && !ready; i++) { try { ready = (await fetch(root + "/login")).ok; } catch { await sleep(200); } } assert(ready);
  for (let i = 0; i < nested.length; i += 8) await Promise.all(nested.slice(i, i + 8).map(async (path, n) => {
    const response = await fetch(root + path, { headers: n % 2 ? { "user-agent": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" } : {} });
    assert.equal(response.status, 200); complete(path, await response.text(), "served");
  }));
  // An address that does not exist is kept out of search results and never borrows another page's title.
  for (const path of ["/browse/nope", "/browse/tanakh/nope", "/browse/tanakh/torah/nope"]) {
    const html = await (await fetch(root + path)).text();
    assert.match(html, /<meta name="robots" content="noindex"/, path); assert(!facts(html).canonicals.some(link => link.includes("/browse")), path); assert(!facts(html).titles.some(title => seen.has(title)), path);
  }
  console.log(nested.length + " served pages, to people and to Googlebot PASS");
  browser = await chromium.launch({ executablePath: process.env.DRASHX_CHROMIUM_PATH || await bundled.executablePath(), args: process.env.DRASHX_CHROMIUM_PATH ? ["--no-sandbox"] : bundled.args });
  for (const width of [390, 768, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 860 }, serviceWorkers: "block" });
    await context.route("**/*", route => new URL(route.request().url()).origin === root ? route.continue() : route.abort());
    const page = await context.newPage(), errors = []; page.on("pageerror", error => errors.push(error.message));
    const settled = async path => {
      await page.waitForFunction(href => document.querySelector('link[rel="canonical"]')?.href === href, absoluteUrl(path)); await page.waitForTimeout(400);
      assert.deepEqual(await page.locator('link[rel="canonical"]').evaluateAll(all => all.map(link => link.href)), [absoluteUrl(path)], path);
      assert.equal(await page.locator("title").count(), 1); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    };
    for (const path of ["/browse", "/browse/tanakh", "/browse/tanakh/torah/genesis", "/browse/book-of-mormon/alma", "/browse/quran/al-fatiha"]) { await page.goto(root + path); await settled(path); }
    // Moving between pages inside the app replaces the title and address too.
    await page.goto(root + "/browse/tanakh/torah"); await page.getByRole("link", { name: "Genesis", exact: true }).first().click();
    await page.getByRole("heading", { name: "Genesis", exact: true }).waitFor(); await settled("/browse/tanakh/torah/genesis");
    assert.deepEqual(errors, []); await context.close(); console.log(width + "px one canonical after loading and after moving between pages PASS");
  }
  assert.doesNotMatch(log, /encountered (?:uncached|runtime)|NEXT_STATIC_GEN_BAILOUT/, log);
} finally { await browser?.close(); app.kill(); }

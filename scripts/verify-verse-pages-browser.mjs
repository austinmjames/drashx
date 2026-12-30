// Verse pages and the lists that link to verses: no ?v= in the page source, one clean canonical, each edition named,
// and a click still opens the public reader at the verse (#823). Needs a finished build.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const port = process.env.PORT ?? "4409", root = `http://127.0.0.1:${port}`, shots = process.argv[2];
const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port], { stdio: "ignore" });
let browser;
try {
  for (let i = 0; i < 60; i++) { if (await fetch(root + "/browse").then(r => r.ok, () => false)) break; await sleep(500); }
  const site = "https://www.drashx.com";
  for (const [path, canonical] of [["/read/alma/37/6"], ["/read/genesis/1/1"], ["/read/yunus/10/77"], ["/read/psalms/1"], ["/read/yunus/10?v=77", "/read/yunus/10"], ["/read/alma/37?v=6", "/read/alma/37"], ["/research/passages?q=Genesis+1:1", null], ["/research/topics/angels", null]]) {
    const response = await fetch(root + path, { headers: { "user-agent": "Googlebot" } }), html = await response.text(); assert.equal(response.status, 200, path);
    assert(!/href="[^"]*[?&](?:amp;)?v=\d/.test(html), path + " links to no ?v= address");
    if (canonical !== null) assert.deepEqual([...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map(m => m[1]), [site + (canonical ?? path)], path);
    assert(!/English (?:&amp;|&|and) English/.test(html), path);
    console.log(path, "source PASS");
  }
  browser = await chromium.launch({ executablePath: process.env.DRASHX_CHROMIUM_PATH ?? await bundled.executablePath(), headless: true, args: [...bundled.args, "--no-sandbox"] });
  for (const [width, colorScheme] of [[390, "light"], [768, "dark"], [1280, "light"]]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme, deviceScaleFactor: 2 }), page = await context.newPage(), errors = []; page.on("pageerror", error => errors.push(error.message));
    const opens = async (link, id, url) => {
      await link.click(); await page.waitForURL(value => value.pathname + value.search === url); const verse = page.locator(`[id="${id}"]`); await verse.waitFor(); await sleep(500);
      for (let i = 0; !(await verse.evaluate(element => { const box = element.getBoundingClientRect(); return box.height > 0 && box.top > 0 && box.top < innerHeight; })); i++) { assert(i < 30, `${width} ${url} opens at the verse`); await sleep(200); }
    };
    await page.goto(root + "/read/genesis/1/1"); assert.equal(await page.locator("main figure").count(), 2, "Hebrew beside English");
    await page.goto(root + "/read/alma/37/6"); assert.deepEqual(await page.locator("main figcaption").allTextContents(), ["English · 1830 edition", "English · 1920 edition"]);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    if (shots) await page.screenshot({ path: `${shots}/verse-page-${width}.png` });
    const chapter = page.getByRole("link", { name: "Read the full chapter" }); assert((await chapter.boundingBox()).height >= 44); await opens(chapter, "Alma.37.6", "/read/alma/37?v=6&resume=0");
    await page.goto(root + "/research/topics/angels"); const first = page.getByRole("main").locator('a[href*="#verse-number-"]').first(), href = await first.getAttribute("href");
    await first.click(); await page.waitForURL(value => value.pathname === href.split("#")[0] && value.searchParams.get("v")?.split("-")[0] === href.split("#verse-number-")[1]);
    assert.deepEqual(errors, [], width + " no page errors"); await context.close(); console.log(`${width}px ${colorScheme} PASS`);
  }
} finally { await browser?.close(); app.kill(); }

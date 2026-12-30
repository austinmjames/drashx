// Run against a finished optimized build. Keep dense chapter grids as real
// hyperlinks, but don't request chapters that the reader never chooses.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import { traditionPathForBook } from "../lib/tradition-browse.ts";

const root = "http://127.0.0.1:4568";
const api = createServer((req, res) => res.writeHead(200, {"Content-Type": "application/json"}).end("[]"));
api.listen(4567, "127.0.0.1"); await once(api, "listening");
const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "4568"], {
  env: {...process.env, NEXT_TELEMETRY_DISABLED: "1", DRASHX_PUBLIC_METRICS_ENABLED: "0", NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:4567", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fixture"},
  stdio: ["ignore", "inherit", "inherit"],
});
let browser;
try {
  for (let i = 0; ; i++) {
    if (await fetch(root + "/browse").then(r => r.ok, () => false)) break;
    assert(i < 80, "optimized server starts"); await sleep(250);
  }
  browser = await chromium.launch({executablePath: await bundled.executablePath(), args: bundled.args});
  for (const width of [390, 1280]) {
    const mobile = width < 768;
    const cases = [
      { path: "/browse/tanakh/ketuvim/psalms", book: "psalms", count: 150, chapter: 25 },
      { path: "/browse/tanakh/torah/genesis", book: "genesis", count: 50, chapter: 12 },
      { path: "/browse/" + traditionPathForBook("christianity", "genesis").join("/"), book: "genesis", count: 50, chapter: 12 },
    ];
    for (const {path, book, count, chapter} of cases) {
      const context = await browser.newContext({viewport:{width,height:844},isMobile:mobile,hasTouch:mobile,serviceWorkers:"block"});
      await context.route("**/*", r => new URL(r.request().url()).origin === root ? r.continue() : r.abort());
      const page = await context.newPage();
      const requests = [], errors = [];
      page.on("pageerror", e => errors.push(e.message));
      page.on("request", request => {
        const url = new URL(request.url());
        if (url.origin === root && new RegExp("^/read/" + book + "/[0-9]+$").test(url.pathname)) requests.push(url.pathname);
      });
      await page.goto(root + path, {waitUntil:"load"});
      const chapters = page.getByRole("list", {name:"Chapters", exact:true});
      const links = chapters.getByRole("link");
      assert.equal(await links.count(), count);
      await sleep(4500);
      const target = links.nth(chapter-1), href = "/read/" + book + "/" + chapter;
      assert.equal(await target.getAttribute("href"), href);
      await target.scrollIntoViewIfNeeded();
      if (!mobile) await target.hover();
      await sleep(3500);
      assert.deepEqual(requests, [], width + "px " + path + " no speculative chapter fetch on initial view, scroll or hover");
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      const start = Date.now();
      if (mobile) await target.tap(); else { await target.focus(); await target.press("Enter"); }
      await page.waitForURL(root + href);
      await page.locator('[data-dx-public-reader] [data-studio-verse-card]').first().waitFor({state:"attached"});
      assert(requests.includes(href), "chapter fetched after explicit navigation");
      assert(requests.every(request => request === href), "only the chosen chapter was requested");
      assert.deepEqual(errors, []);
      console.log(JSON.stringify({width,path,chapters:count,beforeSelection:0,selected:href,requestsAfterSelection:requests.length,localNavigationMs:Date.now()-start}));
      await context.close();
    }
  }
} finally { await browser?.close(); next.kill(); api.close(); }

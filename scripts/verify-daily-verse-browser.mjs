import assert from "node:assert/strict";
import chromiumBinary from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const base = process.env.DRASHX_TEST_URL ?? "http://127.0.0.1:31993";
assert.match(base, /^http:\/\/127\.0\.0\.1:\d+$/, "Only a local fixture may be used");
const root = "/browse/verse-of-the-day";
const today = new Date().toISOString().slice(0, 10);
const dated = root + "/" + today;
const browser = await chromium.launch({ executablePath: await chromiumBinary.executablePath(), args: chromiumBinary.args });
try {
  for (const [width, colorScheme, shareMode] of [
    [320,"light","native"], [390,"dark","copy"], [768,"light","manual"], [1280,"dark","abort"],
  ]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme, isMobile:width<768, hasTouch:width<768, serviceWorkers:"block" });
    await context.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
    await context.addInitScript(mode => {
      window.qaShared = [];
      window.qaCopied = [];
      Object.defineProperty(navigator, "share", {
        configurable: true,
        value: mode === "native" ? async data => { window.qaShared.push(data); }
          : mode === "abort" ? async () => { throw new DOMException("Aborted", "AbortError"); }
          : undefined,
      });
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: async text => {
          if (mode === "manual") throw new Error("Permission denied");
          window.qaCopied.push(text);
        } },
      });
    }, shareMode);
    const page = await context.newPage();
    await page.goto(base + "/browse");
    const discovery = page.getByRole("link", {name:"Verse of the day", exact:true});
    assert.ok((await discovery.boundingBox()).height >= 44);
    await discovery.focus();
    await page.keyboard.press("Enter");
    await page.waitForURL(base + root);
    await page.getByRole("heading",{name:"Verse of the day",exact:true}).waitFor();
    const original = page.locator("blockquote[lang=he],blockquote[lang=grc]");
    const english = page.locator("blockquote[lang=en]");
    assert.ok((await original.textContent()).trim());
    assert.ok((await english.textContent()).trim());
    assert.equal(await original.getAttribute("dir"), await original.getAttribute("lang") === "he" ? "rtl" : "ltr");
    assert.equal(await page.locator("time").getAttribute("datetime"), today);
    const chapter = page.getByRole("link", { name: "Read the full chapter" });
    const href = await chapter.getAttribute("href");
    assert.match(href, /^\/read\/[a-z0-9-]+\/\d+\?v=\d+#/);
    assert.ok((await chapter.boundingBox()).height >= 44);
    const share = page.getByRole("button", {name:"Share verse"});
    assert.ok((await share.boundingBox()).height >= 44);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await share.focus();
    await page.keyboard.press("Enter");
    if (shareMode === "native") {
      await page.waitForFunction(() => window.qaShared.length === 1);
      assert.deepEqual(await page.evaluate(() => window.qaShared), [{url:"https://www.drashx.com"+dated}]);
    } else if (shareMode === "copy") {
      await page.getByText("Verse link copied.", {exact:true}).waitFor();
      assert.deepEqual(await page.evaluate(() => window.qaCopied), ["https://www.drashx.com"+dated]);
    } else if (shareMode === "manual") {
      const field = page.getByRole("textbox",{name:"Verse link"});
      await field.waitFor();
      assert.equal(await field.inputValue(), "https://www.drashx.com"+dated);
      await page.waitForFunction(() => document.activeElement?.tagName === "INPUT");
    } else {
      assert.deepEqual(await page.evaluate(() => window.qaCopied), []);
      assert.equal(await page.getByRole("textbox",{name:"Verse link"}).count(), 0);
    }
    const before = [await original.textContent(),await english.textContent()];
    const response = await page.goto(base + dated);
    assert.equal(response.status(), 200);
    assert.deepEqual([await original.textContent(),await english.textContent()], before);
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"),"https://www.drashx.com"+dated);
    assert.match(await page.locator('meta[name="robots"]').getAttribute("content"),/noindex/);
    assert.match(await page.locator('meta[property="og:image"]').getAttribute("content"),/\/share\/[a-z0-9-]+\/\d+\/\d+\/card\.png$/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if(width === 1280) {
      await page.emulateMedia({forcedColors:"active",reducedMotion:"reduce"});
      await page.getByRole("button",{name:"Share verse"}).focus();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    if (width === 390) {
      await page.getByRole("link",{name:"Read the full chapter"}).click();
      await page.waitForURL(base + href);
      assert.equal(new URL(page.url()).hash, new URL(base+href).hash);
    }
    await context.close();
  }
  for (const invalidDate of ["2027-02-30", "9999-01-01"]) {
    const invalid = await fetch(base + root + "/" + invalidDate);
    const html = await invalid.text();
    // The shared Next.js streaming shell can send 200 before notFound().
    // In both cases the branded missing page is noindex and no verse leaks.
    assert.ok([200,404].includes(invalid.status));
    assert.match(html, /Page not found/);
    assert.match(html, /<meta[^>]*name="robots"[^>]*content="noindex"/);
    assert.doesNotMatch(html, /<blockquote[^>]*>/);
  }
  const sitemap = await (await fetch(base + "/sitemap-pages.xml")).text();
  assert.ok(sitemap.includes("https://www.drashx.com"+root+"</loc>"));
  assert.ok(!sitemap.includes("https://www.drashx.com"+dated));
  console.log("Actual Daily Verse browser: Browse discovery, exact dated share, four viewport/theme and share modes, keyboard/forced colors, chapter navigation, metadata and invalid date checks passed.");
} finally { await browser.close(); }

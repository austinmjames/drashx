// Run against a production-mode local server without private fixture data.
import assert from "node:assert/strict";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const base = process.env.DRASHX_TEST_URL ?? "http://127.0.0.1:3218";
const fixtures = [
  ["/read/genesis/1", null, "/read/genesis/2"],
  ["/read/genesis/50?v=2", "/read/genesis/49", "/read/exodus/1"],
  ["/read/exodus/1", "/read/genesis/50", "/read/exodus/2"],
  ["/read/revelation/22", "/read/revelation/21", null],
];

for (const [path, prev, next] of fixtures) {
  const response = await fetch(base + path, { headers: { "user-agent": "Googlebot" } });
  assert.equal(response.status, 200, path);
  const html = await response.text();
  const nav = html.match(/<nav\b[^>]*aria-label="Chapters around [^"]+"[^>]*>[\s\S]*?<\/nav>/)?.[0];
  assert.ok(nav, `Missing chapter navigation in server HTML for ${path}`);
  for (const [rel, href] of [["prev", prev], ["next", next]]) {
    const anchor = nav.match(new RegExp(`<a\\b[^>]*\\brel="${rel}"[^>]*>`))?.[0];
    if (!href) assert.equal(anchor, undefined);
    else assert.ok(anchor?.includes(`href="${href}"`), `${path} ${rel}: ${anchor}`);
  }
}

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? (await bundled.executablePath()),
  args: bundled.args,
});
try {
  for (const [width, javaScriptEnabled] of [[320, true], [390, true], [1280, true]]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: width < 768, isMobile: width < 768, javaScriptEnabled });
    const page = await context.newPage();
    await page.goto(base + "/read/genesis/50");
    const nav = page.getByRole("navigation", { name: "Chapters around Genesis 50" });
    const prev = nav.getByRole("link", { name: "Previous chapter: Genesis 49", exact: true });
    const next = nav.getByRole("link", { name: "Next chapter: Exodus 1", exact: true });
    await prev.focus();
    await page.keyboard.press("Tab");
    assert.equal(await next.evaluate(link => link === document.activeElement), true);
    for (const element of [prev, next]) {
      const box = await element.boundingBox();
      assert.ok(box && box.width >= 44 && box.height >= 44 && box.x >= 0 && box.x + box.width <= width, JSON.stringify(box));
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.keyboard.press("Enter");
    await page.getByRole("heading", { name: "Exodus 1", exact: true }).waitFor();
    assert.equal(new URL(page.url()).pathname, "/read/exodus/1");
    await context.close();
  }
} finally {
  await browser.close();
}
console.log("Crawlable chapter links: raw HTML, canon boundaries, keyboard and responsive targets passed.");

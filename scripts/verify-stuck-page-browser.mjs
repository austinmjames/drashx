/** A page that never arrives offers Try again, which opens it with a full load (#446).
 * Needs a running production build: DRASHX_TEST_URL. No account and no hosted data. */
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const base = process.env.DRASHX_TEST_URL ?? "http://127.0.0.1:3219", shots = process.env.DRASHX_SHOTS;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? "/opt/pw-browsers/chromium", args: ["--no-sandbox"] });
try {
  for (const width of [320, 390, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, hasTouch: width < 768, colorScheme: width === 390 ? "dark" : "light", serviceWorkers: "block" });
    const page = await context.newPage(); page.setDefaultTimeout(15000);
    await page.clock.install();
    await page.goto(base + "/browse"); await page.locator("main:visible h1").first().waitFor(); await page.clock.runFor(1500);
    let stalled = 0;
    // The router's requests never answer. A document request still does.
    await page.route("**/read/genesis/2**", route => { if (route.request().resourceType() === "document") return route.continue(); stalled++; });
    const search = page.getByRole("searchbox").or(page.getByRole("combobox", { name: /Search/ })).first();
    await search.fill("Genesis 2"); await page.clock.runFor(600); await search.press("Enter"); await page.clock.runFor(1000);
    assert(stalled > 0, "the page was asked for");
    assert.equal(await page.locator("[data-action-toast]").count(), 0, "no notice while the wait is ordinary");
    await page.clock.runFor(46000);
    const notice = page.locator("[data-action-toast]"); await notice.getByText("This page is taking longer than expected.").waitFor();
    const retry = notice.getByRole("button", { name: "Try again" }), box = await retry.boundingBox();
    assert(box.height >= 44 && box.width >= 44, "a 44px target"); assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    if (shots) await page.screenshot({ path: `${shots}/stuck-${width}.png` });
    const opened = page.waitForRequest(request => request.resourceType() === "document" && request.url().includes("/read/genesis/2"));
    await retry.click(); await opened; await page.waitForURL("**/read/genesis/2**"); await page.locator("main:visible h1").first().waitFor();
    await context.close(); console.log(width, "stuck page, notice, Try again opens it PASS");
  }
} finally { await browser.close(); }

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
  // The offer belongs to the page it was asked from (#969): anything newer withdraws it.
  for (const [width, colorScheme] of [[390, "dark"], [1280, "light"]]) for (const then of ["another page opens", "another page is on its way", "Back", "a late arrival"]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, hasTouch: width < 768, colorScheme, serviceWorkers: "block" });
    const page = await context.newPage(); page.setDefaultTimeout(15000); await page.clock.install();
    if (then === "Back") { await page.goto(base + "/read/genesis/1"); await page.locator("main:visible h1").first().waitFor(); }
    await page.goto(base + "/browse"); await page.locator("main:visible h1").first().waitFor(); await page.clock.runFor(1500);
    const held = [], documents = [];
    page.on("request", request => { if (request.resourceType() === "document") documents.push(request.url()); });
    const hold = route => { if (route.request().resourceType() === "document") return route.continue(); held.push(route); };
    await page.route("**/read/genesis/2**", hold);
    const search = page.getByRole("searchbox").or(page.getByRole("combobox", { name: /Search/ })).first();
    const ask = async words => { await search.fill(words); await page.clock.runFor(600); await search.press("Enter"); await page.clock.runFor(300); };
    const notice = page.locator("[data-action-toast]"), gone = async () => { for (let i = 0; i < 60 && await notice.count(); i++) await page.clock.runFor(250); assert.equal(await notice.count(), 0, `${then}: the old Try again is withdrawn`); };
    await ask("Genesis 2"); await page.clock.runFor(46000); await notice.getByRole("button", { name: "Try again" }).waitFor();
    if (then === "another page opens") {
      await ask("Genesis 3"); await page.waitForURL("**/read/genesis/3**"); await gone(); await page.locator("main:visible h1").first().waitFor();
    } else if (then === "another page is on its way") {
      await page.route("**/read/genesis/3**", hold); await ask("Genesis 3"); await gone(); assert(page.url().endsWith("/browse"), "still on the first page");
      // The newer opening gets its own offer, for its own page.
      await page.clock.runFor(46000); const opened = page.waitForRequest(request => request.resourceType() === "document");
      await notice.getByRole("button", { name: "Try again" }).click(); assert((await opened).url().includes("/read/genesis/3")); documents.length = 0;
    } else if (then === "Back") { documents.length = 0; await page.goBack(); await gone(); await page.clock.runFor(2000); assert.equal(await notice.count(), 0); documents.length = 0; }
    else { for (const route of held.splice(0)) await route.continue().catch(() => {}); await page.waitForURL("**/read/genesis/2**"); await gone(); }
    assert(!documents.some(url => url.includes("/read/genesis/2")), "nothing reopens the first page");
    await context.close(); console.log(width, `stuck page, then ${then}: old offer withdrawn PASS`);
  }
} finally { await browser.close(); }

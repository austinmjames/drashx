// Weights, money and calendar in a real browser. Needs a built site on SITE (default http://127.0.0.1:3219).
import assert from "node:assert/strict";
import { join } from "node:path";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";
const site = process.env.SITE ?? "http://127.0.0.1:3219", shots = process.env.DRASHX_SHOTS;
const browser = await chromium.launch({ executablePath: await bundled.executablePath(), args: bundled.args });
try {
  for (const [width, theme] of [[320, "light"], [390, "dark"], [768, "light"], [1280, "light"]]) {
    const context = await browser.newContext({ viewport: { width, height: 850 }, hasTouch: width < 768, colorScheme: theme, reducedMotion: "reduce", serviceWorkers: "block" });
    await context.route("**/*", route => new URL(route.request().url()).origin === new URL(site).origin ? route.continue() : route.abort());
    const page = await context.newPage(), faults = [];
    page.setDefaultTimeout(15000); page.on("pageerror", error => faults.push(error.message));
    const shot = name => shots ? page.screenshot({ path: join(shots, `measures-${name}-${width}.png`) }) : undefined;
    const fits = async () => assert(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${page.url()} overflows at ${width}`);
    const main = page.locator("main:visible");
    await page.goto(`${site}/research/measures`);
    await main.locator("[data-measure-group]").first().waitFor();
    await page.waitForTimeout(700);
    assert.equal(await main.locator("[data-measure-group]").count(), 7);
    assert.equal(await main.locator("[data-measure-row]").count(), 79);
    const group = main.locator('[data-measure-group="weights"] summary');
    assert((await group.boundingBox()).height >= 44);
    await group.press("Enter");
    const row = main.locator('[data-measure-row="shekel"]');
    assert((await row.boundingBox()).height >= 44);
    await fits(); await shot("list");
    await row.click();
    await main.getByRole("heading", { name: "Shekel", exact: true, level: 1 }).waitFor();
    assert.equal(await main.locator('bdi[lang="he"][dir="rtl"]').first().textContent(), "שֶׁקֶל");
    assert.equal(await main.getByRole("list", { name: "Passages for Shekel" }).getByRole("listitem").count(), 4);
    await fits(); await shot("entry");
    await main.getByRole("link", { name: "Back to Weights, money and calendar" }).click();
    await main.locator('[data-measure-group="weights"][open]').waitFor();
    // A name shared by several units lists all of them.
    await page.goto(`${site}/research/measures?q=pound`);
    await main.locator("p[role=status]").waitFor();
    for (const id of ["litra", "mina", "mina-money"]) await main.locator(`[data-measure-row="${id}"]`).waitFor();
    await fits(); await shot("search");
    await page.goto(`${site}/research/measures?q=zzzz`);
    assert.match(await main.locator("p[role=status]").textContent(), /No matching entry/);
    // Every work's passages open, including the Quran and the Book of Mormon.
    for (const [id, count] of [["dinar", 1], ["nephite-silver", 2], ["shavuot", 3], ["denarius", 4]]) {
      await page.goto(`${site}/research/measures/${id}`);
      await main.getByRole("heading", { name: "Passages", exact: true }).waitFor();
      assert.equal(await main.getByRole("list", { name: /^Passages for/ }).getByRole("listitem").count(), count, id);
      await fits();
    }
    await shot("long");
    // US and British figures on their own lines, and a drawing to scale. A coin has a plain sign and no claim about its look.
    const line = async name => (await main.locator("dl div").filter({ has: page.locator("dt", { hasText: new RegExp(`^${name}$`) }) }).locator("dd").allTextContents()).join();
    await page.goto(`${site}/research/measures/bath`);
    await main.getByText("To scale, beside a person 170 cm (5 ft 7 in) tall. The vessel is only an example.").waitFor();
    assert.equal(await line("US"), "5.5–11 US liquid gallons"); assert.equal(await line("UK and metric"), "21–40 L, or 4.6–8.8 imperial gallons"); assert.equal(await line("Size"), "");
    assert.equal(await main.locator("figure [data-vessel]").getAttribute("data-vessel"), "56");
    await fits(); await shot("bath");
    await page.goto(`${site}/research/measures/cubit`); await main.getByText("From the elbow to the fingertip.").waitFor();
    assert.equal(await main.locator("figure [data-extent]").getAttribute("data-extent"), "500"); await fits(); await shot("cubit");
    await page.goto(`${site}/research/measures/kesitah`); await main.getByRole("heading", { name: "Passages", exact: true }).waitFor();
    assert.equal(await main.locator("figure").count(), 0); assert.equal(await line("US"), ""); assert.equal(await line("Size"), "Not known");
    assert.equal((await page.goto(`${site}/research/measures/not-a-unit`)) !== null, true);
    await main.getByText(/not found|unavailable|find/i).first().waitFor();
    assert.deepEqual(faults, []);
    await context.close();
  }
  console.log("PASS ancient measures in the browser");
} finally { await browser.close(); }

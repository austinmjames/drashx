// Compare translations: choose versions, change chapter, share the address, and read it on a phone (#170). Needs a finished build.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const port = process.env.DRASHX_TEST_PORT ?? "4593", root = "http://127.0.0.1:" + port, shots = process.env.DRASHX_SHOT_DIR;
const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port], { env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", DRASHX_PUBLIC_METRICS_ENABLED: "0" }, stdio: ["ignore", "ignore", "pipe"] });
let browser, log = ""; app.stderr.on("data", chunk => { log += chunk; });
try {
  for (let i = 0; ; i++) { try { if ((await fetch(root + "/browse")).ok) break; } catch {} assert(i < 60, "server starts\n" + log); await sleep(250); }
  const html = await (await fetch(root + "/research/translations?at=john+3:16")).text();
  assert(html.includes("For God so loved the world, that he gave his only") && /name="robots" content="noindex/.test(html), "both English texts are in the first response, and the page stays out of search results");
  browser = await chromium.launch({ args: bundled.args, executablePath: process.env.DRASHX_CHROMIUM_PATH || await bundled.executablePath(), headless: true });
  for (const [width, dark] of [[390, false], [768, true], [1280, false]]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: dark ? "dark" : "light", deviceScaleFactor: 2, hasTouch: width < 1024 }), errors = []; page.on("pageerror", error => errors.push(error.message));
    const fits = async what => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${what} fits ${width}`);
    const query = () => new URL(page.url()).searchParams, main = page.getByRole("main");
    // From a verse page to that verse, lined up.
    await page.goto(root + "/read/john/3/16"); await page.getByRole("link", { name: "Compare translations" }).click();
    await page.getByRole("heading", { level: 1, name: "Compare translations" }).waitFor(); const verse = main.locator('[data-verse="16"]'); await verse.waitFor();
    assert.equal(await verse.getAttribute("aria-current"), "true"); await page.waitForFunction(() => { const box = document.querySelector('[data-verse="16"]').getBoundingClientRect(); return box.top > 0 && box.bottom < innerHeight; });
    assert.equal(await verse.locator('p[lang="en"]').count(), 2); await fits("two versions");
    const pill = name => main.getByRole("group", { name: "Versions, up to 4" }).getByRole("button", { name, exact: true });
    assert((await pill("ASV 1901").boundingBox()).height >= 44); assert.equal(await pill("ASV 1901").getAttribute("aria-pressed"), "true");
    // Two is the least: turning one off does nothing.
    await pill("ASV 1901").click({ force: true }); assert.equal(await pill("ASV 1901").getAttribute("aria-pressed"), "true");
    // Keyboard, a language that loads on its own, and a right-to-left text.
    await pill("Greek").focus(); await page.keyboard.press("Space"); await verse.locator('p[lang="grc"]').waitFor();
    await pill("العربية").click(); await verse.locator('p[lang="ar"][dir="rtl"]').waitFor(); await fits("four versions");
    await pill("Deutsch").click({ force: true }); assert.equal(await pill("Deutsch").getAttribute("aria-pressed"), "false", "four is the most");
    await page.waitForURL(url => url.searchParams.get("with") === "original,translation,asv,van-dyck"); assert.equal(query().get("at"), "john 3:16");
    // Every version of a verse starts on one line where there are columns, and stacks where there are not.
    const tops = await verse.locator("p[lang]").evaluateAll(nodes => nodes.map(node => Math.round(node.closest("div").getBoundingClientRect().top)));
    assert.equal(new Set(tops).size, width >= 1024 ? 1 : 4, tops.join());
    if (shots) { await page.evaluate(() => scrollTo(0, 0)); await page.screenshot({ path: `${shots}/compare-translations-${width}.png` }); }
    if (width >= 1024) { await page.evaluate(() => scrollTo(0, 2500)); await sleep(100); const [bar, names] = await page.evaluate(() => [document.querySelector("header").getBoundingClientRect().bottom, document.querySelector("section > [aria-hidden]").getBoundingClientRect().top]); assert(names >= bar - 1 && names < bar + 40, `version names stay in view: ${names} under ${bar}`); }
    // The address alone brings it back.
    await page.reload(); await verse.locator('p[lang="ar"]').waitFor();
    // Another chapter and another passage keep the versions.
    await page.getByRole("link", { name: "Next chapter" }).click(); await page.waitForURL(url => url.searchParams.get("at") === "john 4"); assert.equal(query().get("with"), "original,translation,asv,van-dyck");
    await main.locator('[data-verse="54"]').waitFor();
    const field = page.getByRole("textbox", { name: "Passage" }); await field.fill("Psalm 3"); await field.press("Enter"); await main.locator('[data-verse="9"] p[lang="he"][dir="rtl"]').waitFor();
    await main.locator('[data-verse="2"]').getByText("No match in this version").first().waitFor(); await fits("a psalm");
    await field.fill("not a book"); await field.press("Enter"); await page.getByText("Enter a passage, such as Genesis 1.").waitFor(); assert.equal(await field.inputValue(), "not a book");
    // A book with one translation, and one with a single version.
    await page.goto(root + "/research/translations?at=al-fatiha+1"); await main.locator('[data-verse="1"] p[lang="ar"]').waitFor(); assert.equal(await main.getByRole("group", { name: "Versions, up to 4" }).count(), 0); await page.getByText("CC BY-ND 4.0").first().waitFor();
    await page.goto(root + "/research/translations?at=1+nephi+1"); await page.getByText("The library has one version of this book.").waitFor(); await fits("one version");
    // A version that cannot be loaded says so and can be asked for again.
    let down = true; await page.route("**/editions/luther-1912", route => down ? route.fulfill({ status: 503, body: "" }) : route.continue());
    await page.goto(root + "/research/translations?at=ruth+1&with=translation,luther-1912"); const failed = page.getByText("could not be loaded"); await failed.waitFor(); down = false;
    await page.getByRole("button", { name: /try again/i }).click(); await main.locator('[data-verse="1"] p[lang="de"]').waitFor(); assert.equal(await failed.count(), 0);
    assert.deepEqual(errors, []); await page.close(); console.log(`${width}px ${dark ? "dark" : "light"} PASS`);
  }
} finally { await browser?.close(); app.kill(); }

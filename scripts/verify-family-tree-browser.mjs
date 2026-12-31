// The optimized public family tree, as a local guest, with no outside requests.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync } from "node:fs";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const port = Number(process.env.DRASHX_TEST_PORT || 4467), base = `http://127.0.0.1:${port}`, route = "/research/family-tree", shots = process.env.DRASHX_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(port)], { env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", DRASHX_PUBLIC_METRICS_ENABLED: "0" }, stdio: "inherit" });
let browser;
const widths = process.env.DRASHX_TEST_WIDTH ? [Number(process.env.DRASHX_TEST_WIDTH)] : [320, 390, 768, 1280];
try {
  let running = false;
  for (let i = 0; i < 200 && !running; i++) { try { running = (await fetch(base + route)).ok; } catch { /* starting */ } if (!running) await new Promise(done => setTimeout(done, 150)); }
  assert.ok(running, "the page answers");
  browser = await chromium.launch({ executablePath: process.env.DRASHX_CHROMIUM_PATH || await bundled.executablePath(), args: [...bundled.args, ...(process.env.DRASHX_TEST_DISABLE_GPU === "1" ? ["--disable-gpu"] : [])] });
  for (const width of widths) {
    const scheme = width === 390 || width === 1280 ? "dark" : "light";
    const context = await browser.newContext({ viewport: { width, height: 850 }, isMobile: width < 768, hasTouch: width < 768, colorScheme: scheme, deviceScaleFactor: shots ? 2 : 1 }), page = await context.newPage(), errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/*", request => new URL(request.request().url()).origin === base ? request.continue() : request.abort());
    const visible = locator => locator.filter({ visible: true }).first(), tree = () => visible(page.locator("[data-family-tree]"));
    const at = name => tree().getByRole("heading", { name, level: 2, exact: true }).waitFor(), row = name => tree().getByRole("region", { name, exact: true });
    const go = async link => width < 768 ? link.tap() : (await link.focus(), link.press("Enter"));
    const wide = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `no sideways scroll at ${width}`);
    const shot = async name => { if (shots) { await page.evaluate(() => scrollTo(0, 0)); await page.screenshot({ path: `${shots}/family-${name}-${width}.png` }); } };

    // Adam comes first, and a child opens in place.
    await page.goto(base + route); await at("Adam"); await wide();
    assert.equal(await row("Parents").count(), 0);
    await go(row("Children").getByRole("link", { name: /^Seth/ })); await at("Seth"); assert.match(page.url(), /\?person=person|\?person=[0-9a-f]{24}$/);
    assert.ok(await row("Parents").getByRole("link", { name: /^Adam/ }).isVisible() && await row("Parents").getByRole("link", { name: /^Eve/ }).isVisible());
    // Brothers and sisters stay folded until asked for.
    assert.equal(await tree().getByRole("link", { name: /^Abel/ }).isVisible(), false);
    await tree().getByText(/^Brothers and sisters · \d+$/).click(); await tree().getByRole("link", { name: /^Abel/ }).waitFor();

    // Search tells namesakes apart; the line back to Adam folds and opens.
    const box = visible(page.getByRole("searchbox", { name: "Find a person" })); await box.fill("david"); await box.press("Enter");
    const found = visible(page.getByRole("region", { name: "People found" })); await go(found.getByRole("link", { name: /^David\s*son of Jesse/ })); await at("David");
    const line = visible(page.getByRole("navigation", { name: "From Adam to David" })); assert.equal(await line.getByRole("link", { name: "Noah", exact: true }).count(), 0); await shot("david"); await wide();
    await line.getByRole("button", { name: /^Show \d+ more generations$/ }).click(); await line.getByRole("link", { name: "Noah", exact: true }).waitFor(); await wide();
    assert.equal(await row("Children").getByRole("link").count(), 12); await tree().getByText(/^\d+ more$/).click(); assert.ok(await row("Children").getByRole("link").count() > 12); await wide();
// Set DRASHX_AXE_PATH to a local axe.min.js to check accessibility too. The phone bar floats over cards at the fold, so target size is measured apart.
    if (process.env.DRASHX_AXE_PATH) { await page.addScriptTag({ path: process.env.DRASHX_AXE_PATH }); assert.deepEqual(await page.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"], rules: { "target-size": { enabled: false } } })).violations.map(item => [item.id, item.nodes[0].html])), []); }

    assert.ok(await tree().locator("a:visible, button:visible, summary:visible").evaluateAll(list => list.every(item => item.getBoundingClientRect().height >= 43.5)), "44px targets");

    // The sources open over the page, link to the reader, and give focus back.
    const sources = tree().getByRole("button", { name: "Sources for David" }); await go(sources);
    const dialog = page.getByRole("dialog", { name: "David" }); await dialog.getByText("Jesse, father of David", { exact: true }).waitFor(); assert.match(await dialog.getByRole("link").first().getAttribute("href"), /^\/read\/[a-z0-9-]+\/\d+\?v=\d+&resume=0$/);
    await page.keyboard.press("Escape"); await dialog.waitFor({ state: "detached" }); await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "Sources for David");

    // Differing accounts stand beside each other.
    const abraham = tree().getByRole("link", { name: /^Abraham/ });
    await go(visible(page.getByRole("navigation", { name: "From Adam to David" })).getByRole("link", { name: "Abraham", exact: true })); await at("Abraham"); assert.equal(await abraham.count(), 0);
    assert.ok(await row("Parents").getByRole("link", { name: /^Terah/ }).isVisible()); assert.match(await row("Parents").getByRole("link", { name: /^Azar/ }).innerText(), /another account/);
    await go(tree().getByRole("button", { name: "Sources for Abraham" })); const accounts = page.getByRole("dialog", { name: "Abraham" }); await accounts.getByText("The Quran names Abraham’s father Azar. Genesis names him Terah.").waitFor();
    assert.equal(await accounts.getByRole("link", { name: "Quran 6:74" }).count(), 1); await shot("accounts"); await wide(); await page.keyboard.press("Escape"); await accounts.waitFor({ state: "detached" });

    // The filter counts who it hides and never joins over them.
    const chips = visible(page.getByRole("navigation", { name: "Named in" })); await go(chips.getByRole("link", { name: "Quran", exact: true })); await page.waitForURL(/in=quran/);
    await row("Parents").getByText("1 hidden by filter").waitFor(); assert.equal(await row("Parents").getByRole("link", { name: /^Terah/ }).count(), 0); assert.ok(await row("Children").getByRole("link", { name: /^Isaac/ }).isVisible());
    assert.match(await visible(page.getByRole("navigation", { name: "From Adam to Abraham" })).innerText(), /hidden by filter/); await shot("filter"); await wide();
    await go(visible(page.getByRole("navigation", { name: "Named in" })).getByRole("link", { name: "All texts" })); await page.waitForURL(url => !url.search.includes("in="));

    // A brother and sister stand without an invented father (AUS-271).
    await page.goto(`${base}${route}?q=martha`); await go(visible(page.getByRole("region", { name: "People found" })).getByRole("link", { name: /^Martha/ })); await at("Martha"); assert.equal(await row("Parents").count(), 0); assert.equal(await tree().getByText("No family is written for this person.").count(), 0);
    await tree().getByText("Brothers and sisters · 2").click(); await tree().getByRole("link", { name: /^Lazarus/ }).waitFor(); await go(tree().getByRole("button", { name: "Sources for Martha" })); const kin = page.getByRole("dialog", { name: "Martha" }); await kin.getByText("Mary, sister of Martha", { exact: true }).waitFor(); await wide(); await page.keyboard.press("Escape"); await kin.waitFor({ state: "detached" });
    // Unnamed generations stay unnamed.
    await page.goto(`${base}${route}?person=lehi`); await at("Lehi"); assert.match(await row("Parents").getByRole("link", { name: /^Manasseh/ }).innerText(), /ancestor/); await visible(page.getByText("unnamed generations")).waitFor(); await shot("lehi"); await wide();
    // The timeline puts people in the source's periods, outlines one line, and keeps the unlinked apart.
    await page.goto(base + route); await at("Adam"); await go(visible(page.getByRole("navigation", { name: "View" })).getByRole("link", { name: "Timeline", exact: true })); await page.waitForURL(/view=timeline/);
    const periods = () => visible(page.locator("[data-family-timeline]")), period = name => periods().getByRole("region", { name, exact: true });
    await period("United monarchy").getByRole("link", { name: /^David/ }).waitFor(); await go(period("United monarchy").getByRole("link", { name: /^David/ })); await periods().getByText(/^The line to David is outlined\./).waitFor();
    assert.ok(await period("Before the Flood").getByRole("link", { name: /^Noah/ }).isVisible() && await period("Patriarchs").getByRole("link", { name: /^Abraham/ }).isVisible()); await shot("timeline"); await wide();
    assert.equal(await period("Divided monarchy").getByRole("link", { name: /^Elijah/ }).isVisible(), false); await period("Divided monarchy").getByText(/^Unlinked in this period · \d+$/).click(); await period("Divided monarchy").getByRole("link", { name: /^Elijah/ }).waitFor(); await wide();
    await go(period("Divided monarchy").getByRole("link", { name: /^All [\d,]+/ })); await visible(page.getByRole("heading", { name: "Divided monarchy", exact: true })).waitFor(); await visible(page.getByText(/^1 of \d+$/)).waitFor(); await wide();
    await go(visible(page.getByRole("navigation", { name: "Pages" })).getByRole("link", { name: "Next" })); await visible(page.getByText(/^2 of \d+$/)).waitFor(); await go(visible(page.getByRole("link", { name: "All periods" }))); await periods().waitFor();
    await go(visible(page.getByRole("navigation", { name: "View" })).getByRole("link", { name: "Tree", exact: true })); await at("David");
    // A person with no line, one who is not here, and the way in from the encyclopedia.
    await page.goto(`${base}${route}?person=ffffffffffffffffffffffff`); await visible(page.getByText("This person is not in the family tree.")).waitFor();
    await page.goto(`${base}${route}?q=zzzz`); await visible(page.getByText("No one by that name is here.")).waitFor();
    await page.goto(`${base}/research/people-places/person-42c0816cb677d54705de1670`); await go(visible(page.getByRole("link", { name: "Family tree", exact: true }))); await at("Shem");
    await page.goto(`${base}/research/people-places/place-7734ef73f2aa1bc1e1475aa8`); await page.getByRole("heading", { name: "Capernaum", exact: true }).waitFor(); assert.equal(await page.getByRole("link", { name: "Family tree", exact: true }).count(), 0);
    assert.deepEqual(errors, []); console.log(`${width} ${scheme}: tree, search, line, sources, accounts, filter and entry point PASS`); await context.close();
  }
} finally { await browser?.close(); if (next.exitCode === null) { next.kill(); await once(next, "exit").catch(() => {}); } }

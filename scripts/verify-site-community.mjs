// Check shared footer and homepage structured data on a local production build.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const port = process.env.DRASHX_TEST_PORT ?? "4366";
const base = "http://127.0.0.1:" + port;
const server = process.env.DRASHX_EXTERNAL_TEST_SERVER === "1" ? null : spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port], {
  env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" }, stdio: ["ignore", "inherit", "inherit"],
});
const expected = ["https://x.com/MyDrashX", "https://discord.gg/336rnYwdDz"];
let browser;
try {
  let ready = false;
  for (let i = 0; i < 120 && !ready; i++) {
    try { ready = (await fetch(base, { signal: AbortSignal.timeout(4000) })).ok; }
    catch { await sleep(100); }
  }
  assert.ok(ready, "Local production-mode server did not start.");
  browser = await chromium.launch({ executablePath: await bundled.executablePath(), args: bundled.args });
  const context = await browser.newContext();
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  for (const [width, colorScheme] of [[320, "dark"], [390, "light"], [1280, "dark"]]) {
    await page.setViewportSize({ width, height: 875 });
    await page.emulateMedia({ colorScheme });
    await page.goto(base);
    const footer = page.getByRole("navigation", { name: "Community links" });
    const x = footer.getByRole("link", { name: "DrashX on X", exact: true });
    const discord = footer.getByRole("link", { name: "DrashX on Discord", exact: true });
    await discord.waitFor();
    await page.waitForFunction(expected => document.documentElement.classList.contains("dark") === expected, colorScheme === "dark");
    assert.deepEqual(
      await Promise.all([x, discord].map(link => link.locator("svg").getAttribute("viewBox"))),
      ["0 0 1200 1227", "0 0 126.644 96"],
    );
    assert.deepEqual([await x.getAttribute("href"), await discord.getAttribute("href")], expected);
    for (const link of [x, discord]) {
      const mark = link.locator("svg");
      assert.equal(await mark.getAttribute("aria-hidden"), "true");
      assert.equal(await mark.locator("path").evaluate(el => getComputedStyle(el).fill),
        colorScheme === "dark" ? "rgb(255, 255, 255)" : "rgb(0, 0, 0)");
      const box = await link.boundingBox();
      assert.ok(box.width >= 44 && box.height >= 44);
    }
    await x.focus();
    await x.press("Tab");
    assert.ok(await discord.evaluate(el => document.activeElement === el && el.matches(":focus-visible")));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

    const data = await page.locator("script[type='application/ld+json']").evaluateAll(nodes => nodes.map(node => JSON.parse(node.textContent)));
    assert.deepEqual(data.find(item => item["@type"] === "Organization").sameAs, expected);
    assert.equal(data.find(item => item["@type"] === "WebSite").potentialAction, undefined);
    const ref = await page.goto(base + "/read?q=Matthew+5%3A3");
    assert.equal(ref?.ok(), true);
    await page.waitForURL(/\/read\/matthew\/5(?:\?|#|$)/, { waitUntil: "commit" });
    console.log(width + "px " + colorScheme + ": community links, focus, metadata and existing reference jump verified");
  }
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 875 });
    await page.goto(base + "/settings");
    const legal = page.locator("main summary").getByText("Legal", { exact: true });
    await legal.click();
    await page.locator("main summary").getByText("Policies", { exact: true }).click();
    for (const [title, slug] of [["Privacy Policy", "privacy"], ["Attributions", "attributions"]]) {
      const control = page.locator("main summary").getByText(title, { exact: true });
      await control.click();
      const article = control.locator("xpath=../div/article");
      await article.waitFor();
      const settingsText = await article.textContent();
      const publicPage = await context.newPage();
      await publicPage.goto(base + "/legal/" + slug);
      assert.equal(await publicPage.locator("main article").textContent(), settingsText);
      await publicPage.close();
    }
    await page.locator("main summary").getByText("Need Help", { exact: true }).click();
    await page.getByRole("link", { name: "Keyboard shortcuts", exact: true }).click();
    await page.getByRole("heading", { name: "Keyboard Shortcut Guide" }).waitFor();
    await page.getByRole("heading", { name: "Word study", exact: true }).waitFor();
    assert.equal(await page.getByText("Down Arrow", { exact: true }).count(), 1);
    await page.goto(base + "/help/user-guide");
    assert.ok(await page.getByText(/Choose References on the word card/).isVisible());
    console.log(width + "px: Settings legal disclosures and updated guides verified");
  }
  await context.close();
} finally {
  await browser?.close();
  server?.kill();
}

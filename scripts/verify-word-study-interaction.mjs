import assert from "node:assert/strict";
import bundledChromium from "@sparticuz/chromium";
import { chromium } from "playwright-core";

// Run against a built app. Override DRASHX_TEST_URL or CHROMIUM_PATH if needed.
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? (await bundledChromium.executablePath()),
  headless: true,
  args: bundledChromium.args,
});
const base = process.env.DRASHX_TEST_URL ?? "http://127.0.0.1:3175";

try {
  for (const [width, colorScheme] of [[1280, "light"], [1280, "dark"], [390, "dark"]]) {
    const mobile = width < 768;
    const page = await browser.newPage({
      viewport: { width, height: 880 },
      colorScheme,
      hasTouch: mobile,
      isMobile: mobile,
      reducedMotion: "reduce",
    });
    await page.route("**/api/read/tokens/**", (route) => route.fulfill({ json: { tokens: [] } }));
    await page.goto(new URL("/read/genesis/1", base).href);
    const word = page.locator("button[data-word-study]").first();
    const card = page.locator("#word-study-popover");
    await word.waitFor();
    if (mobile) {
      await word.tap();
    } else {
      await page.keyboard.press("Tab");
      await word.focus();
    }
    await card.waitFor();
    assert.equal(await word.getAttribute("aria-expanded"), "true");
    assert.equal(await page.locator('button[data-word-study][aria-expanded="true"]').count(), 1);
    assert.equal(await word.evaluate((el) => el.classList.contains("bg-transparent")), false);
    const selected = await word.evaluate((el) => getComputedStyle(el).backgroundColor);
    assert.notEqual(selected, "rgba(0, 0, 0, 0)", "visible neutral background");
    const neutral = selected.match(/\d+/g)?.map(Number);
    assert.ok(neutral && neutral.length >= 3 && Math.max(...neutral) - Math.min(...neutral) <= 8, selected);
    await page.waitForTimeout(300);
    assert.equal(await word.getAttribute("aria-expanded"), "true");

    const close = card.getByRole("button", { name: "Close", exact: true });
    if (mobile) {
      await close.tap();
    } else {
      await close.focus();
      await page.keyboard.press("Escape");
    }
    await card.waitFor({ state: "detached" });
    await page.waitForTimeout(320);
    assert.equal(await card.count(), 0, "focus restoration does not reopen the card");
    assert.equal(await word.getAttribute("aria-expanded"), "false");
    assert.equal(await word.evaluate((el) => document.activeElement === el), true);
    assert.equal(await word.evaluate((el) => getComputedStyle(el).backgroundColor), "rgba(0, 0, 0, 0)");
    if (!mobile) {
      await word.hover();
      await card.waitFor();
      assert.equal(await word.getAttribute("aria-expanded"), "true");
      await page.mouse.move(2, 2);
      await card.waitFor({ state: "detached" });
      assert.equal(await word.getAttribute("aria-expanded"), "false");
    }
    console.log(`Verified word highlight and dismissal: ${width}px ${colorScheme}.`);
    await page.close();
  }
} finally {
  await browser.close();
}

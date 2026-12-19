import assert from "node:assert/strict";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? (await bundled.executablePath()),
  args: bundled.args,
  headless: true,
});
const base = process.env.DRASHX_TEST_URL ?? "http://127.0.0.1:3171";
try {
  for (const [width, colorScheme] of [[390, "light"], [375, "dark"]]) {
    const page = await browser.newPage({
      viewport: { width, height: 844 }, colorScheme, hasTouch: true, isMobile: true,
    });
    await page.goto(new URL("/read/genesis/1", base).href);
    const verse = page.getByRole("button", { name: "Open commentary for Genesis 1:1", exact: true });
    const article = page.locator("article").filter({ has: verse });
    const numberStyles = () => verse.evaluate(el => {
      const style = getComputedStyle(el);
      return [style.outlineStyle, style.backgroundColor, style.webkitTapHighlightColor];
    });

    await verse.tap();
    const dialog = page.getByRole("dialog", { name: "Commentary" });
    await dialog.waitFor();
    await dialog.getByRole("button", { name: "Close commentary" }).tap();
    await dialog.waitFor({ state: "hidden" });
    assert.equal(await verse.getAttribute("aria-pressed"), "true");
    assert.ok(await article.evaluate(el => el.classList.contains("bg-highlight-selection")));
    assert.notEqual(await article.evaluate(el => getComputedStyle(el).backgroundColor), "rgba(0, 0, 0, 0)");

    // Also exercise a browser that restores focus-visible styling after a tap.
    const devtools = await page.context().newCDPSession(page);
    await devtools.send("DOM.enable");
    await devtools.send("CSS.enable");
    const { root } = await devtools.send("DOM.getDocument");
    const { nodeId } = await devtools.send("DOM.querySelector", {
      nodeId: root.nodeId, selector: 'button[aria-label="Open commentary for Genesis 1:1"]',
    });
    await devtools.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: ["focus", "focus-visible"] });
    assert.deepEqual(await numberStyles(), ["none", "rgba(0, 0, 0, 0)", "rgba(0, 0, 0, 0)"]);
    await page.keyboard.press("Tab");
    assert.equal((await numberStyles())[0], "solid", "hardware keyboard focus stays visible");
    await devtools.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: [] });

    console.log(`Verified plain verse number on touch and visible keyboard focus: ${width}px ${colorScheme}.`);
    await page.close();
  }
} finally {
  await browser.close();
}

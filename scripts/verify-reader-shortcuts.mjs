import assert from "node:assert/strict";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? (await bundled.executablePath()),
  args: bundled.args,
  headless: true,
});
const base = process.env.DRASHX_TEST_URL ?? "http://127.0.0.1:3181";
try {
  for (const width of [390, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
    await page.goto(base + "/read/genesis/1");
    await page.locator('[data-reader-sticky-header][data-reader-header-key="genesis:1"]').getByRole("button", { name: "Reader options" }).click();
    const options = page.getByRole("dialog",{name:"Reader options",exact:true});
    await options.waitFor();
    assert.doesNotMatch(await options.innerText(), /Ctrl|Command|⌘|Shift/);
    const group = options.getByRole("group", { name: "Theme", exact: true });
    const before = await group.locator('[aria-pressed="true"]').innerText();
    await page.keyboard.press("Control+Shift+KeyL");
    const expectedTheme = { Light:"Dark",Dark:"System",System:"Light" }[before.trim()];
    await group.getByRole("button", { name: expectedTheme, exact: true, pressed: true }).waitFor();
    if (width < 768) {
      assert.equal(await options.getByText("Stacked layout", { exact: true }).isVisible(), true);
    } else {
      const layout = options.getByRole("group", { name:"Layout", exact:true });
      const current = await layout.locator('[aria-pressed="true"]').innerText();
      await page.keyboard.press("Control+Shift+KeyP");
      await layout.getByRole("button", { name: current.trim() === "Stacked" ? "Side by side" : "Stacked", exact:true, pressed:true }).waitFor();
    }
    await page.goto(base + "/settings");
    await page.getByText("Need Help", {exact:true}).click();
    await page.getByRole("link",{name:"Keyboard shortcuts",exact:true}).click();
    for (const chord of ["Ctrl + Shift + L","Ctrl + Shift + P"]) {
      await page.getByText(chord,{exact:true}).waitFor();
    }
    console.log(`Verified reader keys without duplicate hints at ${width}px.`);
    await page.close();
  }
} finally {
  await browser.close();
}

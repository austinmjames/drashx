// Run against the actual app (dev or production) using the checked-in Bible text fixtures.
import assert from "node:assert/strict";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? (await bundled.executablePath()),
  args: bundled.args,
});
const base = process.env.DRASHX_TEST_URL ?? "http://127.0.0.1:3218";
try {
  for (const width of [320, 390, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, hasTouch: width < 768, isMobile: width < 768, reducedMotion: "reduce" });
    await page.goto(base);
    const mobileRead = page.getByRole("navigation", { name: "Mobile navigation" }).getByRole("button", { name: "Read", exact: true });
    const launch = width < 768 ? mobileRead : page.getByRole("button", { name: "Browse books and chapters" });
    await launch.click();
    const bookBrowser = page.getByRole("dialog");
    await bookBrowser.getByRole("heading", { name: "All religions", exact: true }).waitFor();
    assert.equal(page.url(), base + "/");
    await bookBrowser.getByRole("button", { name: "Christianity", exact: true }).click();
    await bookBrowser.getByRole("button", { name: "New Testament", exact: true }).click();
    await bookBrowser.getByRole("button", { name: "Gospels", exact: true }).click();
    await bookBrowser.getByRole("button", { name: "Mark", exact: true }).click();
    await bookBrowser.getByRole("button", { name: "Chapter 2", exact: true }).click();
    await page.waitForURL("**/read/mark/2");
    await page.getByText("Current passage: Mark 2",{exact:true}).waitFor({state:"attached"});
    await page.getByPlaceholder("Search DrashX",{exact:true}).waitFor();
    if (width < 768) {
      // Read still opens the full catalog after navigation instead of trying to re-open Genesis.
      await mobileRead.tap();
      await bookBrowser.getByRole("heading", { name: "All religions", exact: true }).waitFor();
      await page.waitForFunction(() => document.activeElement?.hasAttribute("data-choice"));
      await page.keyboard.press("Escape");
      await bookBrowser.waitFor({ state: "hidden" });
      await page.waitForFunction(() => document.activeElement?.textContent?.trim() === "Read");
      await mobileRead.tap();
      await bookBrowser.getByRole("button", { name: "Close book browser" }).tap();
      await bookBrowser.waitFor({ state: "hidden" });
      assert.equal(page.url(), base + "/read/mark/2");
    }

    const input = page.getByRole("combobox", { name: "Search DrashX" });
    const trigger = page.locator("[data-reader-sticky-header]").getByRole("button", { name: /Choose book and chapter:/ });
    const panel = page.getByRole("dialog");
    const back = panel.getByRole("button", { name: "Go up one level" });
    await page.goto(base + "/read/genesis/1");
    await page.getByText("Current passage: Genesis 1",{exact:true}).waitFor({state:"attached"});
    await page.getByPlaceholder("Search DrashX",{exact:true}).waitFor();

    if (width >= 768) {
    await trigger.focus();
    await page.keyboard.press("Enter");
    await panel.getByRole("heading", { name: "Genesis", exact: true }).waitFor();
    const current = panel.getByRole("button", { name: "Chapter 1", exact: true });
    assert.equal(await current.getAttribute("aria-current"), "location");
    await page.waitForFunction(() => document.activeElement?.getAttribute("aria-current") === "location");
    await back.click();
    await panel.getByRole("heading", { name: "Torah", exact: true }).waitFor();
    for (const book of ["Genesis", "Exodus", "Leviticus", "Numbers", "Deuteronomy"]) {
      assert.ok(await panel.getByRole("button", { name: book, exact: true }).isVisible());
    }
    await back.click();
    await panel.getByRole("heading", { name: "Hebrew Bible", exact: true }).waitFor();
    assert.ok(await panel.getByRole("button", { name: "Prophets", exact: true }).isVisible());
    assert.ok(await panel.getByRole("button", { name: "Writings", exact: true }).isVisible());
    await back.click();
    await panel.getByRole("heading", { name: "Judaism", exact: true }).waitFor();
    await back.click();
    await panel.getByRole("heading", { name: "All religions", exact: true }).waitFor();
    assert.equal(await panel.getByRole("link", { name: "Browse all texts" }).count(), 0);
    await panel.getByRole("button", { name: "Christianity", exact: true }).click();
    await panel.getByRole("button", { name: "New Testament", exact: true }).click();
    await panel.getByRole("button", { name: "Gospels", exact: true }).click();
    await panel.getByRole("button", { name: "Matthew", exact: true }).click();
    await panel.getByRole("button", { name: "Chapter 5", exact: true }).click();
    await page.waitForURL("**/read/matthew/5");
    await page.getByText("Current passage: Matthew 5",{exact:true}).waitFor({state:"attached"});
    await page.getByPlaceholder("Search DrashX",{exact:true}).waitFor();
    await trigger.click();
    await panel.getByRole("heading", { name: "Matthew", exact: true }).waitFor();
    await page.keyboard.press("Escape");
    await panel.waitFor({ state: "hidden" });
    assert.ok(await trigger.evaluate(element => element === document.activeElement));
    }

    await input.fill("genesis");
    await page.getByRole("listbox",{name:"Search results"}).getByRole("option", { name: /^Genesis/ }).first().waitFor();
    assert.equal(await page.getByRole("search",{name:"DrashX search"}).count(),1);
    const geometry = await input.evaluate(node=>{
      const field=node.getBoundingClientRect(), type=node.parentElement.querySelector("select").getBoundingClientRect();
      return {gap:field.left-type.right,width:field.width,fontSize:Number.parseFloat(getComputedStyle(node).fontSize)};
    });
    assert.ok(geometry.gap>=4 && geometry.width>=100,JSON.stringify(geometry));
    if(width<768) assert.ok(geometry.fontSize>=16);
    if (process.env.DRASHX_NAV_SCREENSHOTS) {
      await page.screenshot({ path: `${process.env.DRASHX_NAV_SCREENSHOTS}/reader-search-${width}.png` });
    }
    await input.fill("Gen 2:3");
    await page.keyboard.press("ArrowDown");
    assert.ok(await input.getAttribute("aria-activedescendant"));
    await page.keyboard.press("Enter");
    await page.waitForURL("**/read/genesis/2?v=3");
    await page.getByText("Current passage: Genesis 2",{exact:true}).waitFor({state:"attached"});
    await page.getByPlaceholder("Search DrashX",{exact:true}).waitFor();

    // The public reader already updates the URL in-place during continuous scroll.
    await input.fill("Luke");
    await page.evaluate(() => {
      // Match the continuous reader's in-place URL update, independent of observer timing.
      window.history.replaceState(null, "", "/read/genesis/3");
    });
    await page.waitForURL("**/read/genesis/3");
    assert.equal(await input.inputValue(), "Luke");
    await page.keyboard.press("Escape");
    await page.getByText("Current passage: Genesis 3",{exact:true}).waitFor({state:"attached"});
    await page.getByPlaceholder("Search DrashX",{exact:true}).waitFor();
    await page.close();
    console.log(`Reader navigation, keyboard and non-overlapping search verified at ${width}px.`);
  }
  // Optional signed-in smoke test against an isolated fixture.
  if (process.env.DRASHX_TEST_PROJECT && process.env.DRASHX_TEST_COOKIE) {
    const project = process.env.DRASHX_TEST_PROJECT;
    const [name, ...value] = process.env.DRASHX_TEST_COOKIE.split("=");
    const page = await browser.newPage({ viewport: { width: 390, height: 850 }, isMobile: true, hasTouch: true });
    await page.context().addCookies([{ name, value: value.join("="), url: base }]);
    await page.goto(`${base}/projects/${project}/commentary/genesis/1`);
    await page.getByText("Current passage: Genesis 1",{exact:true}).waitFor({state:"attached"});
    await page.getByPlaceholder("Search DrashX",{exact:true}).waitFor();
    const mobileRead = page.getByRole("navigation", { name: "Mobile navigation" }).getByRole("button", { name: "Read", exact: true });
    await mobileRead.tap();
    const panel = page.getByRole("dialog");
    await panel.getByRole("heading", { name: "All religions", exact: true }).waitFor();
    await panel.getByRole("button", { name: "Christianity", exact: true }).tap();
    await panel.getByRole("button", { name: "Old Testament", exact: true }).tap();
    await panel.getByRole("button", { name: "Genesis", exact: true }).tap();
    await panel.getByRole("button", { name: "Chapter 2", exact: true }).tap();
    await page.waitForURL(`**/projects/${project}/commentary/genesis/2`);
    await page.getByText("Current passage: Genesis 2",{exact:true}).waitFor({state:"attached"});
    await page.getByPlaceholder("Search DrashX",{exact:true}).waitFor();
    const input = page.getByRole("combobox", { name: "Search DrashX" });
    await input.fill("Exod 1:3");
    await page.keyboard.press("Enter");
    await page.waitForURL(`**/projects/${project}/commentary/exodus/1?v=3#verse-number-3`);
    await page.getByText("Current passage: Exodus 1",{exact:true}).waitFor({state:"attached"});
    await page.getByPlaceholder("Search DrashX",{exact:true}).waitFor();
    await page.close();
    console.log("Chapter browsing and verse search remain in the authorized project.");
  }
} finally {
  await browser.close();
}

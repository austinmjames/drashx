// Sign in using a disposable fixture user with access to two projects.
import assert from "node:assert/strict";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const base = process.env.DRASHX_TEST_URL ?? "http://127.0.0.1:4295";
const [name, ...value] = (process.env.DRASHX_TEST_COOKIE ?? "").split("=");
if (!name || !value.length) throw new Error("Set DRASHX_TEST_COOKIE for the two-project fixture.");
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? (await bundled.executablePath()),
  args: bundled.args,
});
try {
  for (const width of [320, 390, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 850 }, isMobile: width < 768, hasTouch: width < 768 });
    await page.context().addCookies([{ name, value: value.join("="), url: base }]);
    const start = `${base}/projects/scope-project/commentary/genesis/7?v=3`;
    await page.goto(start);
    const trigger = page.getByRole("button", { name: "Project menu, current: Fixture Project" }).filter({visible:true});
    const open=async()=>{await trigger.click();};
    const menu = page.getByRole("dialog", { name: "Projects" });
    await trigger.focus();
    await page.keyboard.press("Enter");
    const currentProject = menu.getByRole("link", { name: "Fixture Project", exact: true });
    const currentDetails = menu.getByRole("link", { name: "View details for Fixture Project", exact: true });
    const otherDetails = menu.getByRole("link", { name: "View details for Other Fixture Project", exact: true });
    const switchProject = menu.getByRole("link", { name: "Other Fixture Project", exact: true });
    assert.equal(await currentProject.getAttribute("aria-current"), "page");
    await page.waitForFunction(() => document.activeElement?.textContent.trim()==="Projects");
    await currentProject.focus();await page.keyboard.press("Tab");
    assert.ok(await currentDetails.evaluate(element => element === document.activeElement));
    assert.equal(await currentDetails.getAttribute("href"), "/projects/scope-project");
    assert.equal(await otherDetails.getAttribute("href"), "/projects/second-project");
    assert.equal(await switchProject.getAttribute("href"), "/projects/second-project/commentary/genesis/7?v=3#verse-number-3");
    assert.equal(await otherDetails.getAttribute("title"), "View details for Other Fixture Project");
    assert.ok(await otherDetails.evaluate(element => {
      const { width, height } = element.getBoundingClientRect();
      return width >= 44 && height >= 44 && element.parentElement?.querySelectorAll(":scope > a").length === 2;
    }));
    assert.equal(await menu.getByRole("link", { name: "Project details", exact: true }).count(), 0);
    assert.ok(await menu.getByRole("link", { name: "Create project", exact: true }).isVisible());
    assert.ok(await menu.getByRole("link", { name: "Manage projects", exact: true }).isVisible());

    await page.keyboard.press("Escape");
    await menu.waitFor({ state: "hidden" });
    assert.ok(await trigger.evaluate(element => element === document.activeElement));
    if (width < 768) {
      await open();
      await otherDetails.tap();
    } else {
      await open();
      await otherDetails.focus();
      await page.keyboard.press("Enter");
    }
    await page.waitForURL("**/projects/second-project", { timeout: 10000 });
    await page.getByRole("heading", { level: 1, name: "Other Fixture Project" }).waitFor();
    if (process.env.DRASHX_CHECK_RESUME === "1") {
      const resume = (await page.context().cookies()).find(cookie => cookie.name.startsWith("dx-project-"));
      assert.equal(resume?.value.split("~")[0], "scope-project", "Opening Details must not replace the writing session");
    }
    await page.goto(start);
    await open();
    await switchProject.click();
    await page.waitForURL(url =>
      url.pathname === "/projects/second-project/commentary/genesis/7" && url.searchParams.get("v") === "3", { timeout: 10000 });
    await page.getByText("Current passage: Genesis 7",{exact:true}).waitFor({state:"attached"});
    await page.getByPlaceholder("Search DrashX",{exact:true}).waitFor();
    await page.close();
    console.log(`Project Details, keyboard focus and passage-preserving switch verified at ${width}px.`);
  }
} finally {
  await browser.close();
}

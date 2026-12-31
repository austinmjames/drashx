import assert from "node:assert/strict";
import bundled from "@sparticuz/chromium";
import { chromium, webkit } from "playwright-core";

// Run on a local application using an isolated, synthetic project and account.
const origin = new URL(process.env.DRASHX_TEST_URL ?? "http://127.0.0.1:3393");
assert.equal(origin.hostname, "127.0.0.1", "Use only the local QA app");
const project = process.env.DRASHX_TEST_PROJECT ?? "staging-reader-qa";
const email = process.env.DRASHX_FIXTURE_EMAIL;
const password = process.env.DRASHX_FIXTURE_PASS;
assert.ok(email?.endsWith(".invalid") && password, "Use non-deliverable synthetic credentials");
const engine = process.env.DRASHX_TEST_ENGINE ?? "chromium";
const browser = engine === "webkit"
  ? await webkit.launch()
  : await chromium.launch({ executablePath: await bundled.executablePath(), args: bundled.args });
const path = `/projects/${encodeURIComponent(project)}/commentary/matthew/1`;
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  page.setDefaultTimeout(12_000);
  await page.goto(new URL(`/login?next=${encodeURIComponent(path)}`, origin).href);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.getByRole("button", { name: "Log in", exact: true }).tap();
  await page.waitForURL(url => url.pathname === path);

  const choices = [
    { link: "Staging sample article" },
    { link: "Read article and notes", preview: true },
    { link: "Edit Staging sample article", options: true },
    { link: "Add article" },
  ];
  for (const { link, preview, options } of choices) {
    await page.goto(new URL(path, origin).href);
    let finishResponse;
    const slowResponse = new Promise(resolve => { finishResponse = resolve; });
    const matchArticle = (url) => url.pathname.startsWith(path + "/introductions/");
    let requestArrived = false;
    await page.route(matchArticle, async route => {
      requestArrived = true;
      await slowResponse;
      await route.continue();
    });
    try {
      await page.getByRole("button", { name: /^View articles for / }).first().tap();
      const panel = page.getByRole("dialog", { name: "Articles", exact: true });
      await panel.waitFor();
      if (options) await panel.getByRole("button", { name: "Options for Staging sample article", exact: true }).tap();
      if (preview) await panel.getByRole("button", { name: "Preview Staging sample article", exact: true }).tap();
      await panel.getByRole("link", { name: link, exact: true }).first().tap();

      // The browser's modal can block otherwise visible controls while the
      // route is loading. It must go away before the response is released.
      await page.waitForFunction(() => !document.querySelector("dialog:modal"), null, { timeout: 2_000 });
      await page.getByRole("combobox", { name: "Search DrashX" }).tap();
      await page.getByRole("combobox", { name: "Search DrashX" }).blur();
      assert.ok(requestArrived || matchArticle(new URL(page.url())));
    } finally {
      finishResponse();
    }
    await page.waitForURL(matchArticle);
    await page.unroute(matchArticle);
    await page.goBack();
    await page.getByRole("heading", { name: "Matthew 1", exact: true }).first().waitFor();
    await page.waitForFunction(() => !document.querySelector("dialog:modal"));
    console.log(`${engine}: ${link} leaves no mobile modal blocking taps before navigation or after Back.`);
  }
} finally {
  await browser.close();
}

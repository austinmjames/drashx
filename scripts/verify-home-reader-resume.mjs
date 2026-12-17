import assert from "node:assert/strict";
import bundled from "@sparticuz/chromium";
import { chromium, webkit } from "playwright-core";

const origin = new URL(process.env.DRASHX_TEST_URL ?? "http://127.0.0.1:3394");
assert.equal(origin.hostname, "127.0.0.1", "Use only a local test app");
const email = process.env.DRASHX_FIXTURE_EMAIL;
const password = process.env.DRASHX_FIXTURE_PASS;
assert.ok(email?.endsWith(".invalid") && password, "Use only synthetic accounts");
const project = process.env.DRASHX_TEST_PROJECT ?? "staging-reader-qa";
const engine = process.env.DRASHX_TEST_ENGINE ?? "chromium";
const browser = engine === "webkit" ? await webkit.launch() : await chromium.launch({
  executablePath: await bundled.executablePath(), args: bundled.args,
});

try {
  const mobile = engine === "webkit" || process.env.DRASHX_TEST_MOBILE === "1";
  const viewport = mobile ? { width: 390, height: 844 } : { width: 1280, height: 900 };
  const context = await browser.newContext({ viewport, hasTouch: mobile, isMobile: mobile });
  const page = await context.newPage();
  const href = (path) => new URL(path, origin).href;
  const root = () => page.goto(href("/"), { waitUntil: "domcontentloaded" });
  const cookie = async () => (await context.cookies()).find(c => c.name.startsWith("dx-reader-"));
  const at = async (path, verse) => {
    await page.waitForURL(url => url.pathname === path && url.searchParams.get("resume") === String(verse));
    await page.getByRole("heading", { level: 1 }).first().waitFor();
  };

  await root();
  await page.getByRole("heading", { name: "Read deeply. Write together." }).waitFor();
  assert.ok(!(await cookie()), "Guest visits must not record a resume location");
  const projectPath = `/projects/${project}/commentary/matthew/1`;
  await page.goto(href(`/login?next=${encodeURIComponent(projectPath)}`));
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await page.waitForURL(url => url.pathname === projectPath);
  const verse = page.locator('[data-reader-key="matthew:1"] [data-reading-verse="8"] article');
  await verse.waitFor();
  await page.evaluate(() => document.fonts.ready);
  await verse.evaluate(node => node.scrollIntoView({ block: "start" }));
  await page.waitForFunction(() => /dx-reader-[^;]+~matthew~1~8(?:;|$)/.test(document.cookie));
  const observed = await cookie();
  assert.ok(observed?.value.startsWith(`${project}~matthew~1~8`));

  await root();
  await at(projectPath, 8);
  await page.waitForFunction(() => {
    const node = document.querySelector('[data-reader-key="matthew:1"] [data-reading-verse="8"] article');
    const header = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--site-header-height"));
    if (!node || !Number.isFinite(header)) return false;
    const rect = node.getBoundingClientRect();
    return rect.top < header + 125 && rect.bottom > header + 8;
  });
  assert.equal(await page.locator("dialog:modal").count(), 0, "Resuming should not open commentary");

  await page.goto(href("/read/matthew/1?resume=0"));
  const publicVerse = page.locator('[data-reader-key="matthew:1"] [data-reading-verse="5"] article');
  await publicVerse.waitFor();
  await page.evaluate(() => document.fonts.ready);
  await publicVerse.evaluate(node => node.scrollIntoView({ block: "start" }));
  await page.waitForFunction(() => /dx-reader-[^=]+\=~matthew~1~5(?:;|$)/.test(document.cookie));
  await root();
  await at("/read/matthew/1", 5);

  await context.addCookies([{ name: observed.name, value: "stale-nonmember-project~matthew~1~8", url: origin.origin }]);
  await root();
  await page.waitForURL(url => url.pathname.startsWith("/projects/") || url.pathname.startsWith("/read/"));
  assert.ok(!page.url().includes("stale-nonmember-project"), "Never redirect into a project the account cannot access");

  const guestContext = await browser.newContext({ viewport });
  await guestContext.addCookies([{ name: observed.name, value: observed.value, url: origin.origin }]);
  const guest = await guestContext.newPage();
  await guest.goto(href("/"));
  await guest.getByRole("heading", { name: "Read deeply. Write together." }).waitFor();
  assert.equal(new URL(guest.url()).pathname, "/", "An old resume cookie must not redirect a signed-out visitor");
  await guestContext.close();
  console.log(`${engine} ${viewport.width}px: guest, project verse, public verse and stale project resume verified from the homepage.`);
} finally {
  await browser.close();
}

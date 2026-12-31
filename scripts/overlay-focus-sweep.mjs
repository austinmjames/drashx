// Opens every menu, dialog and disclosure on each page, then checks that Escape closes it and focus goes back to the control that opened it. (#426)
// CHROMIUM_PATH, DRASHX_TEST_URL, DRASHX_SWEEP_STORAGE, DRASHX_SWEEP_ROUTES (comma list), DRASHX_SWEEP_WIDTHS. Reads only: every write is dropped.
import { chromium } from "playwright-core";

const origin = process.env.DRASHX_TEST_URL ?? "http://127.0.0.1:3417";
const local = new URL(origin);
if (local.protocol !== "http:" || !["127.0.0.1","localhost"].includes(local.hostname) || local.username || local.password || local.pathname !== "/" || local.search || local.hash) throw new Error("Local HTTP fixture only");
const routes = (process.env.DRASHX_SWEEP_ROUTES ?? "/").split(",");
if (routes.some(path => !path.startsWith("/") || new URL(path, local).origin !== local.origin)) throw new Error("Local fixture routes only");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ["--no-sandbox"] });
const totals = { checked: 0, closed: 0, returned: 0 };
const mark = page => page.evaluate(() => {
  const seen = new Set();
  let n = 0;
  for (const el of document.querySelectorAll("button[aria-haspopup],button[aria-expanded],[role=combobox]")) {
    const box = el.getBoundingClientRect(), row = el.closest("li,[data-studio-verse-card],[lang=he],[lang=grc]");
    if (box.width < 2 || !el.checkVisibility({ visibilityProperty: true }) || el.disabled || el.closest("[inert]") || el.tagName === "INPUT") continue;
    const kind = row ? el.className : el.getAttribute("aria-label") || el.innerText;
    if (seen.has(kind)) continue;
    seen.add(kind);
    el.setAttribute("data-sweep", String(n++));
  }
  return n;
});
async function open(width, route) {
  const context = await browser.newContext({ storageState: process.env.DRASHX_SWEEP_STORAGE, viewport: { width, height: 844 }, isMobile: width < 768, hasTouch: width < 768, serviceWorkers: "block", reducedMotion: "reduce" });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  await context.route("**/*", handler => new URL(handler.request().url()).origin === local.origin && ["GET", "HEAD"].includes(handler.request().method()) ? handler.continue() : handler.abort());
  await page.goto(origin + route);
  await page.waitForTimeout(900);
  return { context, page, count: await mark(page) };
}
for (const width of (process.env.DRASHX_SWEEP_WIDTHS ?? "390,1280").split(",").map(Number)) for (const route of routes) {
  let view = await open(width, route);
  const { count } = view;
  for (let i = 0; i < count; i++) {
    const target = view.page.locator(`[data-sweep="${i}"]`);
    let name = String(i), problem = "";
    try {
      name = await target.evaluate(el => (el.getAttribute("aria-label") || el.innerText).replace(/\s+/g, " ").slice(0, 60));
      const floats = () => view.page.evaluate(() => [...document.querySelectorAll("dialog[open],[role=dialog],[role=menu],[role=listbox],[popover]:popover-open")].filter(el => el.checkVisibility({ visibilityProperty: true })).length);
      const before = await floats();
      if (width < 768) await target.tap(); else await target.click();
      await view.page.waitForTimeout(350);
      // An inline disclosure has nothing for Escape to close.
      if (await floats() <= before) continue;
      totals.checked++;
      await view.page.keyboard.press("Escape");
      await view.page.waitForTimeout(350);
      if (await floats() > before) problem = "stays open after Escape";
      else {
        totals.closed++;
        if (await target.evaluate(el => el === document.activeElement || el.contains(document.activeElement))) totals.returned++;
        else problem = "focus went to " + await view.page.evaluate(() => document.activeElement?.tagName + " " + (document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.id ?? ""));
      }
    } catch (error) { problem = String(error.message).split("\n")[0]; }
    finally {
      if (problem) console.log(width, route, JSON.stringify(name), problem);
      if (problem || new URL(view.page.url()).pathname !== route.split("?")[0]) { await view.context.close(); view = await open(width, route); }
    }
  }
  await view.context.close();
}
await browser.close();
console.log(`opened ${totals.checked}, closed by Escape ${totals.closed}, focus returned ${totals.returned}`);

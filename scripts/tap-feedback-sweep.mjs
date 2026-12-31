// Does every control answer a tap at once on a slow connection? (#446)
// Clicks each visible control on each page with a 2 s network delay and compares the screen just before and 250 ms after.
// Writes never reach the server: every request that is not a read is held for the delay and then dropped.
// CHROMIUM_PATH, DRASHX_TEST_URL, DRASHX_SWEEP_STORAGE, DRASHX_SWEEP_ROUTES (comma list), DRASHX_SWEEP_WIDTHS, DRASHX_SWEEP_SHARD=i/n, DRASHX_SWEEP_OUT.
import { writeFileSync } from "node:fs";
import { chromium } from "playwright-core";

const origin = process.env.DRASHX_TEST_URL ?? "http://127.0.0.1:3417", delay = 2000, look = 250;
const local = new URL(origin);
if (local.protocol !== "http:" || !["127.0.0.1","localhost"].includes(local.hostname) || local.username || local.password || local.pathname !== "/" || local.search || local.hash) throw new Error("Local HTTP fixture only");
const routes = (process.env.DRASHX_SWEEP_ROUTES ?? "/").split(",");
if (routes.some(path => !path.startsWith("/") || new URL(path, local).origin !== local.origin)) throw new Error("Local fixture routes only");
const widths = (process.env.DRASHX_SWEEP_WIDTHS ?? "390,1280").split(",").map(Number);
const [shard, shards] = (process.env.DRASHX_SWEEP_SHARD ?? "0/1").split("/").map(Number);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ["--no-sandbox"] });
const results = [];

/** Every visible control, once per kind. Words of scripture and rows of a list differ only in their text, so each kind is sampled once. */
const list = (page, mark) => page.evaluate(mark => {
  const seen = new Map(), found = [];
  for (const el of document.querySelectorAll("a[href],button,[role=tab],[role=radio],[role=switch],select,summary,input[type=checkbox],input[type=radio]")) {
    if (el.closest(".sr-only") || el.matches("[href^='#']") || !el.checkVisibility({ opacityProperty: false, visibilityProperty: true }) || el.disabled || el.getAttribute("aria-disabled") === "true" || el.closest("[inert]")) continue;
    // Already chosen: nothing should happen.
    if (el.matches("[aria-current]:not([aria-current=false]),[aria-selected=true],[role=radio][aria-checked=true],:checked:is([type=radio])")) continue;
    if (el.matches("a[target=_blank],a[href^=mailto],a[href^='http']:not([href^='" + location.origin + "']),a[download],select")) continue;
    const box = el.getBoundingClientRect();
    if (box.width < 2 || box.height < 2) continue;
    const name = (el.getAttribute("aria-label") || el.closest("label")?.innerText || el.innerText || "").replace(/\s+/g, " ").trim().slice(0, 70);
    const row = el.closest("li,[data-studio-verse-card],[lang=he],[lang=grc]");
    const kind = row ? `${el.tagName} ${el.className}` : `${el.tagName} ${name.replace(/\d+(:\d+)?/g, "#")}`;
    if (seen.has(kind)) continue;
    seen.set(kind, true);
    found.push({ kind, tag: el.tagName.toLowerCase(), name });
    if (kind === mark) el.setAttribute("data-sweep", "");
  }
  return found;
}, mark);

async function open(width, route) {
  const context = await browser.newContext({ storageState: process.env.DRASHX_SWEEP_STORAGE, viewport: { width, height: 844 }, isMobile: width < 768, hasTouch: width < 768, serviceWorkers: "block", reducedMotion: "reduce" });
  await context.route("**/*", handler => new URL(handler.request().url()).origin === local.origin && ["GET","HEAD"].includes(handler.request().method()) ? handler.continue() : handler.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  page.on("dialog", dialog => void dialog.dismiss().catch(() => {}));
  await page.goto(origin + route, { waitUntil: "load" });
  await page.waitForTimeout(700);
  return { context, page };
}
let turn = 0;
for (const width of widths) for (const route of routes) {
  const first = await open(width, route), controls = await list(first.page);
  await first.context.close();
  for (const control of controls) {
    if (turn++ % shards !== shard) continue;
    const { context, page } = await open(width, route);
    const row = { width, route, ...control };
    try {
      await list(page, control.kind);
      const target = page.locator("[data-sweep]");
      if (!await target.count()) { row.result = "moved"; continue; }
      await target.scrollIntoViewIfNeeded();
      await page.waitForTimeout(120);
      await page.route("**/*", async handler => {
        const request = handler.request();
        await new Promise(done => setTimeout(done, delay));
        await (new URL(request.url()).origin === local.origin && ["GET","HEAD"].includes(request.method()) ? handler.continue() : handler.abort()).catch(() => {});
      });
      let sent = 0;
      page.on("request", request => { if (!["GET", "HEAD"].includes(request.method())) sent++; });
      if (width >= 768) await target.hover();
      await page.waitForTimeout(250);
      const earlier = await page.screenshot({ caret: "hide" });
      await page.waitForTimeout(150);
      const before = await page.screenshot({ caret: "hide" });
      // A page that changes by itself would make any tap look answered.
      row.restless = !earlier.equals(before) || undefined;
      if (width < 768) await target.tap(); else await target.click();
      await page.waitForTimeout(look);
      const after = await page.screenshot({ caret: "hide" });
      row.result = before.equals(after) ? "silent" : "answered";
      row.writes = sent;
      if (row.result === "silent") {
        await page.waitForTimeout(delay + 700);
        row.later = !before.equals(await page.screenshot({ caret: "hide" })) || page.url() !== origin + route;
      }
    } catch (error) { row.result = "failed"; row.error = String(error.message).split("\n")[0].slice(0, 120); }
    finally {
      results.push(row);
      if (row.result !== "answered" || row.restless) console.log(row.result, row.restless ? "restless" : "", width, route, row.tag, JSON.stringify(row.name), row.later ? "changes later" : "", row.error ?? "");
      await context.close();
    }
  }
}
await browser.close();
if (process.env.DRASHX_SWEEP_OUT) writeFileSync(process.env.DRASHX_SWEEP_OUT, JSON.stringify(results));
const count = kind => results.filter(row => row.result === kind).length;
console.log(`answered ${count("answered")}, silent ${count("silent")}, moved ${count("moved")}, restless ${results.filter(row => row.restless).length}, failed ${count("failed")}`);

// Claude (#452): local, synthetic, read-only performance baseline for public routes.
// Run against `next start` (see docs/qa/performance-baseline.md). Lab proxy only: it does not
// measure field p75, INP or production. Taps are in perf-taps.mjs. Collects no content or identifiers.
import { writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { markdownTable, rank, summarizeCell, transferByBucket } from "./perf-baseline-lib.mjs";

const origin = process.env.DRASHX_TEST_URL ?? "http://127.0.0.1:3218";
if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin) && process.env.DRASHX_PERF_ALLOW_REMOTE !== "1") {
  throw new Error("Refusing a non-local origin. Set DRASHX_PERF_ALLOW_REMOTE=1 only for read-only anonymous pages.");
}
const runs = Number(process.env.DRASHX_PERF_RUNS ?? 3);
const widths = (process.env.DRASHX_PERF_WIDTHS ?? "320,390,768,1280").split(",").map(Number);
const themes = (process.env.DRASHX_PERF_THEMES ?? "light,dark").split(",");
const profile = process.env.DRASHX_PERF_PROFILE ?? "throttled";
const routes = (process.env.DRASHX_PERF_ROUTES ?? "/,/read,/read/genesis/1,/read/matthew/1,/login,/register,/pricing,/legal/terms,/read/sections").split(",");
const out = process.env.DRASHX_PERF_OUT;
// A Playwright storage-state file for a made-up local account. Never a real sign-in, never remote.
const storageState = process.env.DRASHX_PERF_STORAGE || undefined;
if (storageState && !/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin)) throw new Error("Signed-in measurement is local only.");
const executablePath = process.env.CHROMIUM_PATH;
if (!executablePath) throw new Error("Set CHROMIUM_PATH to a Chromium binary.");

const observers = () => {
  let lcpMs = 0, cls = 0, group = 0, groupStart = 0, lastShift = 0, fcpMs = 0, longTaskMs = 0, longTasks = 0;
  new PerformanceObserver(list => { for (const entry of list.getEntries()) lcpMs = entry.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver(list => { for (const entry of list.getEntries()) if (entry.name === "first-contentful-paint") fcpMs = entry.startTime; }).observe({ type: "paint", buffered: true });
  new PerformanceObserver(list => {
    for (const entry of list.getEntries()) {
      if (entry.hadRecentInput) continue;
      if (!group || entry.startTime - lastShift >= 1000 || entry.startTime - groupStart >= 5000) { group = 0; groupStart = entry.startTime; }
      group += entry.value; cls = Math.max(cls, group); lastShift = entry.startTime;
    }
  }).observe({ type: "layout-shift", buffered: true });
  new PerformanceObserver(list => { for (const entry of list.getEntries()) { longTasks++; longTaskMs += Math.max(0, entry.duration - 50); } }).observe({ type: "longtask", buffered: true });
  // 0 means the browser never reported a paint: not measured, not instant.
  window.readDrashxPerf = () => ({ lcpMs: lcpMs || null, fcpMs: fcpMs || null, cls, longTaskMs, longTasks });
};

async function measure(browser, route, width, theme, load, shared) {
  const context = shared ?? await browser.newContext({ storageState, viewport: { width, height: width < 768 ? 844 : 900 }, deviceScaleFactor: 1, isMobile: width < 768, hasTouch: width < 768, colorScheme: theme });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: load === "cold" });
  if (profile === "throttled") {
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 93_750 });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  }
  const resources = new Map();
  let errors = 0;
  cdp.on("Network.responseReceived", event => resources.set(event.requestId, { type: event.type, bytes: 0 }));
  cdp.on("Network.loadingFinished", event => { const found = resources.get(event.requestId); if (found) found.bytes = event.encodedDataLength; });
  page.on("pageerror", () => { errors++; });
  page.on("console", message => { if (message.type() === "error") errors++; });
  await page.addInitScript(observers);
  const response = await page.goto(origin + route, { waitUntil: "load" });
  if (response?.status() !== 200) throw new Error(`${route} returned ${response?.status()}`);
  // Guard: Tailwind runs only in the Turbopack build. An unstyled page makes every number meaningless.
  if (!(await page.evaluate(() => getComputedStyle(document.body).display === "flex"))) throw new Error(`Unstyled page at ${route}: build with plain \`next build\` (Turbopack), not --webpack.`);
  await page.waitForTimeout(Number(process.env.DRASHX_PERF_SETTLE_MS ?? 2500));
  await cdp.send("Performance.enable");
  const heap = (await cdp.send("Performance.getMetrics")).metrics.find(metric => metric.name === "JSHeapUsedSize")?.value ?? 0;
  const sample = await page.evaluate(() => ({
    ...window.readDrashxPerf(),
    ttfbMs: performance.getEntriesByType("navigation")[0]?.responseStart ?? null,
    domNodes: document.getElementsByTagName("*").length,
    overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
  }));
  const { totals } = transferByBucket([...resources.values()]);
  await page.close();
  return { ...sample, bytes: totals, requests: resources.size, heapMb: heap / 1048576, errors };
}

const cells = [];
const failed = [];
for (const route of routes) for (const width of widths) for (const theme of themes) {
  // One fresh browser per cell, so a crash costs one cell and is reported, not hidden.
  const browser = await chromium.launch({ executablePath, args: ["--no-sandbox"] });
  try {
    const cold = [], warm = [];
    for (let run = 0; run < runs; run++) {
      cold.push(await measure(browser, route, width, theme, "cold"));
      // Warm: same context, cache on, second navigation after a primer load.
      const context = await browser.newContext({ storageState, viewport: { width, height: width < 768 ? 844 : 900 }, isMobile: width < 768, hasTouch: width < 768, colorScheme: theme });
      await measure(browser, route, width, theme, "warm", context);
      warm.push(await measure(browser, route, width, theme, "warm", context));
      await context.close();
    }
    cells.push({ route, width, theme, load: "cold", ...summarizeCell(cold) }, { route, width, theme, load: "warm", ...summarizeCell(warm) });
    console.error(`done ${route} ${width} ${theme}`);
  } catch (error) {
    failed.push({ route, width, theme, error: String(error.message).split("\n")[0] });
    console.error(`FAILED ${route} ${width} ${theme}`);
  } finally { await browser.close().catch(() => {}); }
}

const ranked = rank(cells);
const report = { origin, profile, runs, generated: new Date().toISOString(), note: "Lab proxy on synthetic local build. INP and field p75 are NOT MEASURED.", failed, cells: ranked };
if (out) writeFileSync(out, JSON.stringify(report, null, 2));
console.log(markdownTable(ranked));
if (failed.length) console.log(`\nNot measured (browser error): ${failed.map(f => `${f.route}@${f.width}/${f.theme}`).join(", ")}`);

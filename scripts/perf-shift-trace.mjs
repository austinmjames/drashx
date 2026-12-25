// Claude (#452): attribute layout shifts on anonymous routes. Local only, synthetic, read-only.
// Records each shift with its sources, DOM mutations and font events around it, per repeat.
import { writeFileSync } from "node:fs";
import { chromium } from "playwright-core";

const origin = process.env.DRASHX_TEST_URL ?? "http://127.0.0.1:3218";
if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin)) throw new Error("Local origin only.");
const executablePath = process.env.CHROMIUM_PATH;
if (!executablePath) throw new Error("Set CHROMIUM_PATH.");
const routes = (process.env.DRASHX_PERF_ROUTES ?? "/,/pricing,/legal/terms").split(",");
const widths = (process.env.DRASHX_PERF_WIDTHS ?? "390,1280").split(",").map(Number);
const themes = (process.env.DRASHX_PERF_THEMES ?? "light").split(",");
const repeats = Number(process.env.DRASHX_PERF_RUNS ?? 4);
const throttled = process.env.DRASHX_PERF_PROFILE !== "none";
const out = process.env.DRASHX_PERF_OUT;

const init = () => {
  window.__t = { shifts: [], mutations: [], fonts: [], marks: {} };
  const name = node => node ? `${node.nodeName.toLowerCase()}${node.id ? "#" + node.id : ""}${node.className && typeof node.className === "string" ? "." + node.className.trim().split(/\s+/).slice(0, 3).join(".") : ""}` : "?";
  new PerformanceObserver(list => { for (const e of list.getEntries()) window.__t.shifts.push({ t: Math.round(e.startTime), v: +e.value.toFixed(4), input: e.hadRecentInput, sources: e.sources.map(s => ({ node: name(s.node), parent: name(s.node?.parentElement), from: [Math.round(s.previousRect.x), Math.round(s.previousRect.y), Math.round(s.previousRect.width), Math.round(s.previousRect.height)], to: [Math.round(s.currentRect.x), Math.round(s.currentRect.y), Math.round(s.currentRect.width), Math.round(s.currentRect.height)] })) }); }).observe({ type: "layout-shift", buffered: true });
  new MutationObserver(records => {
    for (const r of records) {
      const t = Math.round(performance.now());
      if (r.type === "childList") for (const n of [...r.addedNodes, ...r.removedNodes].slice(0, 3)) window.__t.mutations.push({ t, kind: r.addedNodes.length ? "add" : "remove", target: name(r.target), node: name(n) });
      else if (r.type === "attributes") window.__t.mutations.push({ t, kind: "attr:" + r.attributeName, target: name(r.target), value: String(r.target.getAttribute?.(r.attributeName) ?? "").slice(0, 60) });
    }
  }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "style", "hidden", "data-theme"] });
  document.fonts?.addEventListener?.("loadingdone", () => window.__t.fonts.push({ t: Math.round(performance.now()), n: document.fonts.size }));
  document.addEventListener("DOMContentLoaded", () => { window.__t.marks.dcl = Math.round(performance.now()); });
  window.addEventListener("load", () => { window.__t.marks.load = Math.round(performance.now()); });
};

const results = [];
const browser = await chromium.launch({ executablePath, args: ["--no-sandbox"] });
try {
  for (const route of routes) for (const width of widths) for (const theme of themes) for (const load of ["cold", "warm"]) {
    for (let run = 0; run < repeats; run++) {
      const context = await browser.newContext({ viewport: { width, height: width < 768 ? 844 : 900 }, isMobile: width < 768, hasTouch: width < 768, colorScheme: theme });
      if (load === "warm") { const primer = await context.newPage(); await primer.goto(origin + route, { waitUntil: "load" }); await primer.waitForTimeout(1500); await primer.close(); }
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send("Network.enable");
      await cdp.send("Network.setCacheDisabled", { cacheDisabled: load === "cold" });
      if (throttled) { await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 93_750 }); await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 }); }
      await page.addInitScript(init);
      await page.goto(origin + route, { waitUntil: "load" });
      await page.waitForTimeout(2500);
      if (!(await page.evaluate(() => getComputedStyle(document.body).display === "flex"))) throw new Error(`Unstyled page at ${route}: build with plain \`next build\` (Turbopack), not --webpack.`);
      const trace = await page.evaluate(() => window.__t);
      const total = trace.shifts.filter(s => !s.input).reduce((sum, s) => sum + s.v, 0);
      results.push({ route, width, theme, load, run, total: +total.toFixed(3), ...trace });
      await context.close();
    }
    const batch = results.filter(r => r.route === route && r.width === width && r.theme === theme && r.load === load);
    console.error(`${route} ${width} ${theme} ${load}: ${batch.map(r => r.total).join(" ")}`);
  }
} finally { await browser.close(); }
if (out) writeFileSync(out, JSON.stringify(results, null, 1));

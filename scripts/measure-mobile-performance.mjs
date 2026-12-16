// Local lab data only. Run against `next start` with bundled Bible fixtures;
// this does not measure production p75 or field INP.
import assert from "node:assert/strict";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const origin = process.env.DRASHX_TEST_URL ?? "http://127.0.0.1:3218";
const repeat = Number(process.env.DRASHX_PERF_RUNS ?? 3);
const routes = [
  ["/", "Read deeply"], ["/read/genesis/1", "Genesis 1"],
  ["/read/matthew/1", "Matthew 1"],
];
const executablePath = process.env.CHROMIUM_PATH ?? await bundled.executablePath();

const only = process.env.DRASHX_PERF_ROUTE;
for (const [route, heading] of routes.filter(([route]) => !only || route === only)) {
  for (let run = 1; run <= repeat; run++) {
    const browser = await chromium.launch({ executablePath, args: bundled.args });
    try {
      const page = await browser.newPage({
        viewport: { width: 390, height: 844 }, deviceScaleFactor: 2,
        isMobile: true, hasTouch: true,
      });
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Network.enable");
      await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
      await cdp.send("Network.emulateNetworkConditions", {
        offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 93_750,
      });
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
      const fonts = new Map();
      cdp.on("Network.responseReceived", (e) => {
        if (e.type === "Font") fonts.set(e.requestId, { path: new URL(e.response.url).pathname, bytes: 0 });
      });
      cdp.on("Network.loadingFinished", (e) => {
        if (fonts.has(e.requestId)) fonts.get(e.requestId).bytes = e.encodedDataLength;
      });
      await page.addInitScript(() => {
        let lcpMs = 0;
        let lcpElement = "";
        let group = 0;
        let groupStart = 0;
        let lastShift = 0;
        let cls = 0;
        const shifts = [];
        new PerformanceObserver((observer) => {
          for (const entry of observer.getEntries()) {
            lcpMs = entry.startTime;
            lcpElement = entry.element?.tagName ?? "";
          }
        }).observe({ type: "largest-contentful-paint", buffered: true });
        new PerformanceObserver((observer) => {
          for (const entry of observer.getEntries()) {
            if (entry.hadRecentInput) continue;
            const t = entry.startTime;
            if (!group || t - lastShift >= 1000 || t - groupStart >= 5000) {
              group = 0;
              groupStart = t;
            }
            group += entry.value;
            cls = Math.max(cls, group);
            lastShift = t;
            shifts.push({ t, value: entry.value, sources: entry.sources.map((src) => ({
              node: src.node?.nodeName, fromY: src.previousRect.y, toY: src.currentRect.y,
            })) });
          }
        }).observe({ type: "layout-shift", buffered: true });
        window.readDrashxPerf = () => ({ lcpMs, lcpElement, cls, shifts });
      });
      const response = await page.goto(origin + route, { waitUntil: "domcontentloaded" });
      assert.equal(response?.status(), 200, route);
      await page.getByRole("heading", { level: 1 }).filter({ hasText: heading }).waitFor();
      // Use a fixed observation window to include streamed layout and font swaps.
      await page.waitForTimeout(4500);
      const sample = await page.evaluate(() => ({
        ...window.readDrashxPerf(),
        fontPreloads: document.querySelectorAll('link[rel="preload"][as="font"]').length,
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      }));
      assert.ok(sample.lcpMs > 0, `LCP candidate missing: ${route}`);
      assert.equal(sample.overflow, false, `Horizontal overflow: ${route}`);
      console.log(JSON.stringify({ route, run, ...sample, fonts: [...fonts.values()] }));
    } finally {
      await browser.close();
    }
  }
}

// Local lab data only. Run against `next start` with bundled Bible fixtures;
// this does not measure production p75 or field INP.
import assert from "node:assert/strict";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";

import { localPerformanceOrigin, mobileBudgetFailures } from "./mobile-performance-budget.mjs";

const origin = localPerformanceOrigin(process.env.DRASHX_TEST_URL ?? "http://127.0.0.1:3218");
const repeat = Number(process.env.DRASHX_PERF_RUNS ?? 3);
assert(Number.isInteger(repeat) && repeat >= 1 && repeat <= 10,"Use 1–10 independent runs per route.");
const routes = [
  ["/", "Write Bible commentary beside the text."], ["/read/genesis/1", "Genesis 1"],
  ["/read/matthew/1", "Matthew 1"],
];
const executablePath = process.env.CHROMIUM_PATH ?? await bundled.executablePath();

const only = process.env.DRASHX_PERF_ROUTE;
assert(!only || routes.some(([route]) => route === only),"Unknown performance route");
let failed = false;
for (const [route, heading] of routes.filter(([route]) => !only || route === only)) {
  for (let run = 1; run <= repeat; run++) {
    const browser = await chromium.launch({ executablePath, args: bundled.args });
    try {
      const page = await browser.newPage({
        viewport: { width: 390, height: 844 }, deviceScaleFactor: 2,
        isMobile: true, hasTouch: true,
      });
      await page.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Network.enable");
      await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
      await cdp.send("Network.emulateNetworkConditions", {
        offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 93_750,
      });
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
      const fonts = new Map();
      let readerActionPosts = 0;
      page.on("request", request => {
        if (request.method() === "POST" && request.headers()["next-action"] && new URL(request.url()).pathname.startsWith("/read/")) readerActionPosts++;
      });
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
        const longTasks = [];
        let firstInput = null;
        const interactions = new Map();
        const interactionEvents = [];
        const animationFrames = [];
        const localPath = value => {
          if(!value)return "unknown";
          try {const url=new URL(value,location.origin);return url.origin===location.origin?url.pathname:"external";}catch{return "unknown";}
        };
        const eventDetails=entry=>({name:entry.name,startMs:entry.startTime,durationMs:entry.duration,inputDelayMs:entry.processingStart-entry.startTime,processingMs:entry.processingEnd-entry.processingStart,interactionId:entry.interactionId??0});
        const supported = PerformanceObserver.supportedEntryTypes;
        if(supported.includes("first-input"))new PerformanceObserver(observer=>{
          for(const entry of observer.getEntries()){firstInput=entry.duration;interactionEvents.push({...eventDetails(entry),entryType:"first-input"});}
        }).observe({type:"first-input",buffered:true});
        if(supported.includes("event"))new PerformanceObserver(observer=>{
          for(const entry of observer.getEntries())if(entry.interactionId){interactions.set(entry.interactionId,Math.max(interactions.get(entry.interactionId)??0,entry.duration));interactionEvents.push({...eventDetails(entry),entryType:"event"});}
        }).observe({type:"event",durationThreshold:16,buffered:true});
        if(supported.includes("longtask"))new PerformanceObserver(observer=>{
          for(const entry of observer.getEntries())longTasks.push({startMs:entry.startTime,durationMs:entry.duration,attribution:entry.attribution.map(a=>a.name)});
        }).observe({type:"longtask",buffered:true});
        if(supported.includes("long-animation-frame"))new PerformanceObserver(observer=>{
          for(const frame of observer.getEntries())animationFrames.push({startMs:frame.startTime,durationMs:frame.duration,blockingMs:frame.blockingDuration,
            firstInputMs:frame.firstUIEventTimestamp,scripts:frame.scripts.map(script=>({
              path:localPath(script.sourceURL),functionName:script.sourceFunctionName||"",durationMs:script.duration,
              forcedLayoutMs:script.forcedStyleAndLayoutDuration,invokerType:script.invokerType
            }))});
        }).observe({type:"long-animation-frame",buffered:true});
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
        window.readDrashxPerf = () => ({ lcpMs, lcpElement, cls, shifts, longTasks, firstInput, interactionMs:firstInput===null?null:Math.max(firstInput,...interactions.values()), interactionCount:interactions.size, interactionEvents, animationFrames });
      });
      const response = await page.goto(origin + route, { waitUntil: "domcontentloaded" });
      assert.equal(response?.status(), 200, route);
      assert.equal(new URL(page.url()).origin,origin,"Redirect outside local origin");
      await page.getByRole("heading", { level: 1 }).filter({ hasText: heading }).waitFor();
      // Use a fixed observation window to include streamed layout and font swaps.
      await page.waitForTimeout(4500);
      // Observe a real, non-networking control after paint; this one scripted
      // interaction is only a lab responsiveness proxy, never field INP.
      const control = route === "/"
        ? page.getByText("What can I do with DrashX?",{exact:true})
        : page.getByRole("combobox",{name:"Search DrashX",exact:true});
      await control.tap();
      await page.waitForTimeout(400);
      const sample = await page.evaluate(() => ({
        navigation: (()=>{const n=performance.getEntriesByType("navigation")[0];return n?{responseStart:n.responseStart,responseEnd:n.responseEnd,domInteractive:n.domInteractive,encodedBodySize:n.encodedBodySize}:null;})(),
        ...window.readDrashxPerf(),
        fontPreloads: document.querySelectorAll('link[rel="preload"][as="font"]').length,
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      }));
      const failures = mobileBudgetFailures(sample);
      failed ||= failures.length > 0;
      console.log(JSON.stringify({ route, run, ...sample, fonts: [...fonts.values()], readerActionPosts, failures,
        interactionMetric:"single synthetic first-input / Event Timing proxy, not field INP" }));
    } catch (error) {
      failed = true;
      console.error(JSON.stringify({route,run,error:String(error)}));
    } finally {
      await browser.close();
    }
  }
}

if (failed) process.exitCode = 1;

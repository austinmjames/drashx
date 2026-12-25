// #452: how long a tap takes to show something, on a local build with made-up data.
// Event Timing gives the time from tap to the next paint, a lab proxy for INP. It is not field INP.
import { writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { median } from "./perf-baseline-lib.mjs";

const origin = process.env.DRASHX_TEST_URL ?? "http://127.0.0.1:3218";
if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin)) throw new Error("Tap measurement is local only.");
const storageState = process.env.DRASHX_PERF_STORAGE, project = process.env.DRASHX_PERF_PROJECT, executablePath = process.env.CHROMIUM_PATH;
if (!storageState || !project || !executablePath) throw new Error("Set DRASHX_PERF_STORAGE, DRASHX_PERF_PROJECT and CHROMIUM_PATH.");
const runs = Number(process.env.DRASHX_PERF_RUNS ?? 3), widths = (process.env.DRASHX_PERF_WIDTHS ?? "390,1280").split(",").map(Number);
const home = `/projects/${project}`, editor = `${home}/commentary/genesis/1`;
const dialog = page => page.locator("dialog[open], [role=dialog]").locator("visible=true").first();
const button = (page, name) => page.getByRole("button", { name }).locator("visible=true").first();
/** Each tap: where it starts, what is tapped, and what must be visible for it to count as finished. */
const taps = [
  ["Open project switcher", editor, page => button(page, /project/i), dialog],
  ["Open chapter picker", editor, page => button(page, /^Choose book and chapter/), page => page.getByRole("button", { name: "Close", exact: false }).or(page.getByRole("link", { name: "50", exact: true })).locator("visible=true").first()],
  ["Open reader options", editor, page => button(page, "Reader options"), dialog],
  ["Select a verse", editor, page => page.locator('[id="Gen.1.3"]').first(), page => page.getByRole("heading", { name: "Genesis 1:3" }).locator("visible=true").first()],
  ["Go to Articles", editor, page => page.getByRole("link", { name: /Articles/ }).locator("visible=true").first(), page => page.getByRole("heading", { name: "Articles", level: 1 })],
  ["Go to Review", editor, page => page.getByRole("link", { name: /Review/ }).locator("visible=true").first(), page => page.getByRole("heading", { name: /Review/, level: 1 })],
];

const cells = [];
for (const width of widths) for (const [name, route, target, done] of taps) {
  const paint = [], finished = [];
  let failure = "";
  for (let run = 0; run < runs; run++) {
    const browser = await chromium.launch({ executablePath, args: ["--no-sandbox"] });
    try {
      const context = await browser.newContext({ storageState, viewport: { width, height: 844 }, isMobile: width < 768, hasTouch: width < 768 });
      const page = await context.newPage(), cdp = await context.newCDPSession(page);
      page.setDefaultTimeout(10_000);
      await page.addInitScript(() => {
        window.tapMs = 0;
        new PerformanceObserver(list => { for (const entry of list.getEntries()) if (entry.interactionId) window.tapMs = Math.max(window.tapMs, entry.duration); }).observe({ type: "event", durationThreshold: 16, buffered: true });
      });
      await page.goto(origin + route, { waitUntil: "load" });
      await page.waitForTimeout(1200);
      const item = target(page);
      await item.waitFor();
      await cdp.send("Network.enable");
      await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 93_750 });
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
      const started = Date.now(), verse = name === "Select a verse" ? { position: { x: 12, y: 12 } } : {};
      if (width < 768) await item.tap(verse); else await item.click(verse);
      const clicked = Date.now();
      await done(page).waitFor();
      finished.push(Date.now() - started);
      await page.waitForTimeout(400);
      paint.push(await page.evaluate(() => window.tapMs) || null);
      if (clicked - started > 5000) failure = "tap was slow to land";
    } catch (error) { failure = String(error.message).split("\n")[0]; }
    finally { await browser.close(); }
  }
  cells.push({ name, width, runs: finished.length, tapToPaintMs: median(paint.filter(value => value !== null)), finishedMs: median(finished), failure });
  console.error(`done ${name} ${width} ${failure}`);
}
if (process.env.DRASHX_PERF_OUT) writeFileSync(process.env.DRASHX_PERF_OUT, JSON.stringify(cells, null, 2));
console.log("| Tap | Width | Runs | Tap to next paint ms | Result visible ms |\n|---|---|---|---|---|");
for (const cell of cells) console.log(`| ${cell.name} | ${cell.width} | ${cell.runs} | ${cell.tapToPaintMs ?? "NOT MEASURED"} | ${cell.finishedMs ?? "NOT MEASURED"} |${cell.failure ? ` ${cell.failure}` : ""}`);

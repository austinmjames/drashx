// #26 / #332: real optimized guest pages at 100% and 200% text.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const port = process.env.DRASHX_TEST_PORT ?? "4592";
const apiPort = Number(process.env.DRASHX_TEST_API_PORT ?? "4593");
const base = "http://127.0.0.1:" + port;
// No hosted data or credentials: the guest has no session and sees native Scripture.
const api = createServer((req, res) => {
  const name = new URL(req.url, "http://localhost").pathname.split("/").at(-1);
  res.writeHead(name === "user" ? 401 : 200, { "Content-Type": "application/json" });
  res.end(name === "user" ? '{"message":"Not signed in"}' : "[]");
});
api.listen(apiPort, "127.0.0.1");
await once(api, "listening");
const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port], {
  env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", DRASHX_PUBLIC_METRICS_ENABLED: "0", NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:" + apiPort, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fixture", NEXT_PUBLIC_SUPABASE_ANON_KEY: "" },
  stdio: ["ignore", "inherit", "inherit"],
});
const routes = ["/", "/browse", "/legal/attributions", "/help/user-guide", "/read/genesis/1"];
const failures = [];
let browser;
try {
  let ready = false;
  for (let i = 0; i < 80 && !ready; i++) {
    try { ready = (await fetch(base + "/login", { signal: AbortSignal.timeout(3000) })).ok; } catch { await sleep(200); }
  }
  assert(ready, "optimized app did not start");
  browser = await chromium.launch({ executablePath: await bundled.executablePath(), args: bundled.args });
  for (const [width, colorScheme] of [[320, "light"], [390, "dark"], [1280, "light"]]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme, hasTouch: width < 768, isMobile: width < 768, serviceWorkers: "block" });
    await context.route("**/*", route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
    const page = await context.newPage();
    for (const path of routes) {
      try {
        assert.equal((await page.goto(base + path, { waitUntil: "domcontentloaded" })).status(), 200);
        await page.getByRole("navigation", { name: "Community links" }).waitFor();
        await page.evaluate(() => document.fonts.ready);
        for (const scale of [100, 200]) {
          await page.evaluate(value => { document.documentElement.style.fontSize = value + "%"; }, scale);
          for (const dir of ["ltr", "rtl"]) {
            await page.evaluate(value => { document.documentElement.dir = value; }, dir);
            const result = await page.evaluate(() => {
              const scroll = document.documentElement.scrollWidth;
              const offenders = Array.from(document.querySelectorAll("body *")).map(el => ({ el, box: el.getBoundingClientRect() }))
                .filter(({ el, box }) => box.width > 0 && box.height > 0 && getComputedStyle(el).position !== "fixed" && (box.right > document.documentElement.clientWidth + 1 || box.left < -1))
                .sort((a, b) => Math.max(b.box.right - document.documentElement.clientWidth, -b.box.left) - Math.max(a.box.right - document.documentElement.clientWidth, -a.box.left))
                .slice(0, 3).map(({ el }) => el.getAttribute("aria-label") || el.id || el.tagName);
              return { scroll, offenders };
            });
            const label = width + " " + colorScheme + " " + scale + "% " + dir + " " + path;
            if (result.scroll > width + 1) failures.push(label + ": " + result.scroll + "px " + result.offenders.join(", "));
            else console.log(label, "PASS");
            const community = page.getByRole("navigation", { name: "Community links" });
            const links = await community.getByRole("link").all();
            assert.equal(links.length, 2);
            for (const link of links) {
              const box = await link.boundingBox();
              assert(box && box.width >= 44 && box.height >= 44, label + ": social target");
            }
            if (path === "/help/user-guide") {
              const email = page.getByRole("main").getByRole("link", { name: "support@drashx.com", exact: true });
              assert.equal(await email.getAttribute("href"), "mailto:support@drashx.com");
              const box = await email.boundingBox();
              assert(box && box.height >= 44, label + ": support target");
              if (box.x < -1 || box.x + box.width > width + 1) failures.push(label + ": support link escapes viewport");
            }
            if (path === "/") {
              const start = page.getByRole("link", { name: "Get Started", exact: true }).last();
              const guide = page.getByRole("link", { name: "User Guide", exact: true });
              assert.equal(await start.getAttribute("href"), "/register?next=%2Fprojects%2Fnew");
              assert.equal(await guide.getAttribute("href"), "/help/user-guide");
              for (const link of [start, guide]) {
                const box = await link.boundingBox();
                assert(box && box.height >= 44, label + ": homepage target");
                if (box.x < -1 || box.x + box.width > width + 1) failures.push(label + ": homepage action escapes viewport");
              }
              // Expand a real FAQ with the keyboard; its prose must also fit.
              const summary = page.locator("section[aria-labelledby=faq-title] details > summary").first();
              await summary.focus();
              await page.keyboard.press("Enter");
              assert.equal(await summary.evaluate(el => el.parentElement.open), true, label + ": FAQ opens");
              if (await page.evaluate(() => document.documentElement.scrollWidth) > width + 1) failures.push(label + ": expanded FAQ overflows");
              await page.keyboard.press("Enter");
              assert.equal(await summary.evaluate(el => el.parentElement.open), false, label + ": FAQ closes");
            }
          }
        }
      } catch (error) {
        failures.push(width + " " + path + ": " + error.message);
      }
    }
    await context.close();
  }
  assert.equal(failures.length, 0, failures.join("\n"));
} finally {
  await browser?.close();
  app.kill("SIGTERM");
  api.close();
}

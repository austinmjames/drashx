import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import chromiumBin from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const port = process.env.DRASHX_TEST_PORT ?? "4364";
const origin = "http://127.0.0.1:" + port;
const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port], {
  env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", NEXT_PUBLIC_SUPABASE_URL: "", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "", NEXT_PUBLIC_SUPABASE_ANON_KEY: "" },
  stdio: "ignore",
});
let browser;
try {
  let ready = false;
  for (let attempt = 0; attempt < 80 && !ready; attempt++) {
    try { ready = (await fetch(origin, { signal: AbortSignal.timeout(3000) })).ok; } catch { await wait(150); }
  }
  assert.ok(ready, "optimized loopback build should be reachable");
  browser = await chromium.launch({ executablePath: await chromiumBin.executablePath(), args: chromiumBin.args });
  for (const width of [320, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: width === 320 ? "light" : "dark" });
    try {
      const page = await context.newPage();
      for (const [path, version] of [
        ["/", null], ["/help/user-guide", null], ["/legal/terms", "2026-12-14.2"],
        ["/legal/privacy", "2026-12-15.1"], ["/legal/acceptable-use", "2026-12-14.2"], ["/legal/attributions", null],
      ]) {
        assert.equal((await page.goto(origin + path)).status(), 200);
        const link = page.getByRole("link", { name: "Email support", exact: true });
        await link.waitFor();
        assert.equal(await link.getAttribute("href"), "mailto:support@drashx.com");
        const bounds = await link.boundingBox();
        assert.ok(bounds && bounds.x >= 0 && bounds.x + bounds.width <= width + 1, path + ": support stays within the viewport");
        assert.equal(await page.locator('a[href^="mailto:admin@drashx.com"]').count(), 0);
        assert.equal(await page.getByText("admin@drashx.com").count(), 0);
        const main = page.getByRole("main");
        if (path !== "/" && path !== "/legal/attributions") {
          const contact = main.getByRole("link", { name: "support@drashx.com", exact: true }).first();
          await contact.waitFor();
          assert.equal(await contact.getAttribute("href"), "mailto:support@drashx.com");
        }
        if (version) assert.ok((await main.innerText()).includes(version), path + ": existing document version is unchanged");
      }
      console.log(width + "px: six public surfaces, support links, and unchanged legal versions verified");
    } finally { await context.close(); }
  }
} finally {
  await browser?.close();
  next.kill("SIGTERM");
}

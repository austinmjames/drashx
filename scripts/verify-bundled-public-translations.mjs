import {selectMenuValue,readMenuValue} from "./select-menu-test-helper.mjs";
// Run with the curated ASV files installed; no credentials or database required.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import chromiumBundle from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const port = process.env.DRASHX_TEST_PORT ?? "4393";
const base = `http://127.0.0.1:${port}`;
const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", process.env.DRASHX_TEST_START ?? "dev", "-H", "127.0.0.1", "-p", port], {
  env: {
    ...process.env, NEXT_TELEMETRY_DISABLED: "1",
    NEXT_PUBLIC_SUPABASE_URL: "", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "", NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
  },
  stdio: ["ignore", "inherit", "inherit"],
});
let browser;
try {
  let ready = false;
  for (let i = 0; i < 120 && !ready; i++) {
    try { ready = (await fetch(base, { signal: AbortSignal.timeout(20000) })).ok; }
    catch { await new Promise(resolve => setTimeout(resolve, 200)); }
  }
  assert.ok(ready);
  const genesis = await (await fetch(base + "/api/read/genesis/1")).json();
  assert.equal(genesis.source, "files");
  assert.equal(genesis.verses[0].translation, "In the beginning God created the heaven and the earth.");
  assert.equal(genesis.verses[0].publicTranslationTexts.asv, "In the beginning God created the heavens and the earth.");
  const matthew = await (await fetch(base + "/api/read/matthew/17")).json();
  const omitted = matthew.verses.find(verse => verse.osisId === "Matt.17.21");
  assert.ok(omitted.translation);
  assert.equal(omitted.publicTranslationTexts?.asv, undefined);
  assert.ok(matthew.publicTranslationChoices.some(choice => choice.slug === "asv"));

  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (await chromiumBundle.executablePath()), args: chromiumBundle.args });
  for (const width of [390, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 850 }, isMobile: width < 768, hasTouch: width < 768, reducedMotion: "reduce" });
    const choose = async () => {
      await page.getByRole("button", { name: "Reader options", exact: true }).click();
      const panel = page.getByRole("dialog", { name: "Reader options", exact: true });
      const select = panel.getByRole("combobox", { name: "Translation edition", exact: true });
      assert.equal(await readMenuValue(select), "");
      await selectMenuValue(select,"asv");
      await panel.getByRole("button", { name: "Close options" }).click();
    };
    await page.goto(base + "/read/genesis/1");
    await page.locator('[id="Gen.1.1"]').getByText(genesis.verses[0].translation, { exact: true }).waitFor();
    await choose();
    await page.locator('[id="Gen.1.1"]').getByText(genesis.verses[0].publicTranslationTexts.asv, { exact: true }).waitFor();

    await page.goto(base + "/read/matthew/17?v=21");
    await choose();
    const missing = page.locator('[id="Matt.17.21"]');
    await missing.getByText(omitted.translation, { exact: true }).waitFor();
    await missing.getByText("Default text shown. Not available in American Standard Version (1901).", { exact: true }).waitFor();
    await page.close();
    console.log(`Bundled ASV works offline from Supabase and labels the omitted Matthew 17:21 at ${width}px.`);
  }
} finally {
  await browser?.close();
  next.kill();
}

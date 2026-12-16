import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import chromiumBundle from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const genesis = JSON.parse(readFileSync("data/texts/tanakh/genesis.json", "utf8")).verses;
const john = JSON.parse(readFileSync("data/texts/nt/john.json", "utf8")).verses;
const userId = "00000000-0000-4000-8000-000000000411";
const user = { id: userId, email: "reader-fixture@example.test", aud: "authenticated", user_metadata: {}, app_metadata: {} };
const project = { id: 1, slug: "references-fixture", title: "References fixture", owner_id: userId };
const term = /א(?:לוהים|להים)(?=$|[^א-ת])/;
const hebrew = genesis.filter(verse => term.test(verse.original.replace(/\p{M}/gu, ""))).slice(0, 24);
assert.equal(hebrew.length, 24);
const greek = john.filter(verse => ["John.1.1", "John.1.14"].includes(verse.osisId));
const rows = (values, offset) => values.map((verse, index) => ({ id: index + offset, osis_id: verse.osisId, original_text: verse.original }));
const indexed = [...rows(hebrew, 1), ...rows(greek, 500)];
const requested = [];
const fixture = createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  const entity = url.pathname.split("/").at(-1);
  const query = url.searchParams;
  const eq = key => query.get(key)?.replace(/^eq\./, "");
  function send(data, status = 200) {
    if (req.headers.accept?.includes("object") && Array.isArray(data)) data = data[0] ?? null;
    res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(data));
  }
  if (entity === "user") return send(user);
  if (entity === "legal_acceptances") return send(["terms", "privacy", "acceptable-use"].map(slug => ({ slug, version: slug === "privacy" ? "2026-12-15.1" : "2026-12-14.2" })));
  if (entity === "profiles") return send([{ id: userId, full_name: "Fixture", details_prompted_at: "2026-01-01", reader_prefs: null }]);
  if (entity === "projects") return send([project]);
  if (entity === "project_members") return send([{ role: "owner", user_id: userId, project_id: project.id }]);
  if (entity === "verses" && query.get("select")?.includes("verse_tokens!inner")) {
    const language = eq("chapters.books.works.language_code");
    requested.push({ language, strong: query.get("verse_tokens.or"), lemma: eq("verse_tokens.lemma") });
    const after = Number(query.get("id")?.replace(/^gt\./, "") ?? 0);
    const hebrewQuery = language === "hbo" && query.get("verse_tokens.or")?.includes("lexicon_id.eq.H430");
    const greekQuery = language === "grc" && eq("verse_tokens.lemma") === "λόγος";
    return send((hebrewQuery ? indexed.filter(row => row.id < 500) : greekQuery ? indexed.filter(row => row.id >= 500) : [])
      .filter(row => row.id > after).slice(0, Number(query.get("limit"))));
  }
  if (entity === "verses" && eq("osis_id")) return send(indexed.filter(item => item.osis_id === eq("osis_id")));
  if (entity === "verse_tokens") {
    const id = Number(eq("verse_id"));
    return send(id >= 500 ? [{ position: 5, surface: "λόγος", lemma: "λόγος", gloss: "word" }]
      : [{ position: 2, surface: "אֱלֹהִים", lexicon_id: "H430", lemma: "אֱלֹהִים", gloss: "God" }]);
  }
  return send([]);
});
fixture.listen(Number(process.env.DRASHX_TEST_API_PORT) || 0, "127.0.0.1");
await once(fixture, "listening");
const port = process.env.DRASHX_TEST_PORT ?? "4385";
const base = `http://127.0.0.1:${port}`;
const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", process.env.DRASHX_TEST_START ?? "dev", "-H", "127.0.0.1", "-p", port], {
  env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${fixture.address().port}`, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fixture" },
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
  const first = await (await fetch(base + "/api/read/tokens/Gen.1.1/references?position=2")).json();
  assert.equal(first.matches.length, 20);
  assert.equal(first.next, 20);
  assert.equal(first.matches[0].translation, genesis[0].translation);
  assert.equal(first.matches[0].original, genesis[0].original);
  assert.equal(first.matches[0].lang, "he");
  const later = await (await fetch(base + "/api/read/tokens/Gen.1.1/references?position=2&after=20")).json();
  assert.equal(later.matches.length, 4);
  assert.equal(later.next, null);
  const greekRows = await (await fetch(base + "/api/read/tokens/John.1.1/references?position=5")).json();
  assert.deepEqual(greekRows.matches.map(hit => [hit.osisId, hit.lang]), [["John.1.1", "grc"], ["John.1.14", "grc"]]);
  assert.equal((await fetch(base + "/api/read/tokens/Gen.1.1/references?position=x")).status, 404);
  assert.deepEqual(await (await fetch(base + "/api/read/tokens/Gen.1.1/references?position=1")).json(), { indexed: false, matches: [], next: null });

  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (await chromiumBundle.executablePath()), args: chromiumBundle.args });
  for (const width of [390, 1280]) {
    const mobile = width < 768;
    const page = await browser.newPage({ viewport: { width, height: 850 }, isMobile: mobile, hasTouch: mobile, reducedMotion: "reduce" });
    page.setDefaultTimeout(12000);
    const failures = [];
    page.on("pageerror", error => failures.push(error.message));
    if (!mobile) {
      const encode = data => Buffer.from(JSON.stringify(data)).toString("base64url");
      const expires_at = Math.floor(Date.now() / 1000) + 3600;
      const access_token = [encode({ alg: "HS256" }), encode({ sub: userId, exp: expires_at }), "fixture"].join(".");
      await page.context().addCookies([{ url: base, name: "sb-127-auth-token", value: `base64-${encode({ access_token, expires_at, refresh_token: "fixture", user })}` }]);
    }
    const route = mobile ? "/read/genesis/1" : "/projects/references-fixture/commentary/genesis/1";
    await page.goto(base + route);
    const word = page.locator('[id="Gen.1.1"] button[data-word-study]').nth(2);
    const card = page.getByRole("dialog", { name: /Lexicon entry/ });
    const info = card.getByRole("tab", { name: "Info", exact: true });
    const references = card.getByRole("tab", { name: "References", exact: true });
    await word.waitFor();
    if (mobile) await word.tap(); else { await word.focus(); await word.press("ArrowDown"); }
    try { await info.waitFor(); }
    catch (error) { console.error({ width, failures, url: page.url(), focused: await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 250)), open: await word.getAttribute("aria-expanded") }); throw error; }
    await card.getByText("Pronunciation", { exact: true }).waitFor();
    assert.equal(await word.getAttribute("aria-expanded"), "true");
    if (mobile) await references.tap(); else await info.press("ArrowRight");
    await card.getByRole("link", { name: "Genesis 1:1", exact: true }).waitFor();
    assert.equal(await references.getAttribute("aria-selected"), "true");
    assert.ok(await card.getByText(genesis[0].translation, { exact: true }).isVisible());
    const original = card.getByRole("button", { name: "Original", exact: true });
    if (mobile) await original.tap(); else await original.click();
    await card.locator('p[lang="he"][dir="rtl"]').first().waitFor();
    const link = card.getByRole("link", { name: "Genesis 1:2", exact: true });
    const destination = mobile ? "/read/genesis/1?v=2" : "/projects/references-fixture/commentary/genesis/1?v=2#verse-number-2";
    assert.equal(await link.getAttribute("href"), destination);
    const more = card.getByRole("button", { name: "Load more references" });
    assert.ok(await more.isVisible());
    if (!mobile) {
      await more.click();
      await card.getByRole("status").filter({ hasText: "24 references loaded." }).waitFor();
    }
    await page.keyboard.press("Escape");
    await card.waitFor({ state: "detached" });
    assert.equal(await word.getAttribute("aria-expanded"), "false");
    if (!mobile) {
      await word.press("ArrowDown");
      await references.click();
      await link.click();
      await page.waitForURL(url => url.pathname === route && url.searchParams.get("v") === "2");
    }
    await page.close();
    console.log(`Real reader word Info/References, focus and language control verified at ${width}px.`);
  }
  assert.ok(requested.some(item => item.language === "grc" && item.lemma === "λόγος"));
} finally {
  await browser?.close();
  next.kill();
  fixture.closeAllConnections();
  fixture.close();
}

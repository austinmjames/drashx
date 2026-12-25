import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const legacy=documentBySlug("privacy");
const current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
const fixturePublication=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];
import {selectMenuValue,readMenuValue} from "./select-menu-test-helper.mjs";
// Real reader and public API against disposable two-edition Supabase fixtures.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import chromiumBundle from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const userId = "00000000-0000-4000-8000-000000007011";
const user = { id: userId, email: "edition-reader@example.test", aud: "authenticated", role: "authenticated", user_metadata: {}, app_metadata: {} };
const project = { id: 12, slug: "translation-fixture", title: "Translation fixture", owner_id: userId };
const books = [{ id: 1, slug: "genesis", osis_code: "Gen", work_id: 1 }, { id: 2, slug: "exodus", osis_code: "Exod", work_id: 1 }];
const calls = [];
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
  if (entity === "legal_documents")return send(fixturePublication);
  if (entity === "legal_acceptances") return send(["terms", "privacy", "acceptable-use"].map(slug => ({ slug, version: slug === "privacy" ? notice.version : "2026-12-14.2" })));
  if (entity === "profiles") return send([{ id: userId, full_name: "Fixture", details_prompted_at: "2026-01-01", reader_prefs: null }]);
  if (entity === "projects") return send([project]);
  if (entity === "project_members") return send([{ role: "owner", user_id: userId, project_id: project.id }]);
  if (entity === "books") return send(books.filter(book => eq("slug") === book.slug || eq("osis_code") === book.osis_code));
  if (entity === "chapters") {
    const number = Number(eq("number"));
    return send([{ id: Number(eq("book_id")) * 100 + number, number }]);
  }
  if (entity === "work_base_translations") return send([{ translation_id: 1, translations: { title: "Base English" } }]);
  if (entity === "translations") {
    const id = eq("verse_translations.verses.chapters.book_id");
    calls.push(id);
    assert.equal(eq("license"), "public-domain");
    assert.equal(eq("language_code"), "en");
    assert.equal(query.get("verse_translations.limit"), "1");
    return send(id === "1" ? [{ id: 1, slug: "base", title: "Base English" }, { id: 2, slug: "second", title: "Second English (fixture)" }]
      : [{ id: 1, slug: "base", title: "Base English" }]);
  }
  if (entity === "verses" && eq("chapter_id")) {
    const id = Number(eq("chapter_id"));
    const book = books.find(item => item.id === Math.floor(id / 100));
    const chapter = id % 100;
    if (!book) return send([]);
    return send(Array.from({ length: 26 }, (_, i) => ({
      id: id * 100 + i + 1, number: i + 1, osis_id: `${book.osis_code}.${chapter}.${i + 1}`,
      original_text: "בְּרֵאשִׁית",
      verse_translations: [
        { translation_id: 1, body: `Base ${book.slug} ${chapter}, verse ${i + 1}` },
        ...(book.id === 1 && i !== 1 ? [{ translation_id: 2, body: `Alternate ${book.slug} ${chapter}, verse ${i + 1}` }] : []),
      ],
    })));
  }
  if (entity === "project_translation_settings") return send({ code: "PGRST205", message: "Not installed in compatibility fixture" }, 404);
  if (entity === "project_verse_translations") {
    return send([{ verse_id: 10101, body: "My project revision", is_edited: true },
      { verse_id: 10103, body: "Unedited seeded row", is_edited: false }]);
  }
  return send([]);
});
fixture.listen(Number(process.env.DRASHX_FIXTURE_API_PORT) || 0, "127.0.0.1");
await once(fixture, "listening");
const port = process.env.DRASHX_TEST_PORT ?? "4392";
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
  const data = async (book, chapter) => (await fetch(`${base}/api/read/${book}/${chapter}`)).json();
  const genesis = await data("genesis", 1);
  assert.equal(genesis.verses[0].translation, "Base genesis 1, verse 1");
  assert.equal(genesis.verses[0].publicTranslationTexts.second, "Alternate genesis 1, verse 1");
  assert.equal(genesis.verses[1].publicTranslationTexts?.second, undefined);
  assert.ok(genesis.publicTranslationChoices.some(item => item.slug === "second"));
  assert.ok(!genesis.publicTranslationChoices.some(item => item.slug === "base"));
  assert.equal((await data("genesis", 2)).verses[0].publicTranslationTexts.second, "Alternate genesis 2, verse 1");
  const exodus = await data("exodus", 1);
  assert.ok(!exodus.publicTranslationChoices?.some(item => item.slug === "second"));
  assert.ok(calls.includes("1") && calls.includes("2"));

  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (await chromiumBundle.executablePath()), args: chromiumBundle.args });
  for (const [width, isProject, colorScheme] of [[390, false, "light"], [390, true, "dark"], [1280, true, "light"], [1280, false, "dark"]]) {
    const mobile = width < 768;
    const page = await browser.newPage({ viewport: { width, height: 850 }, isMobile: mobile, hasTouch: mobile, reducedMotion: "reduce", colorScheme });
    if (isProject) {
      const encode = data => Buffer.from(JSON.stringify(data)).toString("base64url");
      const expires_at = Math.floor(Date.now() / 1000) + 3600;
      const access_token = [encode({ alg: "HS256" }), encode({ sub: userId, exp: expires_at }), "fixture"].join(".");
      await page.context().addCookies([{ url: base, name: "sb-127-auth-token", value: `base64-${encode({ access_token, expires_at, refresh_token: "fixture", user })}` }]);
    }
    const path = isProject ? "/projects/translation-fixture/commentary/genesis" : "/read/genesis";
    const panel = page.getByRole("dialog", { name: "Reader options" });
    const selector = panel.getByRole("combobox", { name: isProject ? "Compare translation" : "Translation edition", exact: true });
    const verse = (chapter, number) => page.locator(`[id="Gen.${chapter}.${number}"]`);
    const open = async () => {
      await page.locator('[data-reader-sticky-header][data-reader-active="true"]:visible').getByRole("button", { name: "Reader options", exact: true }).click();
      await panel.waitFor();
    };
    await page.goto(`${base}${path}/1`);
    await verse(1, 3).getByText("Base genesis 1, verse 3", { exact: true }).waitFor();
    await open();
    const languages = panel.getByRole("group", { name: "Languages", exact: true });
    const hebrew = panel.getByRole("group", { name: "Hebrew options", exact: true });
    const vowels = hebrew.getByRole("switch", { name: "Vowels", exact: true });
    const cantillation = hebrew.getByRole("switch", { name: "Cantillation marks", exact: true });
    await hebrew.waitFor();
    assert((await languages.boundingBox()).y < (await selector.boundingBox()).y);
    assert((await panel.getByRole("group", { name: "Layout", exact: true }).boundingBox()).y < (await selector.boundingBox()).y);
    for (const toggle of [vowels, cantillation]) {
      await toggle.press("Space");
      assert.equal(await toggle.isChecked(), false);
      const metrics = await toggle.evaluate(input => {
        const el = input.closest("label");
        const track = el.querySelector("[data-switch-track]");
        const thumb = el.querySelector("[data-switch-thumb]");
        const panel = el.closest("[data-reader-options]");
        function luminance(color) {
          const channels = color.match(/[\d.]+/g).slice(0, 3).map(x => Number(x) / 255)
            .map(x => x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
          return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
        }
        const ratio = (a, b) => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05);
        const t = getComputedStyle(track), u = getComputedStyle(thumb);
        return {
          thumb: ratio(u.backgroundColor, t.backgroundColor),
          edge: ratio(t.borderTopColor, getComputedStyle(panel).backgroundColor),
          height: el.getBoundingClientRect().height,
          offSymbol: getComputedStyle(thumb.querySelector("svg.lucide-minus")).display !== "none",
        };
      });
      assert(metrics.thumb >= 3 && metrics.edge >= 3 && metrics.height >= 44 && metrics.offSymbol, JSON.stringify(metrics));
    }
    if (process.env.DRASHX_OPTIONS_SHOTS) await panel.screenshot({ path: `${process.env.DRASHX_OPTIONS_SHOTS}/reader-options-${width}-${colorScheme}.png` });
    await languages.getByRole("button", { name: "English", exact: true }).click();
    assert.equal(await hebrew.count(), 0);
    await languages.getByRole("button", { name: "Hebrew", exact: true }).click();
    await hebrew.waitFor();
    assert.equal(await vowels.getAttribute("aria-checked"), "false");
    assert.equal(await cantillation.getAttribute("aria-checked"), "false");
    assert.equal(await readMenuValue(selector), "");
    await selectMenuValue(selector,"asv");
    assert.equal(await languages.getByRole("button", { name: "Both", exact: true }).getAttribute("aria-pressed"), "true");
    await panel.getByRole("button", { name: "Close options" }).click();
    await verse(1, 1).getByText(genesis.verses[0].publicTranslationTexts.asv, { exact: true }).waitFor();
    if (isProject) await verse(1, 1).getByText("My project revision", { exact: true }).waitFor();
    await open();
    assert.equal(await readMenuValue(selector), "asv");
    await selectMenuValue(selector,"second");
    await panel.getByRole("button", { name: "Close options" }).click();
    await verse(1, 3).getByText("Alternate genesis 1, verse 3", { exact: true }).waitFor();
    await verse(1, 2).getByText("Base genesis 1, verse 2", { exact: true }).waitFor();
    await verse(1, 2).getByText(isProject ? "This verse isn’t available in this edition." : "Default text shown. Not available in Second English (fixture).", { exact: true }).waitFor();
    assert.equal(await verse(1, 1).getByText(/Default text shown/).count(), 0);
    await verse(1, 1).getByText(isProject ? "My project revision" : "Alternate genesis 1, verse 1", { exact: true }).waitFor();
    if (isProject) {
      assert.equal(await verse(1, 3).getByText("Unedited seeded row", { exact: true }).count(), 0);
      await verse(1, 3).getByText("Base genesis 1, verse 3", { exact: true }).waitFor();
      await verse(1, 1).getByText("Alternate genesis 1, verse 1", { exact: true }).waitFor();
      await verse(1, 1).getByText("Edited", { exact: true }).waitFor();
      if (!mobile) {
        await verse(1, 3).getByRole("button", { name: "Edit translation for Genesis 1:3", exact: true }).click();
        assert.equal(await verse(1, 3).getByRole("textbox", { name: "English translation", exact: true }).evaluate(el=>el instanceof HTMLTextAreaElement?el.value:el.textContent?.trim()),
          "Base genesis 1, verse 3");
      }
      await page.goto(`${base}${path}/1`);
      await verse(1, 3).getByText("Alternate genesis 1, verse 3", { exact: true }).waitFor();
      assert.equal(await page.evaluate(() => localStorage.getItem("drashx-public-translation:genesis")), null);
    }

    // Load the next chapter through the continuous reader, not a manual page reload.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await verse(2, 1).getByText("Alternate genesis 2, verse 1", { exact: true }).waitFor();
    await page.goto(`${base}${path}/2`);
    await verse(2, 1).getByText("Alternate genesis 2, verse 1", { exact: true }).waitFor();
    await open();
    assert.equal(await readMenuValue(selector), "second");
    await selectMenuValue(selector,"");
    await panel.getByRole("button", { name: "Close options" }).click();
    await verse(2, 1).getByText("Base genesis 2, verse 1", { exact: true }).waitFor();

    // Matthew intentionally crosses collections, so an automatically loaded
    // adjacent book cannot change the active test chapter while the menu opens.
    const unrelated = isProject ? "/projects/translation-fixture/commentary/matthew/1" : "/read/matthew/1";
    await page.goto(base + unrelated);
    await page.getByText("Current passage: Matthew 1",{exact:true}).waitFor({state:"attached"});
    await page.getByPlaceholder("Search DrashX",{exact:true}).waitFor();
    await open();
    await panel.locator("select[aria-label] option[value=asv]").waitFor({ state: "attached" });
    assert.equal(await panel.getByRole("option", { name: "Second English (fixture)" }).count(), 0);
    const greek = panel.getByRole("group", { name: "Languages", exact: true });
    await greek.getByRole("button", { name: "Original", exact: true }).click();
    assert.equal(await hebrew.count(), 0);
    await page.close();
    console.log(`${isProject ? "Project" : "Public"} reader at ${width}px ${colorScheme}: edition, comparison, Hebrew visibility and switch contrast passed.`);
  }
} finally {
  await browser?.close();
  next.kill();
  fixture.closeAllConnections();
  fixture.close();
}

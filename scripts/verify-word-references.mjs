import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import chromiumBundle from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import {documentBySlug,documentBody,requiredDocuments} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const legacy=documentBySlug("privacy"),current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
const legal=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];

const genesis = JSON.parse(readFileSync("data/texts/tanakh/genesis.json", "utf8")).verses;
const exodus = JSON.parse(readFileSync("data/texts/tanakh/exodus.json", "utf8")).verses.slice(0, 3);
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
// Every Genesis match counts once, plus two verses that hold the word twice.
const bookTimes = [{ book: "Gen", times: 26 }, { book: "Exod", times: 3 }];
let slowExodus = false;
const requested = [];
const fixture = createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const entity = url.pathname.split("/").at(-1);
  const query = url.searchParams;
  const eq = key => query.get(key)?.replace(/^eq\./, "");
  function send(data, status = 200) {
    if (req.headers.accept?.includes("object") && Array.isArray(data)) data = data[0] ?? null;
    res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(data));
  }
  if (entity === "user") return send(user);
  if (entity === "legal_documents") return send(legal);
  if (entity === "legal_acceptances") return send(requiredDocuments().map(d=>({slug:d.slug,version:d.slug==="privacy"?notice.version:d.version})));
  if (entity === "profiles") return send([{ id: userId, full_name: "Fixture", details_prompted_at: "2026-01-01", reader_prefs:{theme:"system",layout:"side",show:"both",fontStep:1,originalFontStep:null,vowels:true,cantillation:true} }]);
  if (entity === "projects") return send([project]);
  if (entity === "project_members") return send([{ role: "owner", user_id: userId, project_id: project.id }]);
  if (entity === "reader_word_reference_books") {
    const chunks = [];
    for await (const part of req) chunks.push(part);
    const {p_work:work,p_kind:kind,p_term:term,p_after:after,p_book:book,p_counts:counts} = JSON.parse(Buffer.concat(chunks));
    requested.push({work,kind,term,book,after,counts});
    if (slowExodus && book === "Exod") await new Promise(resolve => setTimeout(resolve, 1500));
    const all = work === "tanakh" && kind === "strong" && term === "H430" ? [...indexed.filter(row => row.id < 500), ...rows(exodus, 100)] :
      work === "tanakh" && kind === "lexicon" && term === "H1961 · H216" ? indexed.filter(row => row.osis_id === "Gen.1.3") :
      work === "nt" && kind === "lemma" && term === "λόγος" ? indexed.filter(row => row.id >= 500) : [];
    const books = term === "H430" ? bookTimes : all.length ? [{ book: all[0].osis_id.split(".")[0], times: all.length }] : [];
    return send({ rows: all.filter(row => row.id > after && (!book || row.osis_id.startsWith(book + "."))).slice(0, 21), books: counts ? books : null });
  }
  if (entity === "verses" && eq("osis_id")) {
    const matched=indexed.find(item=>item.osis_id===eq("osis_id"));
    if(query.get("select")?.startsWith("verse_tokens(")){
      assert.equal(query.get("verse_tokens.order"),"position.asc");
      if(!matched)return send(null);
      return send([{verse_tokens:matched.id>=500?[{position:5,surface:"λόγος",lemma:"λόγος",gloss:"word"}]:
        [{position:2,surface:"אֱלֹהִים",lexicon_id:"H430",lemma:"אֱלֹהִים",gloss:"God"},
         ...(matched.osis_id==="Gen.1.3"?[{position:4,surface:"וַיְהִי־אוֹר",lexicon_id:"H1961 · H216"}]:[])]}]);
    }
    return send(matched?[matched]:[]);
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
  assert.equal(later.matches.length, 7);
  assert.equal(later.next, null);
  assert.equal(later.books, undefined, "counts come with the first page only");
  assert.deepEqual(first.books, [{ book: "genesis", title: "Genesis", times: 26 }, { book: "exodus", title: "Exodus", times: 3 }]);
  const onlyExodus = await (await fetch(base + "/api/read/tokens/Gen.1.1/references?position=2&book=exodus")).json();
  assert.deepEqual([onlyExodus.matches.map(hit => hit.book), onlyExodus.next, onlyExodus.books], [["exodus", "exodus", "exodus"], null, undefined]);
  const before = requested.length;
  assert.deepEqual(await (await fetch(base + "/api/read/tokens/Gen.1.1/references?position=2&book=john")).json(), { indexed: true, matches: [], next: null });
  assert.equal(requested.length, before, "a book from another work never reaches the database");
  assert.equal((await fetch(base + "/api/read/tokens/Gen.1.1/references?position=2&book=x%22")).status, 404);
  const compound = await (await fetch(base + "/api/read/tokens/Gen.1.3/references?position=4")).json();
  assert.equal(compound.matches.length,1);
  assert.equal(compound.matches[0].osisId,"Gen.1.3");
  assert.ok(requested.some(row=>row.kind==="lexicon" && row.term==="H1961 · H216"));
  const greekRows = await (await fetch(base + "/api/read/tokens/John.1.1/references?position=5")).json();
  assert.deepEqual(greekRows.matches.map(hit => [hit.osisId, hit.lang]), [["John.1.1", "grc"], ["John.1.14", "grc"]]);
  assert.equal((await fetch(base + "/api/read/tokens/Gen.1.1/references?position=x")).status, 404);
  assert.deepEqual(await (await fetch(base + "/api/read/tokens/Gen.1.1/references?position=1")).json(), { indexed: false, matches: [], next: null });

  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (await chromiumBundle.executablePath()), args: chromiumBundle.args });
  for (const width of [320, 390, 768, 1280]) {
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
    await page.goto(base + route, {waitUntil:"networkidle"});
    const word = page.locator('[id="Gen.1.1"] button[data-word-study]').nth(2);
    const card = page.getByRole("dialog", { name: /Lexicon entry/ });
    const info = card.getByRole("tab", { name: "Info", exact: true });
    const references = card.getByRole("tab", { name: "References", exact: true });
    try{await word.waitFor();}catch(error){console.error({width,url:page.url(),main:(await page.locator("body").innerText()).slice(0,500),failures});throw error;}
    if (mobile) await word.tap(); else { await word.focus(); await word.press("ArrowDown"); }
    try { await info.waitFor(); }
    catch (error) { console.error({ width, failures, url: page.url(), focused: await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 250)), open: await word.getAttribute("aria-expanded") }); throw error; }
    await card.getByText("Pronunciation", { exact: true }).waitFor();
    assert.equal(await word.getAttribute("aria-expanded"), "true");
    if (mobile) await references.tap(); else await info.press("ArrowRight");
    const referenceList = card.getByRole("tabpanel", { name: "References" });
    const firstLink = referenceList.getByRole("link").first();
    try { await firstLink.waitFor(); }
    catch(error) { console.error({width, card:await card.first().evaluateAll(items=>items.map(item=>item.textContent)), url:page.url(), failures}); throw error; }
    assert.equal(await references.getAttribute("aria-selected"), "true");
    assert.ok(await card.getByText(genesis[0].translation, { exact: true }).isVisible());
    if (!mobile) {
      const box = await card.boundingBox();
      assert.ok(box && box.width <= 321, "Desktop word card must render at its constrained width.");
      assert.equal(await card.evaluate(el=>getComputedStyle(el).position), "fixed");
    }
    const original = card.getByRole("button", { name: "Original", exact: true });
    if (mobile) await original.tap(); else await original.click();
    await card.locator('p[lang="he"][dir="rtl"]').first().waitFor();
    const link = referenceList.getByRole("link").nth(1);
    const destination = mobile ? "/read/genesis/1?v=2" : "/projects/references-fixture/commentary/genesis/1?v=2#verse-number-2";
    assert.equal(await link.getAttribute("href"), destination);
    const more = card.getByRole("button", { name: "Load more references" });
    assert.ok(await more.isVisible());
    const book = card.getByRole("combobox", { name: "Book", exact: true });
    const names = () => referenceList.getByRole("link").allInnerTexts();
    assert.equal(await book.innerText(), "All books (29)");
    assert.ok((await book.boundingBox()).height >= 44);
    const pick = async label => { await book.click(); await card.getByRole("option", { name: label }).click(); };
    await pick("Exodus (3)");
    await card.getByRole("status").filter({ hasText: "3 references loaded." }).waitFor();
    assert.ok((await names()).every(name => name.includes("Exodus")));
    assert.ok(await card.locator('p[lang="he"][dir="rtl"]').first().isVisible(), "the filter keeps the chosen text");
    assert.equal(await more.count(), 0);
    assert.ok(await book.evaluate(el => el === document.activeElement), "focus stays on the filter");
    if (!mobile) {
      // A listbox may be positioned outside the card. When the result shrinks
      // it may disappear above another reader word without a new user click.
      const otherWord = page.locator('[id="Gen.1.1"] button[data-word-study]').nth(1);
      await otherWord.dispatchEvent("pointerover", {pointerType:"mouse", bubbles:true});
      await page.waitForTimeout(350);
      assert.equal(await word.getAttribute("aria-expanded"), "true", "focused book selection survives pointer re-hit on underlying scripture");
      assert.equal(await otherWord.getAttribute("aria-expanded"), "false");
      assert.equal(await references.getAttribute("aria-selected"), "true");
      assert.equal(await book.getAttribute("data-value"), "exodus");
    }
    if (process.env.DRASHX_SHOTS) await page.screenshot({ path: `${process.env.DRASHX_SHOTS}/word-books-${width}.png` });
    // A slow answer for a book already left must not replace the new choice.
    await pick("Genesis (26)");
    await card.getByRole("status").filter({ hasText: "20 references loaded." }).waitFor();
    slowExodus = true;
    await pick("Exodus (3)");
    await pick("All books (29)");
    await card.getByRole("status").filter({ hasText: "20 references loaded." }).waitFor();
    await page.waitForTimeout(1900);
    slowExodus = false;
    assert.ok((await names())[0].includes("Genesis"));
    await more.click();
    await card.getByRole("status").filter({ hasText: "27 references loaded." }).waitFor();
    assert.ok((await names()).at(-1).includes("Exodus"));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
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
  assert.ok(requested.some(item => item.work === "nt" && item.kind === "lemma" && item.term === "λόγος"));
} finally {
  await browser?.close();
  next.kill();
  fixture.closeAllConnections();
  fixture.close();
}

import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const legacy=documentBySlug("privacy");
const current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
const fixturePublication=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];
// Citing a saved source while writing (#156): in commentary, in an article and in a footnote, and never for a viewer.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import { normalizeCitation } from "../lib/citation-records.ts";
import { formatSources } from "../lib/source-formatting.ts";
import { selectMenuValue } from "./select-menu-test-helper.mjs";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const editor = "00000000-0000-4000-8000-000000000811";
const viewer = "00000000-0000-4000-8000-000000000822";
const project = { id: 9, slug: "reader-fixture", title: "Reader fixture", description: "Synthetic project", owner_id: editor, created_at: "2026-01-01", updated_at:"2026-01-01" };
const user = id => ({ id, email: "reader@example.test", aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01" });
const enc = data => Buffer.from(JSON.stringify(data)).toString("base64url");
function session(id) {
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const access = [enc({ alg: "HS256", typ: "JWT" }), enc({ exp: expires, sub: id }), "fixture"].join(".");
  return "base64-" + enc({ access_token: access, refresh_token: "fixture", expires_at: expires, user: user(id) });
}
const saved = [
  { kind: "book", title: "Ich und Du", authors: ["Buber, Martin"], year: 1923, publisher: "Insel", place: "Leipzig" },
  { kind: "article", title: "עיונים", authors: ["כהן, דוד"], containerTitle: "תרביץ", year: 1950 },
  { kind: "book", title: "Never cited", authors: ["Reed, Ada"], year: 2010 },
].map(row => normalizeCitation(row).record);
const [buber, cohen] = ["Buber, Martin", "כהן, דוד"].map(name => formatSources(saved, "author-date").find(row => row.source.authors[0] === name));
const fixture = createServer(async (req, res) => {
  const path = new URL(req.url, "http://localhost");
  let id;
  try { id = JSON.parse(Buffer.from(req.headers.authorization.split(".")[1], "base64url")).sub; } catch {}
  const role = id === editor ? "owner" : id === viewer ? "viewer" : null;
  function send(data, status = 200) {
    if (req.headers.accept?.includes("object") && Array.isArray(data)) data = data[0] ?? null;
    res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(data));
  }
  switch (path.pathname.split("/").at(-1)) {
    case "user": return role ? send(user(id)) : send({ message: "Sign in required" }, 401);
    case "profiles": return send(role ? [{ id, full_name: role, details_prompted_at: "2026-01-01" }] : []);
    case "legal_documents": return send(fixturePublication);
    case "legal_acceptances": return send(["terms", "privacy", "acceptable-use"].map(slug => ({ slug, version: slug === "privacy" ? "2026-12-20.1" : "2026-12-14.2" })));
    case "projects":
      return send(role ? [project] : []);
    case "project_progress": return role ? send({commentaries:0,unresolvedReplies:0,articleCount:2,originalWordCount:2,books:[{id:1,slug:"genesis",title:"Genesis",work:"tanakh",chapter:1,total:31,covered:0,translated:1,hasArticles:true}]}) : send({message:"Denied"},403);
    case "project_credit_candidates": return send({enabled:false});
    case "project_books": return send([{book_id: 1}]);
    case "project_members": return send(role ? [{ project_id: project.id, user_id: id, role, projects: project }] : []);
    case "books": return send([{ id: 1, slug: "genesis", work_id: 1, osis_code: "Gen", title: "Genesis", sort_order: 1, works: { title: "Hebrew Bible", language_code: "he", sort_order: 1 }, chapters: [{number: 1}] }]);
    case "project_tools_available": return send(true);
    case "read_project_document": return send({ canEdit: true, revision: 1, body: saved });
    case "chapter_intro_articles": return send([]);
    case "commentaries": return send([]);
    case "chapters": return send([{ id: 1, number: 1 }]);
    case "verses": return send(Array.from({ length: 31 }, (_, i) => ({ id: i + 1, number: i + 1, osis_id: "Gen.1." + (i + 1), original_text: "בראשית", verse_translations: [{ translation_id: 1, body: "Verse " + (i + 1) }] })).filter(row => !path.searchParams.has("id") || path.searchParams.get("id") === "eq." + row.id));
    case "work_base_translations": return send([{ work_id: 1, translation_id: 1 }]);
    case "project_verse_translations": return send(role ? [{ verse_id: 1, body: "Edited verse", is_edited: true }, { verse_id: 2, body: "Reset verse", is_edited: false }] : []);
    default: return send([]);
  }
});
fixture.listen(Number(process.env.DRASHX_TEST_API_PORT) || 0, "127.0.0.1");
await once(fixture, "listening");
const port = process.env.DRASHX_TEST_PORT ?? "4358", base = "http://127.0.0.1:" + port;
const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", process.env.DRASHX_TEST_START ?? "start", "-H", "127.0.0.1", "-p", port], {
  env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:" + fixture.address().port, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fixture" },
  stdio: ["ignore", "inherit", "inherit"],
});
let browser;
const shots = process.env.DRASHX_SHOTS;
try {
  let ready = false;
  for (let i = 0; i < 100 && !ready; i++) { try { ready = (await fetch(base + "/login", { signal: AbortSignal.timeout(5000) })).ok; } catch { await sleep(200); } }
  assert.ok(ready);
  browser = await chromium.launch({ executablePath: process.env.DRASHX_CHROMIUM_PATH || await bundled.executablePath(), args: process.env.DRASHX_CHROMIUM_PATH ? ["--no-sandbox"] : bundled.args });
  const chapter = base + "/projects/" + project.slug + "/commentary/genesis/1";
  await Promise.all([[390, "light", false], [768, "dark", false], [1280, "light", true]].map(async ([width, theme, rtl]) => {
    const context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: shots ? 2 : 1, hasTouch: width < 1024, isMobile: width < 768, colorScheme: theme, serviceWorkers: "block" });
    await context.addCookies([{ name: "sb-127-auth-token", value: session(editor), url: base }]);
    await context.route("**/*", r => new URL(r.request().url()).origin === base || r.request().url().startsWith("blob:") ? r.continue() : r.abort());
    const page = await context.newPage(); page.setDefaultTimeout(20_000);
    if (rtl) await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => { document.documentElement.dir = "rtl"; }));
    const errors = []; page.on("pageerror", error => errors.push(error.message));
    const picker = page.getByRole("dialog", { name: "Choose a source" });
    // Opens the picker from one editor, finds a source by its words and puts it in the text, by keyboard alone.
    const cite = async (within, words, footnoteStyle) => {
      const button = within.getByRole("button", { name: "Cite a source", exact: true }).filter({ visible: true });
      const box = await button.boundingBox(); assert.ok(box.width >= 44 && box.height >= 44, "44px target");
      await button.focus(); await page.keyboard.press("Enter"); await picker.waitFor();
      const styles = picker.getByRole("combobox", { name: "Citation style", exact: true });
      if (footnoteStyle) { await selectMenuValue(styles, footnoteStyle); await picker.getByRole("searchbox").focus(); }
      await page.keyboard.type(words); await picker.getByText("1 source", { exact: true }).waitFor();
      await picker.getByRole("radio").focus(); await page.keyboard.press("Space");
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, "no sideways scroll");
      if (shots) await page.screenshot({ path: `${shots}/cite-${width}-${words}.png` });
      await page.keyboard.press("Enter"); await picker.waitFor({ state: "detached" });
    };
    const writeIn = async (within, text) => { const area = within.locator('[contenteditable="true"]').filter({ visible: true }).first(); await area.waitFor(); await area.click(); await page.keyboard.type(text); return area; };
    const holds = async (area, text) => { await area.filter({ hasText: text }).waitFor(); await page.waitForFunction(() => document.activeElement?.getAttribute("contenteditable") === "true"); };

    // An article: chosen words stay, the citation follows them with one space, and writing goes on in the text.
    await page.goto(chapter + "/introductions/new?scope=chapter"); await page.waitForTimeout(800);
    const main = page.locator("main:visible"), article = await writeIn(main, "As Buber says");
    await page.keyboard.press("Shift+Home");
    await cite(main, "buber"); await holds(article, "As Buber says " + buber.inText);
    await page.keyboard.type("."); await holds(article, "As Buber says " + buber.inText + ".");
    // A Hebrew source goes in letter for letter.
    await cite(main, "עיונים"); await holds(article, cohen.inText);
    // Leaving the picker changes nothing.
    const before = await article.innerText();
    await main.getByRole("button", { name: "Cite a source", exact: true }).click(); await picker.waitFor(); await page.keyboard.press("Escape"); await picker.waitFor({ state: "detached" });
    assert.equal(await article.innerText(), before);

    // A footnote takes the full reference.
    await main.getByRole("button", { name: "Add footnote", exact: true }).click();
    const footnote = page.getByRole("dialog", { name: "Add footnote" }), note = await writeIn(footnote, "See");
    await cite(footnote, "buber"); await holds(note, "See " + buber.reference);
    assert.ok(await footnote.isVisible(), "the footnote stays open");
    // The same source as an SBL note, its title in italics, and the choice is kept for the next one.
    await cite(footnote, "buber", "sbl"); await holds(note, buber.reference + " Martin Buber, Ich und Du (Insel, 1923).");
    assert.equal(await note.locator("em").innerText(), "Ich und Du");
    await cite(footnote, "never"); await holds(note, "Ada Reed, Never cited (2010).");
    await context.clearCookies(); await page.close();

    // Commentary on a verse.
    await context.addCookies([{ name: "sb-127-auth-token", value: session(editor), url: base }]);
    const second = await context.newPage(); second.setDefaultTimeout(20_000); second.on("pageerror", error => errors.push(error.message));
    await commentary(second);
    async function commentary(page) {
      await page.goto(chapter); await page.waitForTimeout(800);
      await page.getByRole("button", { name: "Open commentary for Genesis 1:3", exact: true }).click();
      await page.getByRole("button", { name: "Add commentary", exact: true }).filter({ visible: true }).first().click();
      const area = page.locator('.ProseMirror[contenteditable="true"]').filter({ visible: true }).last(); await area.waitFor(); await area.click(); await page.keyboard.type("Compare");
      const button = page.getByRole("button", { name: "Cite a source", exact: true }).filter({ visible: true }); await button.click();
      const picker = page.getByRole("dialog", { name: "Choose a source" }); await picker.waitFor(); await page.keyboard.type("buber"); await picker.getByRole("radio").check(); await picker.getByRole("button", { name: "Use source" }).click();
      await area.filter({ hasText: "Compare " + buber.inText }).waitFor();
    }
    assert.deepEqual(errors, []);
    // Someone who may only read is never offered it.
    await context.clearCookies(); await context.addCookies([{ name: "sb-127-auth-token", value: session(viewer), url: base }]);
    await second.goto(chapter); await second.waitForTimeout(800);
    await second.getByRole("button", { name: "Open commentary for Genesis 1:3", exact: true }).click(); await second.waitForTimeout(500);
    assert.equal(await second.getByRole("button", { name: "Cite a source" }).count() + await second.getByRole("button", { name: "Add commentary", exact: true }).filter({ visible: true }).count(), 0);
    await context.close(); console.log(`${width} ${theme}${rtl ? " right-to-left" : ""} cite in article, footnote and commentary; view only PASS`);
  }));
} finally { await browser?.close(); next.kill(); fixture.close(); }

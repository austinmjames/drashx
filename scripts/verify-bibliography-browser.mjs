import {selectMenuValue} from "./select-menu-test-helper.mjs";
import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const legacy=documentBySlug("privacy");
const current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
const fixturePublication=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];
// The bibliography of a real export (#157): every saved source, or only those cited, in PDF, Word and EPUB.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import { normalizeCitation } from "../lib/citation-records.ts";
import { formatSources } from "../lib/source-formatting.ts";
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
let noteText = "", articleText = "", heldRows = [];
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
    case "read_project_document": return send({ canEdit: true, revision: 1, body: [...saved, ...heldRows] });
    case "chapter_intro_articles": return send([{ id: 1, scope: "chapter", chapter_id: 1, chapters: { number: 1, book_id: 1 }, title: "Essay", body: articleText }]);
    case "commentaries": return send(noteText ? [{ id: 22, verse_id: 1, title: null, kind: "note", body: noteText, sort_order: 0, author_id: editor, project_commentary_discussions: [], commentary_footnotes: [] }] : []);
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
  const url = base + "/projects/" + project.slug + "/export";
  for (const [width, id, theme] of [[390, editor, "light"], [768, viewer, "dark"], [1280, editor, "light"]]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: shots ? 2 : 1, hasTouch: width < 1024, isMobile: width < 768, colorScheme: theme, serviceWorkers: "block" });
    await context.addCookies([{ name: "sb-127-auth-token", value: session(id), url: base }]);
    await context.route("**/*", r => new URL(r.request().url()).origin === base || r.request().url().startsWith("blob:") ? r.continue() : r.abort());
    const page = await context.newPage(); page.setDefaultTimeout(25_000);
    const errors = []; page.on("pageerror", error => errors.push(error.message));
    noteText = `A note ${buber.inText}.`; articleText = `An essay (see ${cohen.inText.slice(1, -1)}, p. 4).`;
    await page.goto(url);
    await page.getByRole("button", { name: /^Contents and indexes/ }).click();
    const style = page.getByRole("combobox", { name: "Bibliography", exact: true }), which = page.getByRole("combobox", { name: "Sources to list", exact: true });
    await style.waitFor(); assert.equal(await which.count(), 0, "nothing to choose without a bibliography");
    let sent; const build = async () => {
      const [answer] = await Promise.all([page.waitForResponse(r => r.url() === url + "/pdf" && r.request().method() === "POST"), page.getByRole("button", { name: "Build preview", exact: true }).click()]);
      sent = answer.request().postDataJSON().options; assert.equal(answer.status(), 200); await page.getByRole("link", { name: "Download standard PDF" }).waitFor();
      return read("pdftotext", ["-layout", "-", "-"], await answer.body());
    };
    await selectMenuValue(style, "author-date"); await which.waitFor();
    const all = await build();
    for (const text of ["Bibliography", "Ich und Du", "Never cited"]) assert.ok(all.includes(text), text);
    assert.equal(await page.getByText(/bibliography leaves out/).count(), 0);
    await selectMenuValue(which, "cited");
    const box = await which.boundingBox(); assert.ok(box.height >= 44, "44px menu");
    if (shots) await page.screenshot({ path: `${shots}/bibliography-options-${width}.png` });
    const cited = await build();
    assert.ok(cited.includes("Ich und Du") && !cited.includes("Never cited"), "only what the export cites");
    await page.getByText("The bibliography leaves out 1 saved source that isn’t cited in this export.", { exact: true }).waitFor();
    if (shots) await page.getByRole("heading", { name: "PDF preview", exact: true }).locator("xpath=..").screenshot({ path: `${shots}/bibliography-preview-${width}.png` });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    for (const [name, entry] of [["Download Word", "word/document.xml"], ["Download EPUB", null]]) {
      const [answer] = await Promise.all([page.waitForResponse(r => r.url() === url + "/pdf" && r.request().method() === "POST"), page.getByRole("button", { name, exact: true }).click()]);
      assert.equal(answer.status(), 200, name);
      const text = unzip(await answer.body(), entry).replace(/<[^>]+>/gu, "");
      assert.ok(text.includes("Ich und Du") && text.includes("עיונים") && !text.includes("Never cited"), name);
      // The file is saved before the next one may start.
      await page.getByRole("button", { name: "Download Word", exact: true }).and(page.locator(":not([aria-disabled=true])")).waitFor();
    }
    // SBL: italic titles and hanging lines, in all three files, with nothing in the project changed.
    // A project that saved SBL in a later version keeps it, and its other settings, though it is not offered yet.
    await style.click(); assert.deepEqual((await page.getByRole("option").filter({ visible: true }).allInnerTexts()).map(name => name.trim()), ["None", "Author and date", "Numbered"]); await page.keyboard.press("Escape");
    project.export_settings = { ...sent, bibliography: "sbl" }; await page.goto(url); await page.getByRole("button", { name: /^Contents and indexes/ }).click();
    assert.match(await style.innerText(), /SBL/u); assert.match(await which.innerText(), /Only sources cited/u, "other settings are kept");
    const inSbl = await build();
    assert.ok(/Buber, Martin\. Ich und Du\. Insel, 1923\./u.test(inSbl), "SBL entry in the PDF");
    if (shots) await page.getByRole("heading", { name: "PDF preview", exact: true }).locator("xpath=..").screenshot({ path: `${shots}/bibliography-sbl-${width}.png` });
    for (const [name, entry, wanted] of [["Download Word", "word/document.xml", /<w:pStyle w:val="Bibliography"\/>/u], ["Download EPUB", null, /<p class="source"[^>]*>[^<]*(?:<bdi[^>]*>[^<]*<\/bdi>[^<]*)*<em>/u]]) {
      const [answer] = await Promise.all([page.waitForResponse(r => r.url() === url + "/pdf" && r.request().method() === "POST"), page.getByRole("button", { name, exact: true }).click()]);
      assert.equal(answer.status(), 200, name); const inside = unzip(await answer.body(), entry); assert.match(inside, wanted, name); assert.ok(inside.includes(">כהן, דוד<"), name + " keeps a Hebrew name in one piece");
      await page.getByRole("button", { name: "Download Word", exact: true }).and(page.locator(":not([aria-disabled=true])")).waitFor();
    }
    await selectMenuValue(style, "author-date"); delete project.export_settings;
    // Sources this version would have to rewrite stay out of the bibliography, and the preview names them.
    heldRows = [{ ...saved[2], id: "cite-future-integrity-key", title: "Another key" }, { ...saved[2], title: "Another form", series: null }];
    const without = await build(); assert.ok(without.includes("Bibliography") && !without.includes("Another"), "held sources are not printed");
    await page.getByText(/Saved sources that can’t be read, so they are not in the bibliography:/).first().waitFor();
    for (const name of ["Another key", "Another form"]) await page.getByText(name, { exact: false }).first().waitFor();
    heldRows = [];
    noteText = "A note."; articleText = "An essay.";
    const none = await build(); assert.ok(!none.includes("Bibliography"), "no empty page");
    await page.getByText("No saved source is cited in this export, so there is no bibliography.", { exact: true }).waitFor();
    assert.deepEqual(errors, []); await context.close();
    console.log(`${width}px ${theme} ${id === viewer ? "viewer" : "owner"}: all or cited sources in PDF, Word and EPUB, notices, touch size and no overflow PASS`);
  }
} finally { await browser?.close(); next.kill(); fixture.closeAllConnections(); fixture.close(); }

function read(command, args, input) { const made = spawnSync(command, args, { input, encoding: "utf8", maxBuffer: 1 << 26 }); assert.equal(made.status, 0, made.stderr); return made.stdout; }
/** The text of one file in an archive, or of every page in it. */
function unzip(bytes, entry) {
  return read("python3", ["-I", "-c", "import sys,io,zipfile\nz=zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read()))\nn=sys.argv[1:] or [x for x in z.namelist() if x.endswith('.xhtml')]\nsys.stdout.buffer.write(b'\\n'.join(z.read(x) for x in n))", ...(entry ? [entry] : [])], bytes);
}

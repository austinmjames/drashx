import {selectMenuValue} from "./select-menu-test-helper.mjs";
import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const legacy=documentBySlug("privacy");
const current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
const fixturePublication=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];
// Word and EPUB downloads report the same writing problems as the PDF preview (#200), and saved layouts can be changed, undone and renamed (#199).
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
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
const study = { trim: 3, margins: "standard", original: true, translation: true, commentary: true, annotatedOnly: false, sidenotes: true, articlePlacement: "inline", verseColumns: 1, commentaryColumns: 1, footnoteColumns: 1 };
let layouts = [], revision = 0;
let noteText = "";
const articleText = "An essay.";
async function body(req) { const parts = []; for await (const part of req) parts.push(part); return JSON.parse(Buffer.concat(parts) || "{}"); }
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
    case "read_project_document": { const asked = await body(req); return send({ canEdit: role === "owner", ...(asked.p_kind === "layouts" ? { revision, body: layouts } : { revision: 0, body: [] }) }); }
    case "save_project_document": {
      const asked = await body(req);
      if (role !== "owner" || asked.p_kind !== "layouts") return send({ code: "42501" }, 403);
      if (asked.p_revision !== revision) return send({ code: "40001" }, 409);
      layouts = asked.p_body; return send(++revision);
    }
    case "chapter_intro_articles": return send([{ id: 1, scope: "chapter", chapter_id: 1, chapters: { number: 1, book_id: 1 }, title: "Essay", body: articleText }]);
    case "commentaries": return send(noteText ? [{ id: 22, verse_id: 1, title: null, kind: "note", body: noteText, sort_order: 0, author_id: editor, project_commentary_discussions: [], commentary_footnotes: [] }] : []);
    case "chapters": return send([{ id: 1, number: 1 }]);
    case "verses": return send(Array.from({ length: 31 }, (_, i) => ({ id: i + 1, number: i + 1, suffix: "", osis_id: "Gen.1." + (i + 1), original_text: "בראשית", verse_translations: [{ translation_id: 1, body: "Verse " + (i + 1) }] })).filter(row => !path.searchParams.has("id") || path.searchParams.get("id") === "eq." + row.id));
    case "work_base_translations": return send([{ work_id: 1, translation_id: 1 }]);
    case "project_verse_translations": return send(role ? [{ verse_id: 1, body: "Edited verse", is_edited: true }, { verse_id: 2, body: "Reset verse", is_edited: false }] : []);
    default: return send([]);
  }
});
fixture.listen(Number(process.env.DRASHX_TEST_API_PORT) || 0, "127.0.0.1");
await once(fixture, "listening");
const port = process.env.DRASHX_TEST_PORT ?? "4359", base = "http://127.0.0.1:" + port;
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
  // --open-pdf: phones open the finished PDF itself, without a second build (#435).
  if (process.argv.includes("--open-pdf")) await Promise.all([[320, "dark"], [390, "light"], [430, "dark"], [768, "light"], [1280, "dark"]].map(async ([width, theme]) => {
    const context = await browser.newContext({ viewport: { width, height: 860 }, deviceScaleFactor: shots ? 2 : 1, hasTouch: width < 1024, isMobile: width < 768, colorScheme: theme, serviceWorkers: "block", acceptDownloads: true });
    await context.addCookies([{ name: "sb-127-auth-token", value: session(editor), url: base }]);
    let builds = 0, hold = null, fail = false;
    const pdf = n => Buffer.from(`%PDF-1.4\n% synthetic ${n}\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>`);
    await context.route("**/*", async r => {
      const address = r.request().url();
      if (address === url + "/pdf") {
        builds++; await hold;
        if (fail) return r.fulfill({ status: 500, contentType: "application/json", body: '{"error":"Synthetic failure."}' });
        return r.fulfill({ status: 200, contentType: "application/pdf", body: pdf(builds), headers: { "X-DrashX-Pages": "3", "X-DrashX-KDP-Warning": encodeURIComponent("3 pages: a hardcover needs at least 75.") } });
      }
      return new URL(address).origin === base || address.startsWith("blob:") ? r.continue() : r.abort();
    });
    await context.addInitScript(() => { window.revoked = []; const revoke = URL.revokeObjectURL.bind(URL); URL.revokeObjectURL = value => { window.revoked.push(value); revoke(value); }; });
    const page = await context.newPage(); page.setDefaultTimeout(15_000);
    const errors = []; page.on("pageerror", error => errors.push(error.message));
    await page.goto(url); await sleep(700);
    const build = page.getByRole("button", { name: "Build preview", exact: true }), openPdf = page.getByRole("link", { name: "Open PDF", exact: true }), save = page.getByRole("link", { name: "Download standard PDF", exact: true });
    assert.equal(await page.getByText("Open PDF", { exact: true }).count(), 0, "nothing to open before a build");
    await build.click(); await save.waitFor();
    const address = await save.getAttribute("href"), text = href => page.evaluate(async value => (await fetch(value)).text(), href);
    assert.equal(await page.getByText("3 pages: a hardcover needs at least 75.").isVisible(), true);
    if (width < 768) {
      assert.equal(await openPdf.getAttribute("href"), address, "the same finished file"); assert.equal(await openPdf.getAttribute("target"), "_blank"); assert.match(await openPdf.getAttribute("rel"), /noopener/);
      const [one, two] = await Promise.all([openPdf.boundingBox(), save.boundingBox()]); assert.ok(one.height >= 44 && two.height >= 44 && one.x + one.width <= width);
      if (shots) { await openPdf.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${shots}/open-pdf-${width}.png` }); }
      await save.focus(); await page.keyboard.press("Tab"); assert.equal(await openPdf.evaluate(node => node === document.activeElement), true, "keyboard order");
      const [opened] = await Promise.all([context.waitForEvent("page"), openPdf.click()]); await opened.close().catch(() => {});
      assert.equal(builds, 1, "opening must not build again"); assert.equal(await text(address).then(value => value.includes("synthetic 1")), true, "still downloadable after opening");
    } else { assert.equal(await openPdf.count(), 0); assert.equal(await page.locator("iframe[title='Standard PDF preview']").isVisible(), true); }
    // Rebuilding drops the old file at once; a failed rebuild leaves nothing to open.
    let release; hold = new Promise(done => { release = done; }); fail = true;
    await build.click(); await page.waitForFunction(value => window.revoked.includes(value), address); assert.equal(await page.getByText("Open PDF", { exact: true }).count(), 0, "no stale file while building");
    release(); await page.getByText("Synthetic failure.").waitFor(); assert.equal(await page.getByText("Open PDF", { exact: true }).count(), 0);
    hold = null; fail = false; await build.click(); await save.waitFor(); assert.notEqual(await save.getAttribute("href"), address);
    await page.getByRole("button", { name: /^Book Layout/ }).click(); const margins = page.getByRole("combobox", { name: "No-bleed margins", exact: true });
    await selectMenuValue(margins, /minimal/i.test(await margins.evaluate(node => node.selectedOptions?.[0]?.text ?? node.textContent)) ? "standard" : "minimal");
    await page.getByText(/^Settings changed/).waitFor(); assert.equal(await page.getByText("Open PDF", { exact: true }).count(), 0, "changed settings hide the old file");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); assert.deepEqual(errors, []);
    await context.close(); console.log(`${width}px ${theme}: finished PDF ${width < 768 ? "opens without a new build" : "shown in the page"}, stale files removed PASS`);
  }));
  else for (const [width, id, theme] of [[390, editor, "light"], [768, viewer, "dark"], [1280, editor, "light"]]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: shots ? 2 : 1, hasTouch: width < 1024, isMobile: width < 768, colorScheme: theme, serviceWorkers: "block" });
    await context.addCookies([{ name: "sb-127-auth-token", value: session(id), url: base }]);
    await context.route("**/*", r => new URL(r.request().url()).origin === base || r.request().url().startsWith("blob:") ? r.continue() : r.abort());
    const page = await context.newPage(); page.setDefaultTimeout(10_000);
    const errors = []; page.on("pageerror", error => errors.push(error.message));
    layouts = [{ id: "study", name: "Study", settings: study }]; revision = 1;
    noteText = "See Genesis 1:99 and a lost note{{fn:7}}.";
    await page.goto(url);
    const word = page.getByRole("button", { name: "Download Word", exact: true }), epub = page.getByRole("button", { name: "Download EPUB", exact: true });
    for (const [button, name] of [[word, "Word"], [epub, "EPUB"]]) {
      const [answer] = await Promise.all([page.waitForResponse(r => r.url() === url + "/pdf" && r.request().method() === "POST"), button.click()]);
      assert.equal(answer.status(), 200, name);
      const report = page.getByRole("group", { name: `Check in the ${name} file` });
      await report.getByText(/point to verses that do not exist/).waitFor(); await report.getByText(/footnote marker has no footnote/).waitFor();
      const link = report.getByRole("link", { name: /^Genesis 1:1 \(Genesis 1:99\)/ });
      assert.match(await link.getAttribute("href"), /^\/projects\/reader-fixture\//); assert.ok((await link.boundingBox()).height >= 44, "44px link");
      if (shots && name === "Word") await report.screenshot({ path: `${shots}/export-checks-${width}.png` });
      await word.and(page.locator(":not([aria-disabled=true])")).waitFor();
    }
    await page.getByRole("button", { name: /^Book Layout/ }).click();
    const picker = page.getByRole("combobox", { name: "Layout template", exact: true });
    await selectMenuValue(picker, "study");
    assert.equal(await page.getByRole("group", { name: /^Check in the/ }).count(), 0, "a changed layout clears the old report");
    const button = name => page.getByRole("button", { name, exact: true });
    const margins = page.getByRole("combobox", { name: "No-bleed margins", exact: true });
    if (id === viewer) {
      for (const name of ["Rename template Study", "Delete template Study", "Save as template"]) assert.equal(await button(name).count(), 0, name);
      await selectMenuValue(margins, "minimal"); assert.equal(await button("Update Study").count(), 0); assert.equal(revision, 1);
    } else {
      const focused = name => page.waitForFunction(label => document.activeElement?.getAttribute("aria-label") === label, name);
      await button("Rename template Study").click(); await page.getByLabel("Template name").fill("Study תורה"); await button("Save name").click();
      await focused("Rename template Study תורה"); assert.equal(layouts[0].name, "Study תורה"); assert.equal(layouts[0].id, "study");
      await selectMenuValue(margins, "minimal"); const update = page.getByRole("button", { name: /^Update/ }); await update.waitFor(); assert.ok((await update.boundingBox()).height >= 44);
      if (shots) { await update.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${shots}/export-template-${width}.png` }); }
      await update.click(); await page.getByText("Layout template updated.").first().waitFor(); assert.equal(layouts[0].settings.margins, "minimal"); assert.equal(layouts.length, 1);
      await button("Undo").click(); await page.getByText("Layout template restored.").first().waitFor(); assert.equal(layouts[0].settings.margins, "standard"); assert.equal(revision, 4);
      await button("Save as template").click(); await page.getByLabel("Template name").fill("Compact"); await button("Save template").click();
      await button("Rename template Compact").waitFor(); assert.deepEqual(layouts.map(row => [row.name, row.settings.margins]), [["Study תורה", "standard"], ["Compact", "minimal"]]);
      await button("Rename template Compact").click(); await button("Cancel").click(); await focused("Rename template Compact"); assert.equal(revision, 5);
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    noteText = "A plain note.";
    await Promise.all([page.waitForResponse(r => r.url() === url + "/pdf"), word.click()]); await word.and(page.locator(":not([aria-disabled=true])")).waitFor();
    assert.equal(await page.getByRole("group", { name: /^Check in the/ }).count(), 0, "nothing to report");
    assert.deepEqual(errors, []); await context.close();
    console.log(`${width}px ${theme} ${id === viewer ? "viewer" : "owner"}: Word and EPUB checks, saved layouts, touch size and no overflow PASS`);
  }
} finally { await browser?.close(); next.kill(); fixture.closeAllConnections(); fixture.close(); }

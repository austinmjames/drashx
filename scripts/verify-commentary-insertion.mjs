// Actual reader/editor fixture with disposable positional saves and a stale-position response.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const focusOnly = process.argv.includes("--focus-writing");
const latePrepend = process.argv.includes("--late-prepend");
const boundaryOnly = latePrepend || process.argv.includes("--boundary");
let releasePrevious;
let previousRequested = false;
const previousGate = latePrepend ? new Promise(resolve => { releasePrevious = resolve; }) : null;
const editor = "00000000-0000-4000-8000-000000000811";
const viewer = "00000000-0000-4000-8000-000000000822";
const project = { id: 9, slug: "reader-fixture", title: "Reader fixture", owner_id: editor, created_at: "2026-01-01" };
const user = id => ({ id, email: "reader@example.test", aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01" });
const enc = data => Buffer.from(JSON.stringify(data)).toString("base64url");
function session(id) {
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const access = [enc({ alg: "HS256", typ: "JWT" }), enc({ exp: expires, sub: id }), "fixture"].join(".");
  return "base64-" + enc({ access_token: access, refresh_token: "fixture", expires_at: expires, user: user(id) });
}
const notes = [
  { id:101, verse_id:1, title:"One", body:"First existing note. ".repeat(100) },
  { id:102, verse_id:1, title:"Two", body:"Second existing note. ".repeat(100) },
].map(note => ({ ...note, author_id: editor, kind: "lemma", body_doc: null, commentary_footnotes: [], project_commentary_discussions: [] }));
const inserts = [];
const sampleArticles = [
  { id: 81, project_id: 9, scope: "chapter", chapter_id: 1, book_id: null, section_id: null, title: "Creation overview", body: "This is the fixture article.", body_doc: null, position: 0 },
  { id: 82, project_id: 88, scope: "chapter", chapter_id: 1, book_id: null, section_id: null, title: "Creation outside the project", body: "Fixture project only.", body_doc: null, position: 0 },
];
let rejectNext = false;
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
    case "read_public_profile": return send(null);
    case "profiles": return send(role ? [{ id, full_name: role, details_prompted_at: "2026-01-01" }] : []);
    case "legal_acceptances": return send(["terms", "privacy", "acceptable-use"].map(slug => ({ slug, version: slug === "privacy" ? "2026-12-15.1" : "2026-12-14.2" })));
    case "projects": return send(role ? [project] : []);
    case "project_members": await sleep(450); return send(role ? [{ project_id: project.id, user_id: id, role, projects: project }] : []);
    case "books": return send([{ id: 1, slug: "genesis", work_id: 1, osis_code: "Gen", title: "Genesis" }]);
    case "chapters":
      if (previousGate && path.searchParams.get("number") === "eq.1") { previousRequested = true; await previousGate; }
      return send((boundaryOnly ? [1, 2, 3] : [1, 2])
      .map(number => ({ id: number, number, book_id: 1 }))
      .filter(row => ["id","number","book_id"].every(key => !path.searchParams.has(key) || path.searchParams.get(key) === "eq." + row[key])));
    case "chapter_intro_articles": {
      const projectId = path.searchParams.get("project_id");
      if (!projectId || projectId !== "eq.9") return send([]);
      const title = path.searchParams.get("title")?.replace(/^ilike\.%|%$/g, "").toLowerCase();
      const idQuery = path.searchParams.get("id");
      return send(sampleArticles.filter(article => article.project_id === 9 && (!title || article.title.toLowerCase().includes(title))
        && (!idQuery || idQuery === "eq." + article.id || idQuery === "in.(" + article.id + ")")));
    }
    case "verses": {
      if (boundaryOnly) {
        const rows = [1, 2, 3].flatMap(chapter => Array.from({length:10}, (_,i) => ({
          id: (chapter-1)*100+i+1, chapter_id:chapter, number:i+1, osis_id:`Gen.${chapter}.${i+1}`,
          original_text:"בראשית", verse_translations:[{translation_id:1, body:("Reading chapter "+chapter+". ").repeat(16)}],
        })));
        return send(rows.filter(row => ["id","chapter_id","osis_id","number"].every(key => !path.searchParams.has(key) || path.searchParams.get(key)==="eq."+row[key])));
      }
      const chapter = path.searchParams.get("chapter_id") === "eq.2" ? 2 : 1;
      return send(Array.from({ length: chapter === 1 ? 31 : 25 }, (_, i) => ({
        id: (chapter - 1) * 100 + i + 1, number: i + 1, osis_id: "Gen." + chapter + "." + (i + 1),
        original_text: "בראשית", verse_translations: [{ translation_id: 1, body: "Verse " + (i + 1) }],
      })).filter(row => !path.searchParams.has("id") || path.searchParams.get("id") === "eq." + row.id));
    }
    case "work_base_translations": return send([{ translation_id: 1 }]);
    case "project_verse_translations": return send(role ? [{ verse_id: 1, body: "Edited verse", is_edited: true }, { verse_id: 2, body: "Reset verse", is_edited: false }] : []);
    case "commentaries": {
      if (!role) return send([]);
      const match = path.searchParams.get("id");
      if (req.method === "DELETE") {
        if (role !== "owner") return send({code:"42501",message:"Denied"},403);
        const index = notes.findIndex(note => match === "eq." + note.id &&
          path.searchParams.get("verse_id") === "eq." + note.verse_id);
        return send(index === -1 ? [] : [{id:notes.splice(index,1)[0].id}]);
      }
      return send(match ? notes.filter(note => match === "eq." + note.id) : notes);
    }
    case "studio_save_commentary": {
      const chunks = [];
      for await (const part of req) chunks.push(part);
      const data = JSON.parse(Buffer.concat(chunks));
      const note = notes.find(row => row.id === data.p_entry && row.verse_id === data.p_verse);
      if (role !== "owner" || data.p_project !== project.id || !note) return send({code:"42501",message:"Denied"},403);
      Object.assign(note,{body:data.p_body,title:data.p_title,kind:data.p_style,body_doc:data.p_document,
        commentary_footnotes:data.p_notes ?? []});
      return send(note.id);
    }
    case "studio_insert_commentary": {
      const chunks = [];
      for await (const part of req) chunks.push(part);
      const data = JSON.parse(Buffer.concat(chunks));
      if (role !== "owner" || data.p_project !== project.id) return send({ code: "42501", message: "Denied" }, 403);
      const here = notes.filter(note => note.verse_id === data.p_verse);
      const at = data.p_previous === null ? 0 : here.findIndex(note => note.id === data.p_previous) + 1;
      inserts.push(data);
      if (rejectNext) { rejectNext = false; return send({ code: "40001", message: "Position changed" }, 409); }
      if ((data.p_previous !== null && at === 0) || (here[at]?.id ?? null) !== data.p_next) return send({ code: "40001", message: "Position changed" }, 409);
      const id = 106 + inserts.length;
      const end = notes.findIndex(note => note.verse_id === data.p_verse) + here.length;
      const index = here[at] ? notes.indexOf(here[at]) : here.length ? end : notes.length;
      notes.splice(index, 0, { id, verse_id: data.p_verse, body:data.p_body, title:data.p_title, kind:data.p_style, author_id:editor,
        body_doc:data.p_document, commentary_footnotes: data.p_notes ?? [], project_commentary_discussions:[] });
      return send(id);
    }
    default: return send([]);
  }
});
fixture.listen(Number(process.env.DRASHX_TEST_API_PORT) || 0, "127.0.0.1");
await once(fixture, "listening");
const port = process.env.DRASHX_TEST_PORT ?? "4356", base = "http://127.0.0.1:" + port;
const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", process.env.DRASHX_TEST_START ?? "dev", "-H", "127.0.0.1", "-p", port], {
  env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:" + fixture.address().port, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fixture" },
  stdio: ["ignore", "inherit", "inherit"],
});
async function testKeyboardSkip(page) {
  const skip = page.getByRole("link", { name: "Skip to main content", exact: true });
  await page.keyboard.press("Tab");
  assert.equal(await skip.evaluate(el => el === document.activeElement), true);
  const box = await skip.boundingBox();
  assert.ok(box && box.y >= 0 && box.height >= 44, "Skip link appears within the viewport on keyboard focus");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.activeElement?.matches("main, [role='main']"));
  assert.equal(await page.getByRole("main").count(), 1);
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => !!document.activeElement?.closest("main, [role='main']")), true, await page.evaluate(() => location.pathname + ": " + document.activeElement?.tagName + " " + document.activeElement?.getAttribute("href") + " " + document.activeElement?.getAttribute("aria-label")));
}

const editorCleanupOnly = process.argv.includes("--editor-simplified");
if (editorCleanupOnly) {
  notes[0].body = "Observation\nCompare the original wording.";
  notes[0].body_doc = {type:"doc",content:[
    {type:"paragraph",content:[{type:"text",text:"Observation",marks:[{type:"bold"}]}]},
    {type:"paragraph",content:[{type:"text",text:"Compare the original wording."}]},
  ]};
}
const passageLabelsOnly = process.env.DRASHX_PASSAGE_LABELS_ONLY === "1";
let browser;
try {
  let ready = false;
  for (let i = 0; i < 100 && !ready; i++) {
    try { ready = (await fetch(base, { signal: AbortSignal.timeout(15_000) })).ok; } catch { await sleep(200); }
  }
  assert.ok(ready);
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (await bundled.executablePath()), args: bundled.args });
  if (boundaryOnly) {
    for (const [width, start] of latePrepend ? [[1280,2]] : [[1280,2],[1280,1],[390,2]]) {
      const context = await browser.newContext({ viewport:{width,height:900}, hasTouch:width<768, reducedMotion:"reduce" });
      await context.addCookies([{name:"sb-127-auth-token",value:session(editor),url:base}]);
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      const requests=[];
      page.on("framenavigated", frame => { if(frame===page.mainFrame()) requests.push(["navigate",new URL(frame.url()).pathname]); });
      page.on("request", req => { if(req.url().startsWith(base) && (req.method()==="POST" || req.isNavigationRequest() || new URL(req.url()).searchParams.has("_rsc"))) requests.push([req.method(),new URL(req.url()).pathname]); });
      const chapterPath = chapter => "/projects/reader-fixture/commentary/genesis/"+chapter;
      await page.goto(base+chapterPath(start));
      await page.locator("[data-reader-workspace]:not([aria-busy])").waitFor();
      await page.waitForFunction(() => history.state?.__NA === true && document.querySelector("[data-reader-chapter]"));
      const chapter = number => page.locator(`[data-reader-workspace]:not([aria-busy]) [data-reader-chapter][data-chapter="${number}"]`);
      if(start===1) {
        await chapter(1).locator('[data-reading-verse="10"]').scrollIntoViewIfNeeded();
      } else if (!latePrepend) {
        await chapter(1).waitFor({ state:"attached", timeout:15000 });
      }
      const verse = chapter(2).getByRole("button",{name:"Open commentary for Genesis 2:2",exact:true});
      await verse.waitFor();
      await chapter(2).evaluate(el=>window.scrollTo({top:window.scrollY+el.getBoundingClientRect().top+80,behavior:"instant"}));
      await page.waitForURL(url => url.pathname===chapterPath(2));
      await verse.scrollIntoViewIfNeeded();
      await page.waitForURL(url => url.pathname===chapterPath(2));
      if(width<768) await verse.tap(); else await verse.click();
      const panel = width<768?page.getByRole("dialog",{name:"Commentary"}):page.getByRole("complementary",{name:"Commentary panel"});
      await panel.getByText("Genesis 2:2",{exact:true}).waitFor();
      await panel.getByRole("button",{name:/^Add commentary/}).first().click();
      const editorPane=panel.getByRole("region",{name:"Add commentary editor"});
      const body=`Boundary save ${width} ${start}`;
      await editorPane.getByRole("textbox",{name:"Commentary",exact:true}).fill(body);
      const position = async () => page.evaluate(() => ({
        path:location.pathname, y:window.scrollY,
        selected:document.querySelector('button.verse-commentary-trigger[aria-pressed="true"]')?.id,
      }));
      const before=await position();
      assert.equal(before.path,chapterPath(2));
      assert.equal(before.selected,"Gen.2.2-commentary-trigger");
      const prior=inserts.length;
      if (latePrepend) {
        // A late previous chapter can arrive while the save is in flight.
        await page.evaluate(() => window.scrollBy(0, 100));
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        await chapter(2).evaluate(el => {
          const header = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--site-header-height"));
          window.scrollTo({top: window.scrollY + el.getBoundingClientRect().top - (Number.isFinite(header) ? header : 72) - 17, behavior:"instant"});
        });
        for (let i=0;i<50 && !previousRequested;i++) await sleep(50);
        assert.ok(previousRequested, "previous chapter request must be outstanding before Save");
        assert.equal(await chapter(1).count(),0);
        const anchor = await chapter(2).evaluate(el=>el.getBoundingClientRect().top);
        await editorPane.getByRole("button",{name:"Save commentary",exact:true}).click();
        releasePrevious();
        await chapter(1).waitFor({state:"attached"});
        await editorPane.waitFor({state:"hidden"});
        await panel.getByText(body,{exact:true}).waitFor();
        assert.equal((await position()).path,chapterPath(2));
        assert.equal((await position()).selected,"Gen.2.2-commentary-trigger");
        assert.ok(Math.abs((await chapter(2).evaluate(el=>el.getBoundingClientRect().top))-anchor)<=1);
        assert.equal(inserts.length,prior+1);
        assert.equal(inserts.at(-1).p_verse,102);
        console.log("Desktop late prepend during Save preserved chapter, verse, relative anchor, and a single insert");
        await context.close();
        continue;
      }
      await editorPane.getByRole("button",{name:"Save commentary",exact:true}).click();
      await editorPane.waitFor({state:"hidden"});
      try { await panel.getByText(body,{exact:true}).waitFor(); } catch (error) {
        console.error(JSON.stringify({ width, start, before, after:await position(), requests, added:inserts.length-prior }));
        throw error;
      }
      assert.equal(inserts.length, prior+1);
      assert.equal(inserts.at(-1).p_verse,102);
      assert.equal(new URL(page.url()).pathname,chapterPath(2));
      assert.deepEqual(await position(),before);
      if (width === 1280 && start === 2) {
        // Stage placed the active chapter just below the read line after the
        // previous chapter was prepended, with only the gap on the read line.
        // Do not label fully offscreen Chapter 1 as the current passage.
        const adjust = async offset => {
          await chapter(2).evaluate((el, offset) => {
            const header = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--site-header-height"));
            const threshold = (Number.isFinite(header) ? header : 72) + 16;
            window.scrollTo({top: window.scrollY + el.getBoundingClientRect().top - threshold - offset, behavior:"instant"});
          }, offset);
          await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        };
        await adjust(1);
        assert.equal((await position()).path, chapterPath(2), "chapter gap must not select the prior offscreen chapter");
        await adjust(100);
        await page.waitForURL(url => url.pathname === chapterPath(1));
        await adjust(-10);
        await page.waitForURL(url => url.pathname === chapterPath(2));
        await verse.click();
        await panel.getByText(body,{exact:true}).waitFor();
      }
      if(width<768) {
        await panel.getByRole("button",{name:"Back to reader",exact:true}).tap();
        await panel.waitFor({state:"hidden"});
        await page.waitForFunction(()=>!document.querySelector("[data-studio-sheet-active]"));
        assert.equal(new URL(page.url()).pathname,chapterPath(2));
        await verse.tap();
        await panel.getByText(body,{exact:true}).waitFor();
      }
      assert.equal(await panel.getByText(body,{exact:true}).count(),1);
      const card=panel.locator("[data-commentary-order-item]").filter({hasText:body});
      await card.getByRole("button",{name:"Commentary options",exact:true}).click();
      await card.getByRole("button",{name:"Edit commentary",exact:true}).click();
      await card.getByRole("textbox",{name:"Commentary",exact:true}).fill(body+" edited");
      await card.getByRole("button",{name:"Save commentary",exact:true}).click();
      await card.getByText(body+" edited",{exact:true}).waitFor();
      assert.equal((await position()).path,before.path);
      await card.getByRole("button",{name:"Commentary options",exact:true}).click();
      page.once("dialog",dialog=>dialog.dismiss());
      await card.getByRole("button",{name:"Delete commentary",exact:true}).click();
      assert.equal(await card.count(),1);
      const deletion = card.getByRole("button",{name:"Delete commentary",exact:true});
      if (!(await deletion.isVisible())) await card.getByRole("button",{name:"Commentary options",exact:true}).click();
      page.once("dialog",dialog=>dialog.accept());
      await card.getByRole("button",{name:"Delete commentary",exact:true}).click();
      await card.waitFor({state:"detached"});
      assert.equal((await position()).path,before.path);
      assert.equal(notes.some(note=>note.body===body+" edited"),false);
      console.log(width+"px starting at chapter "+start+": one save and edit/delete stayed on Genesis 2:2");
      await context.close();
    }
  } else {
  if (!focusOnly && !passageLabelsOnly && !editorCleanupOnly) for (const [width, colorScheme] of [[320, "light"], [1280, "dark"]]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme });
    const page = await context.newPage();
    for (const path of ["/help/user-guide", "/read/genesis/1"]) {
      await page.goto(base + path);
      await page.locator("main a[href]:visible, main button:visible").first().waitFor();
      await testKeyboardSkip(page);
    }
    for (const path of ["/nothing-here-5am-fixture", "/people/no-public-profile-fixture"]) {
      await page.goto(base + path);
      const heading = page.getByRole("heading", { level: 1, name: "We couldn’t find that page", exact: true });
      await heading.waitFor();
      assert.equal(await page.getByRole("main").getByRole("link", { name: "DrashX home", exact: true }).getAttribute("href"), "/");
      assert.equal(await page.getByRole("main").getByRole("link", { name: "Browse texts", exact: true }).getAttribute("href"), "/browse");
      await page.waitForFunction(() => /noindex/i.test(document.querySelector("meta[name=robots]")?.content ?? ""));
      await testKeyboardSkip(page);
    }
    await context.close();
  }
  const route = base + "/projects/" + project.slug + "/commentary/genesis/1";
  for (const [width, id] of [[390, editor], [1280, editor], [1280, viewer]]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: width < 768, reducedMotion: "reduce", colorScheme: width < 768 ? "light" : "dark" });
    await context.addCookies([{ name: "sb-127-auth-token", value: session(id), url: base }]);
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    const pageErrors=[];
    page.on("pageerror", error => pageErrors.push(error.message));
    await page.goto(route);
    await page.getByRole("button", { name: "Open commentary for Genesis 1:1", exact: true }).waitFor();
    if (!focusOnly && !passageLabelsOnly && !editorCleanupOnly) await testKeyboardSkip(page);
    else {
      // Wait for the reader client effect without waiting for long-lived realtime requests.
      await page.waitForFunction(() => {
        const workspace = document.querySelector("[data-reader-workspace]");
        if (!workspace) return false;
        document.dispatchEvent(new Event("pointerdown"));
        return workspace.getAttribute("data-verse-input") === "pointer";
      });
      await page.keyboard.press("Shift");
    }
    if (width < 768) await page.locator("dialog.studio-commentary-sheet h2[id]").waitFor({ state: "attached" });
    const verse = number => page.getByRole("button", { name: "Open commentary for Genesis 1:" + number, exact:true }).click();
    const visibleList = () => page.locator("[data-commentary-order-item]:visible").evaluateAll(items => items.map(item => Number(item.dataset.commentaryOrderItem)));
    if (id === viewer) {
      await verse(1);
      assert.equal(await page.locator("[data-commentary-insert]:visible").count(), 0);
      assert.ok((await visibleList()).length > 0);
      assert.equal(await page.getByRole("button",{name:"Reference article",exact:true}).count(),0);
      if (editorCleanupOnly) {
        assert.equal(await page.getByText("Writing goal", {exact:true}).count(), 0);
        await page.goto(route + "/introductions/new?scope=chapter");
        await page.getByRole("heading", {name:"We couldn’t find that page",exact:true}).waitFor();
        assert.equal(await page.getByText("Writing goal", {exact:true}).count(), 0);
        await context.close();
        continue;
      }
      if (passageLabelsOnly) {
        assert.equal(await page.getByRole("button", { name:/^Edit translation for/ }).count(), 0);
        await context.close();
        continue;
      }
      await page.getByRole("link",{name:"Creation overview",exact:true}).click();
      await page.getByRole("heading",{name:"Creation overview",exact:true}).waitFor();
      const response = await page.goto(base+"/projects/reader-fixture/articles/82");
      assert.equal(response?.status(),404);
      assert.match(response?.headers()["cache-control"]??"",/private.*no-store/);
      await page.getByText("This page could not be found.",{exact:true}).waitFor();
      assert.equal(await page.getByText("Creation outside the project",{exact:true}).count(),0);
      assert.deepEqual(pageErrors,[]);
      console.log("Viewer reads a known same-project article but cannot access a foreign article ID.");
      await context.close();
      continue;
    }
    const editorPane = page.getByRole("region", { name: "Add commentary editor" });
    const scope = width < 768 ? page.getByRole("dialog", { name: "Commentary" }) : page.getByRole("complementary", { name: "Commentary panel" });
    const save = () => editorPane.getByRole("button", { name: "Save commentary" }).click();
    async function compose(button, body, target = "Genesis 1:1") {
      const box = await button.boundingBox();
      assert.ok(box.width >= 44 && box.height >= 44);
      if (width >= 768) { await button.focus(); await button.press("Enter"); }
      else await button.tap();
      await editorPane.waitFor();
      assert.equal(await editorPane.evaluate(el => document.getElementById(el.getAttribute("aria-describedby"))?.innerText), "For " + target);
      const panel = await editorPane.boundingBox(), shell = await scope.boundingBox();
      assert.ok(panel.width >= shell.width - 2 && panel.height >= shell.height - 2);
      assert.equal(await editorPane.getByRole("button", { name: "Restore editor size" }).count(), 0);
      assert.equal(await editorPane.getByRole("group", { name: "Formatting controls" }).count(), 1);
      const obscured = await scope.evaluate(s => Array.from(s.querySelectorAll("[data-commentary-order-item] button")).map(button => Boolean(button.closest("[inert]"))));
      assert.ok(obscured.length === 0 || obscured.every(Boolean));
      if (width >= 768) assert(!await page.getByRole("region", {name:"Scripture reader"}).evaluate(el=>Boolean(el.closest("[inert]"))));
      await editorPane.getByRole("textbox", { name: "Commentary", exact:true }).fill(body);
    }
    async function saved(expected, reference = false) {
      await editorPane.waitFor({ state: "hidden" });
      const latest = inserts.at(-1);
      assert.deepEqual([latest.p_previous, latest.p_next], expected);
      if (reference) {
        assert.match(latest.p_body, /Creation overview/);
        assert.match(JSON.stringify(latest.p_document), /"articleReference"/);
        await page.getByRole("link", { name: "Creation overview", exact: true }).waitFor();
      } else await page.getByText(latest.p_body, { exact:true }).waitFor();
    }
    async function insertArticle() {
      await editorPane.getByRole("button", { name: "Reference article" }).click();
      const combobox = editorPane.getByRole("combobox", { name: "Find an article in this project" });
      await combobox.fill("Creation");
      const list = editorPane.getByRole("listbox", { name: "Matching articles" });
      const match = list.getByRole("option", { name: /Creation overview/ });
      await match.waitFor();
      assert.equal(await list.getByRole("option").count(), 1);
      if (width < 768) await match.tap();
      else await combobox.press("Enter");
      await combobox.waitFor({ state: "hidden" });
      await editorPane.getByRole("textbox", { name: "Commentary", exact: true }).getByText("Creation overview").waitFor();
    }
    // Two chapter-one verses in a continuous reader must have different names.
    await page.getByRole("button", { name:"Load next chapter", exact:true }).click();
    for (const chapter of [1, 2]) {
      for (const action of ["Open commentary for", "Edit translation for"]) {
        const button = page.getByRole("button", { name:`${action} Genesis ${chapter}:1`, exact:true });
        await button.waitFor();
        assert.equal(await button.count(), 1);
      }
    }
    await page.goto(route);
    if (width < 768) await page.locator("dialog.studio-commentary-sheet h2[id]").waitFor({state:"attached"});
    const firstVerse = page.getByRole("button", { name:"Open commentary for Genesis 1:1", exact:true });
    if (width < 768) await firstVerse.tap(); else { await firstVerse.focus(); await firstVerse.press("Enter"); }
    const originalCard = scope.locator("#commentary-101");
    await originalCard.getByRole("button", { name:"Commentary options", exact:true }).click();
    await page.getByRole("dialog", { name:"Commentary actions", exact:true }).getByRole("button", { name:"Edit commentary", exact:true }).click();
    const editPane = scope.getByRole("region", { name:"Edit commentary editor", exact:true });
    assert.equal(await editPane.evaluate(el => document.getElementById(el.getAttribute("aria-describedby"))?.innerText), "For Genesis 1:1");
    if (editorCleanupOnly) {
      const body = editPane.getByRole("textbox", {name:"Commentary",exact:true});
      await body.locator("strong").getByText("Observation",{exact:true}).waitFor();
      await body.getByText("Compare the original wording.",{exact:true}).waitFor();
      const reading=editPane.locator("[data-writing-word-count]");
      try{ await reading.and(page.getByText("5 words",{exact:true})).waitFor({timeout:3000}); }
      catch{ console.log("count rendered for saved draft: "+await reading.textContent()); throw Error("Saved note count did not initialize"); }
    }
    await editPane.getByRole("button", { name:"Cancel", exact:true }).click();
    await editPane.waitFor({state:"hidden"});
    await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "Commentary options");
    if (passageLabelsOnly) {
      await scope.getByRole("button", { name:"Add commentary before the first note", exact:true }).click();
      await editorPane.waitFor();
      assert.equal(await editorPane.evaluate(el => document.getElementById(el.getAttribute("aria-describedby"))?.innerText), "For Genesis 1:1");
      await editorPane.getByRole("button", {name:"Cancel",exact:true}).click();
      await editorPane.waitFor({state:"hidden"});
      assert.equal(inserts.length,0);
      assert.deepEqual(pageErrors,[]);
      console.log(width + "px: distinct chapter references; add/edit targets and focus verified");
      await context.close();
      continue;
    }
    if (width < 768) await page.getByRole("button", {name:"Back to reader", exact:true}).click();
    const pendingDraftKey = "drashx:commentary-draft:v1:" + editor + ":9:3:new";
    async function reloadDraft() {
      await page.reload();
      if (width < 768) await page.locator("dialog.studio-commentary-sheet h2[id]").waitFor({state:"attached"});
      await verse(3);
      const first = page.getByRole("button", {name:"Add commentary",exact:true});
      if (width < 768) await first.tap(); else await first.click();
      await editorPane.waitFor();
    }
    await verse(3);
    await compose(page.getByRole("button",{name:"Add commentary",exact:true}),"Unsaved אור · λόγος","Genesis 1:3");
    if (editorCleanupOnly) {
      const count = editorPane.locator("[data-writing-word-count]");
      const legacyGoalKey = "drashx:writing-goal:v1:" + editor + ":9:commentary";
      await page.evaluate(key=>window.localStorage.setItem(key,"3"),legacyGoalKey);
      const expectSimplified = async location => {
        assert.equal(await location.getByText("Writing goal",{exact:true}).count(),0);
        assert.equal(await location.getByText("Use a template",{exact:true}).count(),0);
      };
      const findCount = expected => count.and(page.getByText(expected,{exact:true})).waitFor();
      await findCount("3 words");
      await expectSimplified(editorPane);
      assert.equal(inserts.some(row=>row.p_verse===3),false);
      await editorPane.getByRole("textbox",{name:"Title",exact:true}).fill("Draft title");
      await findCount("3 words");
      await page.waitForFunction(key=>window.sessionStorage.getItem(key)?.includes("Draft title"),pendingDraftKey);
      await reloadDraft();
      await editorPane.getByRole("button",{name:"Recover draft",exact:true}).click();
      await findCount("3 words");
      assert.equal(await editorPane.getByRole("textbox",{name:"Title",exact:true}).inputValue(),"Draft title");
      await expectSimplified(editorPane);
      assert.equal(await page.evaluate(key=>window.localStorage.getItem(key),legacyGoalKey),"3");

      const separate = await context.newPage();
      await separate.goto(route+"/introductions/new?scope=chapter",{timeout:90000,waitUntil:"domcontentloaded"});
      const article = separate.getByRole("textbox",{name:"Article text",exact:true});
      await article.fill("Another אור λόγος");
      await separate.getByText("3 words",{exact:true}).waitFor();
      await expectSimplified(separate);
      assert.equal(await separate.evaluate(()=>document.documentElement.scrollWidth > innerWidth),false);
      await separate.close();
      assert.deepEqual(pageErrors,[]);
      console.log(width+"px: commentary and article counts, saved formatting, draft recovery, and no goal or template controls");
      await context.close();
      continue;
    }    await editorPane.getByRole("textbox",{name:"Title",exact:true}).fill("Draft title");
    await page.waitForFunction(key=>window.sessionStorage.getItem(key)?.includes("Draft title"),pendingDraftKey);
    await reloadDraft();
    const recover = editorPane.getByRole("button",{name:"Recover draft",exact:true});
    await recover.waitFor();
    const recoveryBox = await recover.boundingBox();
    assert.ok(recoveryBox && recoveryBox.height>=44);
    assert.equal(await editorPane.getByRole("textbox",{name:"Commentary",exact:true}).textContent(),"");
    await recover.click();
    await editorPane.getByRole("textbox",{name:"Commentary",exact:true}).getByText("Unsaved אור · λόγος",{exact:true}).waitFor();
    assert.equal(await editorPane.getByRole("textbox",{name:"Title",exact:true}).inputValue(),"Draft title");
    page.once("dialog", dialog => dialog.accept());
    await editorPane.getByRole("button",{name:"Cancel",exact:true}).click();
    await editorPane.waitFor({state:"hidden"});
    assert.equal(await page.evaluate(key=>sessionStorage.getItem(key),pendingDraftKey),null);
    if (width < 768) await page.getByRole("button",{name:"Back to reader",exact:true}).click();
    await verse(1);
    const note = scope.locator("#commentary-101");
    const hiddenNote = scope.locator("#commentary-102");
    await note.getByRole("button", { name: "Commentary options" }).click();
    await page.getByRole("dialog", {name:"Commentary actions",exact:true}).getByRole("button", { name: "Edit commentary", exact: true }).click();
    const content = note.getByRole("textbox", { name: "Commentary", exact: true });
    const draft = "Still writing • בראשית • λόγος";
    await content.fill(draft);
    const expand = note.getByRole("button", { name: "Expand commentary editor" });
    if (width < 768) await expand.tap();
    else await expand.press("Enter");
    const focusPane = scope.getByRole("region", { name: "Expanded commentary editor" });
    await focusPane.waitFor();
    assert.equal(await focusPane.getByRole("textbox", { name: "Commentary", exact: true }).textContent(), draft);
    assert.equal(await hiddenNote.evaluate(el => Boolean(el.closest("[inert]"))), true);
    const hiddenControl = hiddenNote.locator('button[aria-label="Commentary options"]');
    assert.equal(await hiddenControl.evaluate(el => {
      el.focus();
      return el === document.activeElement;
    }), false);
    if (width >= 768) {
      const scripture = page.getByRole("region", { name: "Scripture reader" });
      assert.equal(await scripture.evaluate(el => Boolean(el.closest("[inert]"))), false);
      await scripture.getByRole("button", { name: "Open commentary for Genesis 1:1", exact: true }).focus();
      assert.equal(await scripture.evaluate(el => el.contains(document.activeElement)), true);
    }
    // A newly inserted adjacent control should also stay out of the focus order.
    await hiddenNote.evaluate(el => {
      const action = document.createElement("button");
      action.dataset.fixtureLateAction = "";
      action.textContent = "Fixture late action";
      el.closest("[data-commentary-order-item]").after(action);
    });
    const lateAction = scope.locator("[data-fixture-late-action]");
    await page.waitForFunction(() => Array.from(document.querySelectorAll("[data-fixture-late-action]")).some(el => el.inert));
    assert.equal(await lateAction.evaluate(el => el.inert), true);
    const restore = focusPane.getByRole("button", { name: "Restore editor size" });
    if (width < 768) await restore.tap();
    else await restore.press("Escape");
    await focusPane.waitFor({ state: "hidden" });
    assert.equal(await content.textContent(), draft);
    assert.equal(await hiddenNote.evaluate(el => Boolean(el.closest("[inert]"))), false);
    assert.equal(await hiddenControl.evaluate(el => {
      el.focus({ preventScroll: true });
      return el === document.activeElement;
    }), true);
    assert.equal(await lateAction.evaluate(el => el.inert), false);
    await lateAction.evaluate(el => el.remove());
    const previousSaveCount = inserts.length;
    await note.getByRole("button", { name: "Cancel", exact: true }).click();
    assert.equal(inserts.length, previousSaveCount);
    const insertionRow = page.locator("[data-commentary-gap]:visible").nth(1);
    const row = await insertionRow.boundingBox();
    const target = await insertionRow.getByRole("button").boundingBox();
    assert.ok(row && row.height <= 26 && target && target.width >= 44 && target.height >= 44,
      `Compact spacing should retain a 44 px target (${JSON.stringify({row,target})})`);
    // The add control can be far below the first screen on a busy verse.
    // On open, its full-panel editor must cover the current viewport, not scroll away above it.
    await scope.getByRole("button", { name: "View more", exact: true }).first().click();
    await scope.getByRole("button", { name: "View more", exact: true }).first().click();
    const scrolledInsert = scope.getByRole("button", { name: "Add commentary after the last note" });
    await scrolledInsert.scrollIntoViewIfNeeded();
    if (width >= 768) await scrolledInsert.focus();
    const before = await scope.evaluate(el => el.scrollTop);
    assert.ok(before > 100, `Long fixture must scroll before insertion (got ${before})`);
    const priorInserts = inserts.length;
    if (width < 768) await scrolledInsert.tap();
    else await scrolledInsert.press("Enter");
    await editorPane.waitFor();
    const visibleEditor = await editorPane.evaluate(el => {
      const panel = el.closest(".studio-commentary-surface");
      const bounds = panel.getBoundingClientRect();
      const top = Math.max(bounds.top + 12, 12);
      const hit = document.elementFromPoint(bounds.left + bounds.width / 2, top);
      return { scrollTop: panel.scrollTop, editorAtTop: el.contains(hit) };
    });
    assert.deepEqual(visibleEditor, { scrollTop: 0, editorAtTop: true }, "Editor must replace the scrolled list visibly");
    const commentaryText = editorPane.getByRole("textbox", { name: "Commentary", exact: true });
    await commentaryText.fill("Long editor text. ".repeat(300));
    const canScroll = await editorPane.evaluate(el => {
      const end = el.scrollHeight - el.clientHeight;
      el.scrollTop = end;
      const down = el.scrollTop;
      el.scrollTop = 0;
      return end > 0 && down > 0 && el.scrollTop === 0;
    });
    assert.ok(canScroll, "The editor must scroll independently in both directions");
    page.once("dialog", dialog => dialog.accept());
    await editorPane.getByRole("button", { name: "Cancel", exact: true }).click();
    await editorPane.waitFor({ state: "hidden" });
    await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "Add commentary after the last note");
    assert.ok(Math.abs(await scope.evaluate(el => el.scrollTop) - before) <= 2);
    assert.equal(inserts.length, priorInserts);
    if (width < 768) {
      await page.getByRole("button", { name: "Back to reader", exact: true }).tap();
      const trigger = page.getByRole("button", { name: "Open commentary for Genesis 1:2", exact:true });
      await trigger.scrollIntoViewIfNeeded();
      await trigger.tap();
    }
    const sheetPassage = await page.evaluate(() => ({ pathname: location.pathname, y: scrollY }));
    if (width < 768) await page.evaluate(() => {
      const original = Element.prototype.scrollIntoView;
      window.fixtureAncestorScroll = 0;
      Element.prototype.scrollIntoView = function (...args) {
        if (this.matches("article[id^='commentary-']") && this.closest("dialog.studio-commentary-sheet")) window.fixtureAncestorScroll++;
        return original.apply(this, args);
      };
    });
    if (width < 768) {
      await compose(page.getByRole("button", { name: "Add commentary", exact:true }), "My first note","Genesis 1:2");
      await insertArticle();
      await save();
      await saved([null, null], true);
      assert.equal(inserts.length, priorInserts + 1);
      assert.equal(await page.evaluate(() => window.fixtureAncestorScroll), 0, "A saved note must scroll only its own pane");
      assert.deepEqual(await page.evaluate(() => ({ pathname: location.pathname, y: scrollY })), sheetPassage);
      const inVerse = notes.find(note => note.verse_id === 2);
      assert.deepEqual(await visibleList(), [inVerse.id]);
      await compose(page.getByRole("button", { name: "Add commentary after the last note" }), "Cancel note","Genesis 1:2");
      page.once("dialog", dialog => dialog.dismiss());
      await editorPane.getByRole("button", { name: "Cancel" }).click();
      assert.equal(await editorPane.getByRole("textbox",{name:"Commentary",exact:true}).textContent(), "Cancel note");
      page.once("dialog", dialog => dialog.accept());
      await editorPane.getByRole("button", { name: "Cancel" }).click();
      await editorPane.waitFor({state:"hidden"});
      await page.getByRole("button", { name: "Back to reader", exact: true }).tap();
      await scope.waitFor({state:"hidden"});
      await page.waitForFunction(() => !document.querySelector("[data-studio-sheet-active]"));
      assert.deepEqual(await page.evaluate(() => ({ pathname: location.pathname, y: scrollY })), sheetPassage);
      await page.getByRole("button", { name: "Open commentary for Genesis 1:2", exact:true }).tap();
      await scope.waitFor();
      assert.deepEqual(await visibleList(), [inVerse.id]);
      const card = scope.locator("#commentary-" + inVerse.id);
      const options = card.getByRole("button", {name:"Commentary options"});
      await options.tap();
      const actions = page.getByRole("dialog", {name:"Commentary actions",exact:true});
      const edit = actions.getByRole("button", {name:"Edit commentary",exact:true});
      await edit.evaluate(button => button.addEventListener("pointerdown", () => {
        // A focus transition before click must not unmount the selected action.
        document.body.dispatchEvent(new FocusEvent("focusin", {bubbles:true}));
      }, {capture:true,once:true}));
      await edit.tap();
      const edited = "Updated by the mobile edit control.";
      await card.getByRole("textbox", {name:"Commentary",exact:true}).fill(edited);
      await card.getByRole("button", {name:"Save commentary"}).tap();
      await card.getByRole("textbox", {name:"Commentary",exact:true}).waitFor({state:"hidden"});
      await card.getByText(edited,{exact:true}).waitFor();
      assert.equal(inVerse.body, edited);
      await options.tap();
      await page.getByRole("dialog", {name:"Commentary actions",exact:true}).getByRole("button", {name:"Delete commentary",exact:true}).tap();
      const confirmDelete = page.getByRole("dialog", {name:"Delete commentary?",exact:true});
      await confirmDelete.getByRole("button", {name:"Cancel",exact:true}).tap();
      assert.ok(notes.some(note => note.id === inVerse.id));
      await options.tap();
      await page.getByRole("dialog", {name:"Commentary actions",exact:true}).getByRole("button", {name:"Delete commentary",exact:true}).tap();
      await confirmDelete.getByRole("button", {name:"Delete commentary",exact:true}).tap();
      await card.waitFor({state:"detached"});
      assert.ok(!notes.some(note => note.id === inVerse.id));
      await scope.getByRole("button", {name:"Add commentary",exact:true}).waitFor();
      await scope.getByRole("button", {name:"Back to reader",exact:true}).tap();
      await scope.waitFor({state:"hidden"});
    } else {
      assert.deepEqual(await visibleList(), [101, 102]);
      await compose(page.getByRole("button", { name: "Add commentary before the first note" }), "At the top");
      await save(); await saved([null, 101]);
      await compose(page.getByRole("button", { name: "Add commentary between notes 2 and 3" }), "In the middle");
      await insertArticle();
      const footnoteButton = editorPane.getByRole("button", { name: "Add footnote", exact: true });
      const footnoteDialog = page.getByRole("dialog", { name: "Add footnote", exact: true });
      await footnoteButton.click();
      await footnoteDialog.getByRole("textbox", { name: "Footnote text" }).press("Escape");
      await footnoteDialog.waitFor({ state: "hidden" });
      assert.ok(await editorPane.isVisible(), "Escape closes the footnote dialog, not the composer");
      await footnoteButton.click();
      await footnoteDialog.getByRole("textbox", { name: "Footnote text" }).fill("A retained footnote");
      await footnoteDialog.getByRole("button", { name: "Save footnote" }).click();
      await save(); await saved([101, 102], true);
      assert.match(JSON.stringify(inserts.at(-1).p_notes), /A retained footnote/);
      const primaryAdd = scope.getByRole("button", { name: "Add commentary", exact: true });
      assert.ok(await primaryAdd.isVisible(), "A populated verse still exposes its primary Add action");
      await compose(primaryAdd, "At the bottom");
      const title = editorPane.getByRole("textbox", { name: "Title", exact: true });
      const toolbar = editorPane.getByRole("group", { name: "Formatting controls" });
      const titleBox = await title.boundingBox();
      const toolbarBox = await toolbar.boundingBox();
      assert.ok(titleBox && toolbarBox && titleBox.y < toolbarBox.y, "Title precedes the body toolbar");
      await title.fill("כותרת");
      assert.equal(await title.evaluate(el => getComputedStyle(el).direction), "rtl");
      await title.clear();
      rejectNext = true;
      await save();
      const newPosition = editorPane.getByRole("combobox",{name:"Choose a new position"});
      await newPosition.waitFor();
      assert.equal(await editorPane.getByRole("textbox",{name:"Commentary",exact:true}).textContent(), "At the bottom");
      assert.ok(await editorPane.getByRole("button",{name:"Save commentary"}).isDisabled());
      const currentKey = "drashx:commentary-draft:v1:"+editor+":9:1:new";
      assert.match(await page.evaluate(key=>sessionStorage.getItem(key),currentKey),/At the bottom/);
      await newPosition.selectOption("102-end");
      await save(); await saved([102, null]);
      assert.equal(await page.evaluate(key=>sessionStorage.getItem(key),currentKey),null);
      const savedOrder = notes.filter(note => note.verse_id === 1).map(note => note.id);
      await page.reload();
      await verse(1);
      assert.deepEqual(await visibleList(), savedOrder);
      const link = page.getByRole("link", { name:"Creation overview", exact: true });
      assert.equal(await link.getAttribute("href"), "/projects/reader-fixture/articles/81");
      await link.click();
      await page.getByRole("heading", { name:"Creation overview", exact: true }).waitFor();
    }
    assert.deepEqual(pageErrors,[]);
    console.log(width + "px: full-pane editor, insertion targets, save and draft handling verified");
    await context.close();
  }
  }
} finally { await browser?.close(); next.kill(); fixture.closeAllConnections(); fixture.close(); }

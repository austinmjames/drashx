import {selectMenuValue} from "./select-menu-test-helper.mjs";
import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const legacy=documentBySlug("privacy");
const current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
const fixturePublication=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];
// Real reader and public API against disposable two-edition Supabase fixtures.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import chromiumBundle from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const userId = "00000000-0000-4000-8000-000000007011";
const user = { id: userId, email: "edition-reader@example.test", aud: "authenticated", role: "authenticated", user_metadata: {}, app_metadata: {} };
const project = { id: 12, slug: "translation-fixture", title: "Translation fixture", owner_id: userId, created_at: "2026-01-01T00:00:00Z" };
const books = [{ id: 1, slug: "genesis", osis_code: "Gen", work_id: 1 }, { id: 2, slug: "exodus", osis_code: "Exod", work_id: 1 }];
const calls = [];
let policy = null;
let edits = [];
let saves = 0;
let fixtureRole = "owner";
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
  if (entity === "legal_documents") return send(fixturePublication);
    if (entity === "legal_acceptances") return send(["terms", "privacy", "acceptable-use"].map(slug => ({ slug, version: slug === "privacy" ? notice.version : "2026-12-14.2" })));
  if (entity === "profiles") return send([{ id: userId, full_name: "Fixture", details_prompted_at: "2026-01-01", reader_prefs: null }]);
  if (entity === "projects") return send([project]);
  if (entity === "project_members") return send([{ role: fixtureRole, user_id: userId, project_id: project.id }]);
  if (entity === "books") return send(books.filter(book => eq("slug") === book.slug || eq("osis_code") === book.osis_code));
  if (entity === "chapters") {
    const number = Number(eq("number"));
    return send([{ id: Number(eq("book_id")) * 100 + number, number }]);
  }
  if (entity === "work_base_translations") return send([{ translation_id: 1, translations: { title: "Base English" } }]);
  if (entity === "translations" && eq("slug")) return send([{ id: 1, title: "Base English" }]);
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
    })).filter(row => !eq("id") || row.id === Number(eq("id"))));
  }
  if (entity === "project_progress") return send({ commentaries: 0, unresolvedReplies: 0, books: [] });
  if (entity === "project_translation_settings") return send(policy ? [policy] : []);
  if (entity === "choose_project_translation" || entity === "studio_save_translation_exact" || entity === "studio_save_translation_checked") {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    assert.equal(input.p_project, project.id);
    if (entity === "choose_project_translation") {
      if (policy?.locked_at) return send(false);
      policy = { edition: input.p_edition, locked_at: null };
      return send(true);
    }
    assert.equal(input.p_edition, policy?.edition ?? "standard");
    assert.equal(input.p_verse, 10101);
    assert.equal(input.p_book, "genesis");
    assert.equal(input.p_chapter, 1);
    assert.deepEqual(input.p_notes, []);
    if (input.p_body !== null) {
      policy = { edition: input.p_edition, locked_at: new Date().toISOString() };
      saves++;
    }
    edits = input.p_body === null ? [] : [{ verse_id: input.p_verse, body: input.p_body, is_edited: true }];
    return send(null);
  }
  if (entity === "project_verse_translations") return send(edits);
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
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (await chromiumBundle.executablePath()), args: chromiumBundle.args });
  for (const width of [390, 1280]) {
    fixtureRole="owner";
    policy = null;
    edits = [];
    saves = 0;
    const page = await browser.newPage({ viewport: { width, height: 850 }, hasTouch: width < 768, isMobile: width < 768, reducedMotion:"reduce" });
    page.setDefaultTimeout(15_000);
    const encode = data => Buffer.from(JSON.stringify(data)).toString("base64url");
    const expires_at = Math.floor(Date.now() / 1000) + 3600;
    const access_token = [encode({ alg: "HS256" }), encode({ sub: userId, exp: expires_at }), "fixture"].join(".");
    await page.context().addCookies([{ url: base, name: "sb-127-auth-token", value: `base64-${encode({ access_token, expires_at, refresh_token: "fixture", user })}` }]);
    const details = `${base}/projects/${project.slug}`;
    await page.goto(details + "?tab=settings");
    const picker = page.getByRole("combobox", { name: "Base edition" });
    await selectMenuValue(picker,"asv-1901");
    await page.getByRole("button", { name: "Save base translation" }).click();
    await page.getByRole("status").filter({hasText:"Base translation saved."}).waitFor();
    assert.equal(policy.edition, "asv-1901");
    await page.goto(details + "/commentary/genesis/1");
    const verse = page.locator('[id="Gen.1.1"]');
    const pencil = verse.getByRole("button", { name: "Edit translation for Genesis 1:1", exact: true });
    const field = verse.getByRole("textbox", { name: "English translation", exact: true });
    const modal = page.getByRole("dialog", { name: /first edit locks/ });
    await verse.getByText(/In the beginning God created/).waitFor();
    const neighbor = page.locator('[id="Gen.1.2"]');
    const neighborPencil = neighbor.locator('[data-translation-edit-trigger]');
    const opacity = el => el.evaluate(node => getComputedStyle(node).opacity);
    await pencil.waitFor({state:"attached"});
    await neighborPencil.waitFor({state:"attached"});
    const target=verse.locator("[data-translation-press-target]");
    const actions=verse.getByRole("group",{name:"Translation actions"});
    const session=width<768?await page.context().newCDPSession(page):null;
    const touch=async(type,points)=>session.send("Input.dispatchTouchEvent",{type,touchPoints:points});
    const hold=async()=>{await target.scrollIntoViewIfNeeded();const box=await target.boundingBox();assert(box);const p={x:box.x+Math.min(20,box.width/2),y:box.y+10};await touch("touchStart",[p]);await actions.waitFor();await touch("touchEnd",[]);};
    const edit=async()=>{if(width>=768){await pencil.click();return;}await hold();await actions.getByRole("button",{name:"Edit",exact:true}).tap();};
    if (width >= 768) {
      await page.mouse.move(0, 0);
      assert.equal(await opacity(pencil), "0");
      assert.equal(await opacity(neighborPencil), "0");
      const boxBefore = await pencil.boundingBox();
      await verse.hover();
      assert.equal(await opacity(pencil), "1");
      assert.equal(await opacity(neighborPencil), "0");
      assert.deepEqual(await pencil.boundingBox(), boxBefore, "hover leaves edit position unchanged");
      await neighbor.hover();
      await page.waitForFunction(()=>{
        const first=document.getElementById("Gen.1.1"), second=document.getElementById("Gen.1.2");
        return !first?.matches(":hover") && second?.matches(":hover") && getComputedStyle(first.querySelector("[data-translation-edit-trigger]")).opacity==="0";
      });
      assert.equal(await opacity(neighborPencil), "1");
      await page.mouse.move(0,0);
      await verse.getByRole("button", {name: /^Open commentary for/}).focus();
      await page.keyboard.press("Tab");
      await pencil.focus();
      assert.equal(await opacity(pencil), "1", "keyboard focus reveals edit");
      assert.equal(await opacity(neighborPencil), "0");
    } else {
      assert((await pencil.boundingBox()).width>=44);
      assert((await neighborPencil.boundingBox()).width>=44);
      await target.scrollIntoViewIfNeeded();let box=await target.boundingBox();assert(box);let pt={x:box.x+20,y:box.y+10};
      await touch("touchStart",[pt]);await touch("touchMove",[{x:pt.x,y:pt.y+40}]);await page.waitForTimeout(650);await touch("touchCancel",[]);assert.equal(await actions.count(),0);
      await hold();await actions.getByRole("button",{name:"Cancel",exact:true}).tap();await actions.waitFor({state:"hidden"});assert.equal(await modal.count(),0);assert.equal(saves,0);
      await target.tap({position:{x:20,y:10}});const commentary=page.getByRole("dialog",{name:"Commentary",exact:true});await commentary.waitFor();await commentary.getByRole("button",{name:"Back to reader",exact:true}).tap();await commentary.waitFor({state:"hidden"});
    }
    await edit();
    await modal.waitFor();
    const dialogBox = await modal.boundingBox();
    assert.ok(dialogBox && dialogBox.x >= 0 && dialogBox.x + dialogBox.width <= width);
    assert.equal(await modal.getByRole("button", { name: "Cancel", exact: true }).evaluate(button => button === document.activeElement), true);
    await page.keyboard.press("Escape");
    await modal.waitFor({ state: "hidden" });
    assert.equal(await field.isVisible(), false);
    await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "Edit translation for Genesis 1:1");
    assert.equal(policy.locked_at, null);
    assert.equal(saves, 0);
    await page.goto(details + "/commentary/genesis/1?edit=first");
    await modal.waitFor();
    await modal.getByRole("button", { name: "Cancel", exact: true }).click();
    await modal.waitFor({ state: "hidden" });
    assert.equal(policy.locked_at, null);
    await edit();
    await modal.getByRole("button", { name: "Continue editing" }).click();
    assert.match(await field.innerText(), /^In the beginning God created/);
    assert.equal(policy.locked_at, null);
    await verse.getByRole("button", { name: "Cancel", exact: true }).click();
    assert.equal(saves, 0);
    await edit();
    await modal.getByRole("button", { name: "Continue editing" }).click();
    await field.fill("A project-specific translation.");
    await verse.getByRole("button", { name: "Save translation", exact: true }).click();
    await field.waitFor({ state: "hidden" });
    await verse.getByText("A project-specific translation.", { exact: true }).waitFor();
    assert.ok(policy.locked_at);
    assert.equal(saves, 1);
    await page.goto(details + "/commentary/genesis/1");
    await verse.getByText("A project-specific translation.", { exact: true }).waitFor();
    await edit();
    await field.waitFor();
    assert.equal(await modal.count(), 0);
    await page.goto(details + "?tab=settings");
    await page.getByText("Locked after the first saved edit.", { exact: false }).waitFor();
    assert.equal(await picker.count(), 0);
    if(width<768){fixtureRole="viewer";await page.goto(details+"/commentary/genesis/1");await verse.getByText("A project-specific translation.",{exact:true}).waitFor();assert.equal(await verse.locator("[data-translation-press-target]").count(),0);assert.equal(await pencil.count(),0);}
    await page.close();
    console.log(`${width}px: choice, first-edit dialog, Cancel, saved lock and subsequent edits passed.`);
  }
} finally {
  await browser?.close();
  next.kill();
  fixture.closeAllConnections();
  fixture.close();
}

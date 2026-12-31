// Commentary beside the text in a project: the middle pane's second passage (AUS-304) and Two passages (AUS-302).
// A production build and a local API with made-up data. Usage: node scripts/verify-reader-panes-browser.mjs [width]   (DRASHX_SHOTS=folder for pictures)
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import { documentBySlug, documentBody } from "../lib/legal.ts";
import { reviewedAnalyticsPublication as notice, reviewedAnalyticsDisclosure as disclosure } from "../lib/analytics-policy-manifest.mjs";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";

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
const legacy=documentBySlug("privacy"),privacy={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(s=>s.heading==="Cookies and analytics"?{...s,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:s)};
const legal=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(privacy),requires_acceptance:true}];
const saved = [];
const notes = [{ id: 901, verse_id: 103, body: "Kept on another chapter", title: "" }].map(note => ({ ...note, author_id: editor, kind: "lemma", body_doc: null, end_verse_id: null, sort_order: 0, commentary_footnotes: [], project_commentary_discussions: [] }));
const verses = chapter => Array.from({ length: chapter === 1 ? 31 : 25 }, (_, i) => ({ id: (chapter - 1) * 100 + i + 1, chapter_id: chapter, number: i + 1, osis_id: `Gen.${chapter}.${i + 1}`, original_text: "בראשית", verse_translations: [{ translation_id: 1, body: `Verse ${chapter}:${i + 1}` }] }));
let broken = false;
const fixture = createServer(async (req, res) => {
  const path = new URL(req.url, "http://localhost"), name = path.pathname.split("/").at(-1), asked = key => path.searchParams.get(key)?.match(/\d+/g)?.map(Number);
  let id;
  try { id = JSON.parse(Buffer.from(req.headers.authorization.split(".")[1], "base64url")).sub; } catch {}
  const role = id === editor ? "owner" : id === viewer ? "viewer" : null;
  function send(data, status = 200) {
    if (req.headers.accept?.includes("object") && Array.isArray(data)) data = data[0] ?? null;
    res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(data));
  }
  switch (name) {
    case "user": return role ? send(user(id)) : send({ message: "Sign in required" }, 401);
    case "profiles": return send(role ? [{ id, full_name: role, details_prompted_at: "2026-01-01" }] : []);
    case "legal_acceptances": return send(["terms", "privacy", "acceptable-use"].map(slug => ({ slug, version: slug === "privacy" ? notice.version : "2026-12-14.2" })));
    case "legal_documents": return send(legal);
    case "projects": return send(role ? [project] : []);
    case "project_members": return send(role ? [{ project_id: project.id, user_id: id, role, projects: project }] : []);
    case "books": return send([{ id: 1, slug: "genesis", work_id: 1, osis_code: "Gen", title: "Genesis" }]);
    case "chapters": { const number = asked("number")?.[0]; if (broken && number === 2) return send({ message: "down" }, 500); return send([1, 2].filter(chapter => !number || chapter === number).map(chapter => ({ id: chapter, number: chapter }))); }
    case "verses": return send([...verses(1), ...verses(2)].filter(row => (!asked("id") || asked("id").includes(row.id)) && (!asked("chapter_id") || asked("chapter_id").includes(row.chapter_id)) && (!path.searchParams.get("osis_id") || path.searchParams.get("osis_id") === "eq." + row.osis_id)));
    case "work_base_translations": return send([{ translation_id: 1 }]);
    case "commentaries": return send(role ? notes.filter(note => !asked("verse_id") || asked("verse_id").includes(note.verse_id)) : []);
    case "studio_insert_commentary": case "studio_save_commentary": {
      const parts = []; for await (const part of req) parts.push(part);
      const sent = JSON.parse(Buffer.concat(parts)), made = { ...notes[0], id: 1000 + saved.length, verse_id: sent.p_verse, body: sent.p_body, body_doc: sent.p_document, title: sent.p_title };
      saved.push(made); notes.push(made); return send(made.id);
    }
    default: return send([]);
  }
});
fixture.listen(Number(process.env.DRASHX_TEST_API_PORT) || 4567, "127.0.0.1");
await once(fixture, "listening");
const port = process.env.DRASHX_TEST_PORT ?? "4568", base = "http://127.0.0.1:" + port, shots = process.env.DRASHX_SHOTS;
const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port], { env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", DRASHX_PUBLIC_METRICS_ENABLED: "0", NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:" + fixture.address().port, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fixture" }, stdio: "inherit" });
const axe = readFileSync("node_modules/axe-core/axe.min.js", "utf8");
let browser;
try {
  let ready = false;
  for (let i = 0; i < 100 && !ready; i++) { try { ready = (await fetch(base + "/pricing")).ok; } catch { await sleep(100); } }
  assert(ready);
  browser = await chromium.launch({ executablePath: process.env.DRASHX_CHROMIUM_PATH ?? await bundled.executablePath(), args: bundled.args });
  const widths = process.argv.slice(2).map(Number);
  await Promise.all((widths.length ? widths : [320, 768, 1280, 1440]).map(async width => {
    const phone = width < 768, context = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: phone, colorScheme: width === 1280 || width === 320 ? "dark" : "light", reducedMotion: "reduce", serviceWorkers: "block" });
    await context.route("**/*", route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
    await context.addCookies([{ name: "sb-127-auth-token", value: session(editor), url: base }]);
    const page = await context.newPage(); page.setDefaultTimeout(12_000); const faults = []; page.on("pageerror", error => faults.push(String(error)));
    const panel = phone ? page.locator("dialog.studio-commentary-sheet[open]") : page.getByRole("complementary", { name: "Commentary panel" }), close = async () => { if (phone) { await panel.getByRole("button", { name: "Back to reader" }).click(); await panel.waitFor({ state: "detached" }); } };
    const check = async name => {
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + " fits"); await page.evaluate(axe);
      assert.deepEqual(await page.evaluate(() => axe.run(document.querySelector("dialog[open]") ?? document.querySelector("[data-reader-workspace]"), { runOnly: ["wcag2a", "wcag2aa"] }).then(found => found.violations.map(one => one.id + ": " + one.nodes.map(node => node.target.join(" ")).join(", ")))), [], name);
      if (shots) await page.screenshot({ path: `${shots}/${name}-${width}.png` });
    };
    // Bring the actual verse row clear of the sticky header and the
    // optional welcome tip, as a person scrolling the reader would do.
    const clickVerse = async id => {
      const control = page.locator(`[id="${id}-commentary-trigger"]`);
      await control.evaluate(el=>el.closest("[data-studio-verse-card]")?.scrollIntoView({block:"center"}));
      // A first-visit walkthrough may have its own action buttons over
      // adjacent text. Dismiss it by its real control, never force-click.
      if(!await control.click({trial:true,timeout:1200}).then(()=>true,()=>false)){
        const dismiss=page.getByRole("button",{name:"Dismiss tips",exact:true}).filter({visible:true});
        if(await dismiss.count())await dismiss.first().click();
        await control.evaluate(el=>el.closest("[data-studio-verse-card]")?.scrollIntoView({block:"center"}));
      }
      await control.click();
    };
    const editorBox = panel.locator("[contenteditable=true]").filter({ visible: true }), compose = async () => { if (!await editorBox.count()) await panel.getByRole("button", { name: /^(Add|New) (commentary|note)/ }).filter({ visible: true }).first().click(); await editorBox.waitFor(); };
    if (width >= 1440) {
      // In the project reader: the chapter on the left, another chapter in the middle, one commentary panel on the right.
      await page.goto(base + "/projects/reader-fixture/commentary/genesis/1?v=1"); await panel.waitFor();
      await page.getByRole("button", { name: "View", exact: true }).click(); await page.getByRole("group", { name: "View", exact: true }).getByRole("button", { name: "Second passage" }).click();
      const middle = page.getByRole("complementary", { name: "Middle pane: Second passage" }), box = middle.getByRole("textbox", { name: "Second passage" }); await box.fill("Genesis 2"); await box.press("Enter"); await middle.getByRole("button", { name: /^Open commentary for .+ 2:3$/ }).waitFor();
      await clickVerse("Gen.1.2"); await compose(); await editorBox.fill("Unfinished on 1:2");
      const third = middle.getByRole("button", { name: /^Open commentary for .+ 2:3$/ }); await third.click(); await panel.getByText("Kept on another chapter").waitFor(); assert.equal(await third.getAttribute("aria-pressed"), "true"); assert.equal(new URL(page.url()).pathname, "/projects/reader-fixture/commentary/genesis/1");
      await check("second-passage"); await clickVerse("Gen.1.2"); await editorBox.waitFor(); assert.equal(await editorBox.innerText(), "Unfinished on 1:2", "a draft waits on its verse");
    }
    if (!phone) {
      // The layout survives a reload and is there from the first paint (AUS-235).
      await page.addInitScript(() => { window.shifts = 0; new PerformanceObserver(list => { for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.shifts += entry.value; }).observe({ type: "layout-shift", buffered: true }); });
      const wide = width >= 1440, address = base + "/projects/reader-fixture/commentary/genesis/1?v=1", region = page.getByRole("region", { name: "Scripture reader" }), size = () => region.evaluate(el => Math.round(el.getBoundingClientRect().width));
      await page.goto(address); await page.getByRole("button", { name: "Collapse commentary" }).waitFor();
      const divider = page.getByRole("separator", { name: "Resize panel" }); await divider.focus(); await page.keyboard.press("ArrowLeft"); await page.keyboard.press("ArrowLeft"); const share = await divider.getAttribute("aria-valuenow"), open = await size();
      await page.getByRole("button", { name: "Collapse commentary" }).click(); const closed = await size(); assert(closed > open);
      await page.goto(address, { waitUntil: "load" }); await page.getByRole("button", { name: "Expand commentary" }).waitFor(); await sleep(300);
      assert.equal(await size(), closed, "a closed panel stays closed"); const moved = await page.evaluate(() => window.shifts); assert(moved < 0.05, `the closed layout does not jump in: ${moved}`);
      if (shots) await page.screenshot({ path: `${shots}/kept-closed-${width}.png` });
      // Choosing a verse opens it, at the width kept before.
      await clickVerse("Gen.1.2"); await page.getByRole("button", { name: "Collapse commentary" }).waitFor(); assert.equal(await divider.getAttribute("aria-valuenow"), share); assert.equal(await size(), open);
      await page.goto(address); await page.getByRole("button", { name: "Collapse commentary" }).waitFor(); assert.equal(await size(), open, "an open one opens again");
      if (wide) {
        // Under 1440px three panes become two, and return with the room.
        const pane = page.getByRole("complementary", { name: /^Middle pane/ }); await pane.waitFor(); const three = await size();
        await page.setViewportSize({ width: 1400, height: 900 }); await pane.waitFor({ state: "detached" }); await page.setViewportSize({ width, height: 900 }); await pane.waitFor(); assert.equal(await size(), three);
      }
      // Writing beside a large map: the verse, the tabs and the editor are all in view, and the words are kept.
      if (width >= 1280) {
        await page.goto(base + "/projects/reader-fixture/commentary/genesis/2?v=14");
        if (wide) { const pane = page.getByRole("complementary", { name: /^Middle pane/ }); await pane.getByRole("combobox", { name: "Middle pane" }).click(); await page.getByRole("option", { name: "Map", exact: true }).click(); await pane.getByRole("button", { name: "Enlarge map" }).click(); }
        else { await panel.getByRole("tab", { name: "Research" }).click(); const aside = page.locator("[data-studio-panel]"); await aside.locator("details", { hasText: "Creation" }).first().locator("summary").click(); await aside.getByRole("button", { name: "Show Creation on the timeline" }).first().click(); }
        const strip = page.locator("[data-studio-panel]"), verseBox = strip.getByRole("region", { name: "Verse", exact: true }); await verseBox.waitFor(); await strip.getByRole("tab", { name: "Commentary" }).click();
        await strip.getByRole("button", { name: /^(Add|New) (commentary|note)/ }).filter({ visible: true }).first().click(); const box = strip.locator("[contenteditable=true]").filter({ visible: true }); await box.fill("Beside the map");
        const [verseAt, tabsAt, boxAt] = await Promise.all([verseBox.boundingBox(), strip.getByRole("tablist").first().boundingBox(), box.boundingBox()]); assert(verseAt.y + verseAt.height <= tabsAt.y && tabsAt.y + tabsAt.height <= boxAt.y, "nothing covers the verse"); assert(boxAt.height >= 40);
        if (shots) await page.screenshot({ path: `${shots}/large-write-${width}.png` });
        await page.getByRole("button", { name: "Back to the text" }).click(); if (!wide) await strip.getByRole("tab", { name: "Commentary" }).click(); assert.equal(await box.innerText(), "Beside the map");
        page.once("dialog", dialog => dialog.accept()); await page.goto(address);
      }
      // A link to commentary shows it and leaves the kept choice alone.
      await page.getByRole("button", { name: "Collapse commentary" }).click(); await page.goto(address + "&openCommentary=1"); await page.getByRole("button", { name: "Collapse commentary" }).waitFor(); await page.goto(address); await page.getByRole("button", { name: "Expand commentary" }).waitFor();
      await page.getByRole("button", { name: "Expand commentary" }).click();
    }
    if (phone) {
      // The panel rises from the bottom over half the phone, with the verse above it (AUS-235).
      const tall = 900, trigger = page.locator('[id="Gen.1.9-commentary-trigger"]'), top = () => panel.evaluate(el => Math.round(el.getBoundingClientRect().top)), rest = async (want, why) => { await sleep(260); assert(Math.abs(await top() - want) <= 2, `${why}: ${await top()} is not ${want}`); };
      const half = Math.round(tall * .42), card = page.locator('[id="Gen.1.9"]'), handle = panel.locator("[data-sheet-handle]"), pull = async (by, steps = 8) => { const box = await handle.boundingBox(); await page.mouse.move(width / 2, box.y + 10); await page.mouse.down(); for (let i = 1; i <= steps; i++) { await page.mouse.move(width / 2, box.y + 10 + by * i / steps); await sleep(16); } await sleep(120); await page.mouse.up(); };
      await page.goto(base + "/projects/reader-fixture/commentary/genesis/1"); await sleep(800); await page.evaluate(() => document.getElementById("Gen.1.9").scrollIntoView({ block: "center" })); await sleep(200); const at = () => trigger.evaluate(el => Math.round(el.getBoundingClientRect().top));
      await trigger.click(); await panel.waitFor(); await rest(half, "opens at half"); { const box = await card.boundingBox(); assert(box.y >= 0 && box.y < half - 40, "the verse is above the panel"); } assert.equal(await page.locator("[data-tip]").filter({ visible: true }).count(), 0, "no tip behind the panel"); await check("phone-half");
      const size = await handle.boundingBox(); assert(size.height >= 44 && size.width >= 44); assert.equal(await handle.getAttribute("aria-label"), "Expand panel");
      await handle.focus(); await page.keyboard.press("Enter"); await rest(0, "Enter fills the phone"); assert.equal(await handle.getAttribute("aria-label"), "Shrink panel"); await handle.click(); await rest(half, "a press shrinks it");
      await pull(-300); await rest(0, "dragged up"); await pull(350); await rest(half, "dragged down"); await pull(60); await rest(half, "a short pull goes back");
      // Another tab keeps the height; writing takes the whole phone and keeps the words.
      await panel.getByRole("tab", { name: "Research" }).click(); await rest(half, "another tab"); await panel.getByRole("tab", { name: "Commentary" }).click();
      await compose(); await editorBox.click(); await rest(0, "writing"); await editorBox.fill("On the phone"); if (shots) await page.screenshot({ path: `${shots}/phone-write-${width}.png` });
      page.once("dialog", dialog => dialog.accept()); await page.goto(base + "/projects/reader-fixture/commentary/genesis/1"); await sleep(800); await page.evaluate(() => document.getElementById("Gen.1.9").scrollIntoView({ block: "center" })); await sleep(400);
      // Pulled away, and back at the same place in the text with the focus on the verse.
      const place = async () => [await page.evaluate(() => scrollY), await at()], again = await place(); await trigger.click(); await panel.waitFor(); await rest(half, "half again"); await pull(330); await panel.waitFor({ state: "detached" }); await sleep(150); assert.deepEqual(await place(), again, "the text is where it was"); assert(await trigger.evaluate(el => el === document.activeElement));
      await page.keyboard.press("Control+."); await panel.waitFor(); await page.keyboard.press("Escape"); await panel.waitFor({ state: "detached" });
      // The height is kept.
      await trigger.click(); await handle.click(); await rest(0, "full"); await page.reload(); await trigger.click(); await panel.waitFor(); await rest(0, "full after a reload"); await handle.click(); await close();
    } else {
      // Ctrl or Command + . takes the focus along.
      await page.goto(base + "/projects/reader-fixture/commentary/genesis/1?v=1"); await page.getByRole("button", { name: "Collapse commentary" }).waitFor(); await sleep(600); await page.keyboard.press("Control+."); await page.getByRole("button", { name: "Expand commentary" }).waitFor(); await page.keyboard.press("Control+."); await page.getByRole("button", { name: "Collapse commentary" }).waitFor();
      assert(await page.evaluate(() => Boolean(document.activeElement?.closest("[data-studio-panel]"))), "the focus is in the panel"); await page.keyboard.press("Control+."); await page.getByRole("button", { name: "Expand commentary" }).waitFor(); assert.equal(await page.evaluate(() => document.activeElement?.id), "Gen.1.1-commentary-trigger"); await page.keyboard.press("Control+.");
    }
    await page.goto(base + "/research/panels?left=genesis+1&right=genesis+2&left-text=both&right-text=both&linked=0");
    const left = page.getByRole("region", { name: "First passage" }), right = page.getByRole("region", { name: "Second passage" }), verse = (side, at) => side.getByRole("button", { name: new RegExp(`^Open commentary for .+ ${at}$`) });
    await verse(left, "1:4").waitFor(); await check("passages");
    assert.equal(await page.getByRole("button", { name: "View", exact: true }).count(), 0);
    // A verse on either side, by its words or its number.
    await left.locator('[data-verse="4"]').getByText(/God saw|Verse 1:4|light/).first().click(); await panel.getByRole("heading", { name: /1:4$/ }).waitFor(); assert.equal(await verse(left, "1:4").getAttribute("aria-pressed"), "true");
    await compose(); await editorBox.fill(`Draft at ${width}`); await check("passages-panel");
    // A phone writes on the whole screen, so the other verses wait until it is saved.
    if (!phone) {
    await verse(right, "2:3").click(); await panel.getByText("Kept on another chapter").waitFor(); assert.equal(await verse(left, "1:4").getAttribute("aria-pressed"), "false"); assert.equal(await verse(right, "2:3").getAttribute("aria-pressed"), "true"); await close();
    await verse(left, "1:4").click(); await editorBox.waitFor(); assert.equal(await editorBox.innerText(), `Draft at ${width}`);
    }
    await panel.getByRole("button", { name: /^Save/ }).filter({ visible: true }).first().click(); await page.getByText("Commentary saved.").waitFor(); await editorBox.waitFor({ state: "detached" }); await panel.getByText(`Draft at ${width}`).filter({ visible: true }).first().waitFor();
    const kept = saved.filter(row => JSON.stringify(row).includes(`Draft at ${width}`)); assert.equal(kept.length, 1, JSON.stringify(saved)); assert.equal(kept[0].verse_id, 4);
    assert(new URL(page.url()).pathname === "/research/panels"); await close();
    if (phone) { await verse(right, "2:3").click(); await panel.getByText("Kept on another chapter").waitFor(); await close(); assert(await verse(right, "2:3").evaluate(el => el === document.activeElement), "the verse has the focus back"); }
    assert.deepEqual(faults, []); await context.close(); console.log(width, "either passage opens its commentary, drafts wait, saving stays on the page PASS");
  }));
  // A chapter that cannot be read says so and can be tried again.
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: "block" }); await context.addCookies([{ name: "sb-127-auth-token", value: session(editor), url: base }]); const page = await context.newPage(); page.setDefaultTimeout(12_000);
    await page.goto(base + "/research/panels?left=genesis+1&right=genesis+2&linked=0"); const third = page.getByRole("region", { name: "Second passage" }).getByRole("button", { name: /2:3$/ }); await third.waitFor(); broken = true; await third.click(); const panel = page.getByRole("complementary", { name: "Commentary panel" }); await panel.getByText(/could not be opened/).waitFor(); broken = false; await panel.getByRole("button", { name: /again/i }).click(); await panel.getByText("Kept on another chapter").waitFor(); await context.close(); console.log("failed chapter, retry PASS");
  }
} catch (error) { for (const context of shots && browser ? browser.contexts() : []) for (const page of context.pages()) await page.screenshot({ path: `${shots}/failed-${page.viewportSize().width}.png` }).catch(() => {}); throw error; } finally { await browser?.close(); next.kill(); fixture.closeAllConnections(); fixture.close(); }

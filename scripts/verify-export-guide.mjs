import {selectMenuValue,readMenuValue} from "./select-menu-test-helper.mjs";
import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const legacy=documentBySlug("privacy");
const current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
const fixturePublication=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];
// Test the real export and User Guide routes against disposable local data.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn, spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const editor = "00000000-0000-4000-8000-000000000811";
const viewer = "00000000-0000-4000-8000-000000000822";
const outsider = "00000000-0000-4000-8000-000000000833";
const project = { id: 9, slug: "reader-fixture", title: "Reader fixture", description: "Synthetic project", owner_id: editor, created_at: "2026-01-01", updated_at:"2026-01-01" };
const user = id => ({ id, email: "reader@example.test", aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01" });
const enc = data => Buffer.from(JSON.stringify(data)).toString("base64url");
function session(id) {
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const access = [enc({ alg: "HS256", typ: "JWT" }), enc({ exp: expires, sub: id }), "fixture"].join(".");
  return "base64-" + enc({ access_token: access, refresh_token: "fixture", expires_at: expires, user: user(id) });
}
let saves = 0, rejectSave = false;
let savedOptions;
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
    case "user": return role || id===outsider ? send(user(id)) : send({ message: "Sign in required" }, 401);
    case "profiles": return send(role || id===outsider ? [{ id, full_name: role??"Outside member", details_prompted_at: "2026-01-01" }] : []);
    case "legal_documents": return send(fixturePublication);
    case "legal_acceptances": return send(["terms", "privacy", "acceptable-use"].map(slug => ({ slug, version: slug === "privacy" ? "2026-12-20.1" : "2026-12-14.2" })));
    case "projects":
      if (req.method === "PATCH") {
        if (role !== "owner") return send({ message: "Denied" }, 403);
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        if (!rejectSave) savedOptions = JSON.parse(Buffer.concat(chunks)).export_settings;
        saves++;
        await sleep(500);
        return rejectSave ? send({ message: "Not saved" }, 400) : send([{ id: project.id }]);
      }
      return send(role ? [{...project, export_settings:savedOptions}] : []);
    case "project_progress": return role ? send({commentaries:0,unresolvedReplies:0,articleCount:2,originalWordCount:2,books:[{id:1,slug:"genesis",title:"Genesis",work:"tanakh",chapter:1,total:31,covered:0,translated:1,hasArticles:true}]}) : send({message:"Denied"},403);
    case "project_credit_candidates": return send({enabled:false});
    case "project_books": return send([{book_id: 1}]);
    case "project_members": await sleep(450); return send(role ? [{ project_id: project.id, user_id: id, role, projects: project }] : []);
    case "books": return send([{ id: 1, slug: "genesis", work_id: 1, osis_code: "Gen", title: "Genesis", sort_order: 1, works: { title: "Hebrew Bible", language_code: "he", sort_order: 1 }, chapters: [{number: 1}] }]);
    case "chapter_intro_articles": return send([
      {id:1,scope:"chapter", chapter_id:1, chapters:{number:1,book_id:1}, title:"Hide this fixture heading", body:"Chapter article body fixture", hide_title:true},
      {id:2,scope:"chapter", chapter_id:1, chapters:{number:1,book_id:1}, title:"Show this fixture heading", body:"Second chapter article body"},
    ]);
    case "chapters": return send([{ id: 1, number: 1 }]);
    case "verses": return send(Array.from({ length: 31 }, (_, i) => ({ id: i + 1, number: i + 1, osis_id: "Gen.1." + (i + 1), original_text: "בראשית", verse_translations: [{ translation_id: 1, body: "Verse " + (i + 1) }] })).filter(row => !path.searchParams.has("id") || path.searchParams.get("id") === "eq." + row.id));
    case "work_base_translations": return send([{ work_id: 1, translation_id: 1 }]);
    case "project_verse_translations": return send(role ? [{ verse_id: 1, body: "Edited verse", is_edited: true }, { verse_id: 2, body: "Reset verse", is_edited: false }] : []);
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
let browser;
try {
  let ready = false;
  for (let i = 0; i < 100 && !ready; i++) {
    try { ready = (await fetch(base, { signal: AbortSignal.timeout(15_000) })).ok; } catch { await sleep(200); }
  }
  assert.ok(ready);
  browser = await chromium.launch({ executablePath: await bundled.executablePath(), args: bundled.args });
  const stalePreview = process.argv.includes("--stale-preview");
  const guideOnly=process.argv.includes("--guide-only");
  for (const [width, id, theme] of guideOnly ? [[320,editor,"light"],[390,viewer,"dark"],[768,editor,"light"],[1280,editor,"dark"]] : stalePreview ? [[320,editor,"light"],[390,editor,"dark"],[768,viewer,"light"],[1280,editor,"dark"]] : [...(process.argv.includes("--navigation-only")?[[320,editor,"light"],[390,viewer,"dark"]]:[]),[390, editor, "dark"], [1280, editor, "light"], [1280, viewer, "dark"]]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: width < 768, isMobile: width < 768, colorScheme: theme });
    await context.addCookies([{ name: "sb-127-auth-token", value: session(id), url: base }]);
    if(process.argv.includes("--sepia"))await context.addInitScript(()=>{if(!localStorage.getItem("drashx-reader-prefs"))localStorage.setItem("drashx-reader-prefs",JSON.stringify({theme:"sepia"}));});
    const page = await context.newPage();
    page.setDefaultTimeout(12_000);
    const errors = [];
    await context.route("**/*",r=>new URL(r.request().url()).origin===base||r.request().url().startsWith("blob:")?r.continue():r.abort());
    page.on("pageerror", error => errors.push(error.message));
    if(stalePreview) {
      await page.goto(base + "/projects/" + project.slug + "/export");
      await page.getByRole("heading", {name:"Export", exact:true}).waitFor();
      assert.equal(await page.getByText("Published Editions",{exact:true}).count(),0);
      const build=page.getByRole("button",{name:"Build preview",exact:true});
      const link=page.getByRole("link",{name:/Download (standard|KDP hardcover) PDF/});
      const ready=page.getByRole("status").filter({hasText:/PDF preview ready/});
      const jump=page.getByRole("button",{name:"Go to PDF preview",exact:true});
      await build.click(); await link.waitFor(); await ready.waitFor();
      const oldUrl=await link.getAttribute("href"); assert(oldUrl?.startsWith("blob:"));
      assert.equal(await page.evaluate(async url=>(await (await fetch(url)).blob()).size>0,oldUrl),true);
      let failPreview=true, failSave=false;
      let unblock;
      const gate=new Promise(resolve=>{unblock=resolve;});
      await page.route("**/export/pdf",async route=>{
        const body=route.request().postDataJSON();
        if(body.intent==="preview"&&failPreview){await gate;await route.fulfill({status:409,contentType:"application/json",body:JSON.stringify({error:"Preview changed. Build again."})});return;}
        if(body.intent==="save"&&failSave){await route.fulfill({status:409,contentType:"application/json",body:JSON.stringify({error:"Defaults could not be saved."})});return;}
        await route.continue();
      });
      await build.click();
      await page.getByRole("status").filter({hasText:"Building a print preview."}).waitFor();
      assert.equal(await link.count(),0); assert.equal(await jump.count(),0);
      assert.equal(await page.evaluate(async url=>{try{await fetch(url);return false;}catch{return true;}},oldUrl),true,"Rebuild must revoke old PDF URL immediately");
      unblock(); await page.getByRole("alert").getByText("Preview changed. Build again.").waitFor();
      assert.equal(await link.count(),0); assert.equal(await jump.count(),0); assert.equal(await ready.count(),0);
      failPreview=false; await build.click(); await link.waitFor(); await ready.waitFor();
      const freshUrl=await link.getAttribute("href"); assert(freshUrl&&freshUrl!==oldUrl);
      if(id===editor){
        failSave=true;
        await page.getByRole("button",{name:"Save defaults",exact:true}).click();
        await page.getByRole("alert").getByText("Defaults could not be saved.").waitFor();
        await jump.waitFor(); await ready.waitFor();
        assert.equal(await link.getAttribute("href"),freshUrl,"Save failure must retain current valid PDF");
      } else assert.equal(await page.getByRole("button",{name:"Save defaults",exact:true}).count(),0);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      assert.deepEqual(errors,[]);
      console.log(width,theme,id===viewer?"viewer":"editor","same-settings rebuild revokes previous proof, failed preview hides download, retry restores it, save failure retains it PASS");
      await context.close(); continue;
    }
    if(process.argv.includes("--audience-only")){
      await page.goto(base+"/projects/"+project.slug+"/export");
      const audience=page.locator('[data-writing-scope="export"]');
      await audience.waitFor();assert.match(await audience.innerText(),/discussion notes and replies are excluded from PDF, Word and EPUB/i);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await page.goto(base+"/help/user-guide");
      await page.getByText(/Discussion is visible to project members and never included in book exports or public shares/).waitFor();
      console.log(width,theme,"author-visible export boundary and User Guide PASS");
      await context.close();continue;
    }
    if(process.argv.includes("--navigation-only")) await page.goto(base+"/help/user-guide");
    else {
      await page.goto(base + "/settings");
      const help = page.getByRole("tab", { name: "Help", exact: true });
      await help.press("Enter");
      await page.getByRole("link", { name: "User Guide", exact: true }).click();
    }
    await page.getByRole("heading", { name: "User Guide", exact: true }).waitFor();
    assert.equal(await page.getByRole("heading", { name: "Export a PDF" }).count(), 1);
    await page.getByText(/Read without an account on the homepage/).waitFor();
    await page.getByText(/Study edition under Language placement/).waitFor();
    await page.getByText(/Editable Word export stays free/).waitFor();
    await page.getByText(/When signed in, choose Resources, then Private notebooks when available/).waitFor();
    await page.getByText(/search by H\/G number, English definition, transliteration or Hebrew\/Greek spelling/).waitFor();

    assert.match(await page.getByText(/Open a project’s Details and choose Export/).textContent(),/choose Export/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if(guideOnly){
      await page.getByText(/Discussion is visible to project members and never included in book exports or public shares/).waitFor();
      const support=page.getByRole("link",{name:"support@drashx.com",exact:true});await support.waitFor();assert.equal(await support.getAttribute("href"),"mailto:support@drashx.com");
      const back=page.getByRole("link",{name:"Back to DrashX",exact:true});await back.waitFor();assert.equal(await back.getAttribute("href"),"/");
      await back.focus();assert(await back.evaluate(e=>document.activeElement===e));
      await page.keyboard.press("Enter");await page.waitForURL(base+"/");assert.deepEqual(errors,[]);
      console.log(width,theme,"Settings Help → User Guide, up-to-date writing/privacy/export/Strong’s instructions, support and Back PASS");
      await context.close();continue;
    }
    if(process.argv.includes("--navigation-only")){
      const detailsUrl=base+"/projects/"+project.slug;
      await page.goto(detailsUrl);
      await page.getByRole("heading",{name:project.title,exact:true}).waitFor();
      const contextual=page.locator("main:visible").getByRole("link",{name:/^(Preview & export|Export)$/});
      await contextual.waitFor();
      assert.equal(await contextual.getAttribute("href"),"/projects/"+project.slug+"/export");
      const hit=await contextual.boundingBox();assert(hit&&hit.height>=44&&hit.width>=44);
      const nav=page.getByRole("navigation",{name:"Workspace navigation"}).filter({visible:true});
      if(width<1280){await nav.getByRole("button",{name:"Profile",exact:true}).click();const more=page.getByRole("navigation",{name:"Profile navigation"});await more.waitFor();assert.equal(await more.getByText("Export",{exact:true}).count(),0);await page.keyboard.press("Escape");await more.waitFor({state:"hidden"});}
      else assert.equal(await nav.getByText("Export",{exact:true}).count(),0);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if(width<1280)await contextual.tap();else {await contextual.focus();assert(await contextual.evaluate(el=>el===document.activeElement));await page.keyboard.press("Enter");}
      await page.waitForURL(detailsUrl+"/export");
      await page.getByRole("heading",{name:"Export",exact:true}).waitFor();
      await page.getByRole("link",{name:"Back to project",exact:true}).click();
      await page.waitForURL(detailsUrl);await contextual.waitFor();
      const tabs=page.getByRole("navigation",{name:"Project details sections"});
      for(const tab of ["People","Settings"]){
        await tabs.getByRole("link",{name:tab,exact:true}).click();
        await page.waitForURL(url=>url.searchParams.get("tab")===(tab==="People"?"people":"settings"));
        await page.waitForFunction(()=>!document.querySelector('main a[href$="/export"]'));
      }
      await page.goto(detailsUrl+"/export");await page.getByRole("heading",{name:"Export",exact:true}).waitFor();
      assert.deepEqual(errors,[]);
      console.log(width,theme,id===viewer?"viewer":"owner","contextual Export, keyboard/touch, Back, tabs, direct URL PASS");
      await context.close();continue;
    }
    await page.goto(base + "/projects/" + project.slug + "/export");
    await page.getByRole("heading", { name: "Export", exact: true }).waitFor();
    const audience=page.locator('[data-writing-scope="export"]');await audience.waitFor();assert.match(await audience.innerText(),/discussion notes and replies are excluded from PDF, Word and EPUB/i);
    if(process.argv.includes("--sepia"))assert.equal(await page.evaluate(()=>getComputedStyle(document.body).backgroundColor),"rgb(244, 239, 230)");
    await page.getByRole("button",{name:"Book Layout",exact:true}).click();
    await page.getByRole("combobox",{name:"Trim size",exact:true}).waitFor();
    await page.getByRole("button",{name:"Text settings",exact:true}).click();
    const placement = page.getByRole("combobox", { name:"Article placement" });
    assert.equal(await readMenuValue(placement), id === editor ? "inline" : "separate");
    const build = page.getByRole("button", {name:"Build preview", exact:true});
    const getPages = async () => {
      await build.focus();
      await build.press("Enter");
      const link = page.getByRole("link", {name:"Download standard PDF"});
      await link.waitFor();
      await page.getByRole("status").filter({hasText:/PDF preview ready\. [0-9]+ pages?\./}).waitFor();
      assert(await build.evaluate(el=>document.activeElement===el),"Generating a PDF must not move keyboard focus");
      const jump=page.getByRole("button",{name:"Go to PDF preview",exact:true});
      if(width<768)await jump.tap();else{await jump.focus();await jump.press("Enter");}
      const result=page.getByRole("heading",{name:"PDF preview",exact:true});
      if(process.argv.includes("--sepia"))assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),"sepia");
      assert(await result.evaluate(el=>{const box=el.getBoundingClientRect();return el===document.activeElement&&box.top>=0&&box.bottom<=innerHeight;}),"Explicit jump must focus the visible result");
      const downloadPromise = page.waitForEvent("download");
      if(width<768)await link.tap();else await link.click();
      const download = await downloadPromise;
      assert.match(download.suggestedFilename(),/-print\.pdf$/);
      const pdf = await readFile(await download.path());
      if(process.env.DRASHX_PDF_PROOFS)await (await import("node:fs/promises")).writeFile(process.env.DRASHX_PDF_PROOFS+"/export-"+width+"-"+id.slice(-3)+"-"+await readMenuValue(placement)+".pdf",pdf);
      assert.equal(pdf.subarray(0,4).toString(),"%PDF");
      const text = spawnSync("pdftotext",["-layout","-","-"],{input:pdf,encoding:"utf8"});
      assert.equal(text.status,0);
      assert.doesNotMatch(text.stdout,/Hide this fixture heading/);
      return text.stdout.split("\f");
    };
    const verifyPages = async separate => {
      const pages = await getPages();
      const articlePage = pages.findIndex(p=>p.includes("Chapter article body fixture"));
      const versePage = pages.findIndex(p=>p.includes("Edited verse"));
      assert(articlePage >= 0 && versePage >= 0);
      assert.match(pages[articlePage],/Chapter 1[\s\S]*Chapter article body fixture[\s\S]*Show this fixture heading/);
      assert(separate ? articlePage < versePage : articlePage === versePage);
    };
    if (id === editor) {
      await verifyPages(false);
      await selectMenuValue(placement,"separate");
    }
    await verifyPages(true);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (id === editor && width>=768) {
      const save = page.getByRole("button", { name: "Save defaults", exact: true });
      await save.evaluate(button => { button.click(); button.click(); });
      const busy = page.locator("button[aria-busy=true]", { hasText: "Save defaults" });
      await busy.waitFor();
      assert.ok(await busy.isDisabled());
      await page.locator("[data-action-toast]").getByText("Project defaults saved.").waitFor();
      assert.equal(saves, 1);
      assert.equal(savedOptions.articlePlacement,"separate");
      rejectSave = true;
      await save.click();
      await page.getByRole("alert").getByText("Defaults could not be saved.").waitFor();
      assert.equal(saves, 2);
      await page.locator("[data-action-toast]").waitFor({ state: "hidden" });
      assert.ok(await page.locator("main").getByText("Defaults could not be saved.").isVisible());
    } else if(id===viewer) {
      assert.equal(await page.getByRole("button", { name: "Save defaults" }).count(), 0);
      assert.equal(saves, 2);
    }
    assert.deepEqual(errors, []);
    console.log(width + "px: " + (process.argv.includes("--sepia")?"Sepia":theme) + " User Guide, PDF preview and download, and " + (id === editor ? "save feedback" : "read-only controls") + " verified");
    await context.close();
  }
  if(process.argv.includes("--navigation-only")){
    const denied=await browser.newContext();
    const page=await denied.newPage();
    await denied.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
    await page.goto(base+"/projects/"+project.slug+"/export");
    await page.waitForURL(url=>url.pathname==="/login");
    assert.equal(await page.getByRole("heading",{name:"Export",exact:true}).count(),0);
    await denied.addCookies([{name:"sb-127-auth-token",value:session(outsider),url:base}]);
    await page.goto(base+"/projects/"+project.slug+"/export");
    await page.getByRole("heading",{name:"Page not found",exact:true}).waitFor();
    assert.equal(await page.getByRole("heading",{name:"Export",exact:true}).count(),0);
    await denied.close();
    console.log("Guest direct URL requires login; authenticated nonmember receives not-found page PASS");
  }
} finally { await browser?.close(); next.kill(); fixture.closeAllConnections(); fixture.close(); }

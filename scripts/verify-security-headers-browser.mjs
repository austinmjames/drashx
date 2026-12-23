// Verify actual built-app browser headers and the existing PDF preview/download path.
import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const legacy=documentBySlug("privacy");
const current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
const fixturePublication=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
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
    case "legal_acceptances": return send(["terms", "privacy", "acceptable-use"].map(slug => ({ slug, version: slug === "privacy" ? notice.version : "2026-12-14.2" })));
    case "projects": return send(role ? [project] : []);
    case "token": {
      const parts=[];for await(const chunk of req)parts.push(chunk);
      const credentials=JSON.parse(Buffer.concat(parts));
      if(credentials.email!=="reader@example.test"||credentials.password!=="synthetic-fixture-only") return send({error_code:"invalid_credentials",msg:"Invalid credentials"},400);
      const fake=JSON.parse(Buffer.from(session(editor).slice("base64-".length),"base64url").toString());
      return send({...fake,expires_in:3600,token_type:"bearer"});
    }
    case "project_books": return send([{book_id: 1}]);
    case "project_credit_candidates": return send({enabled:false});
    case "project_members": await sleep(450); return send(role ? [{ project_id: project.id, user_id: id, role, projects: project }] : []);
    case "books": return send([{ id: 1, slug: "genesis", work_id: 1, osis_code: "Gen", title: "Genesis", sort_order: 1, works: { title: "Hebrew Bible", language_code: "he", sort_order: 1 }, chapters: [{number: 1}] }]);
    case "chapter_intro_articles": return send([
      {id:11,project_id:9,position:0,scope:"chapter", chapter_id:1, title:"Hide this fixture heading", body:"Chapter article body fixture", hide_title:true},
      {id:12,project_id:9,position:1,scope:"chapter", chapter_id:1, title:"Show this fixture heading", body:"Second chapter article body"},
    ]);
    case "chapters": return send([{ id: 1, number: 1 }]);
    case "verses": return send(Array.from({ length: 31 }, (_, i) => ({ id: i + 1, number: i + 1, suffix:"", osis_id: "Gen.1." + (i + 1), original_text: "בראשית", verse_translations: [{ translation_id: 1, body: "Verse " + (i + 1) }] })).filter(row => !path.searchParams.has("id") || path.searchParams.get("id") === "eq." + row.id));
    case "work_base_translations": return send([{ work_id: 1, translation_id: 1 }]);
    case "project_verse_translations": return send(role ? [{ verse_id: 1, body: "Edited verse", is_edited: true }, { verse_id: 2, body: "Reset verse", is_edited: false }] : []);
    default: return send([]);
  }
});
fixture.listen(Number(process.env.DRASHX_TEST_API_PORT) || 4567, "127.0.0.1");
await once(fixture, "listening");
const port = process.env.DRASHX_TEST_PORT ?? "4356", base = "http://127.0.0.1:" + port;
const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port], {
  env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", DRASHX_PUBLIC_METRICS_ENABLED:"0", NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:" + fixture.address().port, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fixture" },
  stdio: ["ignore", "inherit", "inherit"],
});

let browser;
const editionsFixture=process.argv.includes("--editions-label");
const verifyHeaders = headers => {
  assert.equal(headers["x-frame-options"], "DENY");
  assert.equal(headers["x-content-type-options"], "nosniff");
  assert.equal(headers["referrer-policy"],"strict-origin-when-cross-origin");
  assert.equal(headers["permissions-policy"],"camera=(), microphone=(), geolocation=(), payment=(), usb=()");
  assert.equal(headers["content-security-policy"],undefined,"CSP must remain report-only");
  assert.match(headers["content-security-policy-report-only"],/frame-src 'self' blob:/);
  assert(headers["content-security-policy-report-only"].includes("connect-src 'self' http://127.0.0.1:"+fixture.address().port+" ws://127.0.0.1:"+fixture.address().port));
  assert.equal(headers["x-powered-by"],undefined);
};
try {
  let ready = false;
  for (let i=0;i<100&&!ready;i++) {try {ready=(await fetch(base,{signal:AbortSignal.timeout(3000)})).ok;}catch{await sleep(200);}}
  assert(ready,"Built local server must be available");
  for(const path of ["/","/login","/settings","/read/genesis/1","/api/read/genesis/1","/projects","/profile/view","/not-a-real-route"]){
    const res=await fetch(base+path,{redirect:"manual"});verifyHeaders(Object.fromEntries(res.headers));
    if(path==="/settings"||path==="/login"||path.startsWith("/api/")||path==="/projects") assert.equal(res.headers.get("x-robots-tag"),"noindex, nofollow");
    console.log("HTTP",path,res.status,"header matrix PASS");
  }
  browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
  for(const width of editionsFixture?[320,390,430,768,1280]:[390,1280]){
    const context=await browser.newContext({viewport:{width,height:900},hasTouch:width<768,isMobile:width<768,colorScheme:width===320||width===768?"dark":"light",serviceWorkers:"block"});
    await context.route("**/*",r=>{const u=new URL(r.request().url());return u.origin===base||u.origin==="http://127.0.0.1:"+fixture.address().port?r.continue():r.abort()});
    const page=await context.newPage();page.setDefaultTimeout(25000);
    const errors=[];page.on("pageerror",e=>errors.push(e.message));
    const cspViolations=[];await page.addInitScript(()=>{window.__dxCsp=[];document.addEventListener("securitypolicyviolation",e=>window.__dxCsp.push({directive:e.violatedDirective,disposition:e.disposition}));});
    const collect=async()=>cspViolations.push(...await page.evaluate(()=>window.__dxCsp||[]));
    await page.goto(base+"/read/genesis/1");await page.locator("main").first().waitFor();await collect();
    await page.goto(base+"/login?next=/settings");await page.locator('input[name=email]').fill("reader@example.test");await page.locator('input[name=password]').fill("synthetic-fixture-only");await collect();await page.getByRole("button",{name:"Log in",exact:true}).click();await page.waitForURL(u=>u.pathname==="/settings");
    await page.goto(base+"/settings");await page.getByRole("tab",{name:"Help",exact:true}).click();await page.getByRole("link",{name:"User Guide",exact:true}).waitFor();await collect();
    const response=await page.goto(base+"/projects/"+project.slug+"/export");verifyHeaders(await response.allHeaders());
    await page.getByRole("heading",{name:"Export",exact:true}).waitFor();
    if(editionsFixture){
      const lock=page.getByRole("button",{name:"Published Editions unavailable",exact:true});await lock.waitFor();
      assert(await lock.isDisabled());assert.equal(await lock.innerText(),"Published Editions");
      assert.equal(await lock.getAttribute("title"),"Published Editions unavailable");assert.equal(await lock.locator("svg").count(),2);
      const b=await lock.boundingBox();assert(b&&b.height>=44&&b.x>=0&&b.x+b.width<=width+1);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      const start=page.url();let requests=0;const track=r=>{if(r.isNavigationRequest()||r.method()!=="GET")requests++;};
      page.on("request",track);await lock.evaluate(el=>el.click());await page.waitForTimeout(200);page.off("request",track);
      assert.equal(page.url(),start);assert.equal(requests,0);
      await page.getByRole("link",{name:"Back to project",exact:true}).waitFor();
      console.log(width,"Published Editions explicit locked label, accessible name, no action/overflow, Back retained PASS");
    }else if(width>=768){
      const build=page.getByRole("button",{name:"Build preview",exact:true});await build.waitFor();assert.equal(await build.isEnabled(),true);
      const pdfResponse=page.waitForResponse(res=>res.url().endsWith("/export/pdf")&&res.request().method()==="POST",{timeout:60000});
      await build.click(); const pdf=await pdfResponse;assert.equal(pdf.status(),200);const headers=await pdf.allHeaders();
      verifyHeaders(headers);assert.match(headers["content-type"],/^application\/pdf/);assert.match(headers["cache-control"],/private.*no-store/);
      const bytes=await pdf.body();assert.equal(bytes.subarray(0,4).toString(),"%PDF");
      const frame=page.locator("iframe[title$='preview']");await frame.waitFor();assert.match(await frame.getAttribute("src"),/^blob:/);
      const down=page.getByRole("link",{name:/Download (standard PDF|KDP hardcover PDF)/});await down.waitFor();const promise=page.waitForEvent("download");await down.click();const d=await promise;
      const data=await readFile(await d.path());assert.equal(data.subarray(0,4).toString(),"%PDF");
      console.log("Actual rendered PDF and blob iframe/download PASS");
    }
    await collect();
    assert(!cspViolations.some(x=>x.disposition==="enforce"),"No enforced CSP violations");
    assert.deepEqual(errors,[]);
    console.log(width+"px login/reader/settings/project/export PASS; report-only directives observed:",[...new Set(cspViolations.map(x=>x.directive))].join(", ")||"none");
    await context.close();
  }
} finally {
  if(browser) await browser.close();
  next.kill("SIGTERM");fixture.close();
}

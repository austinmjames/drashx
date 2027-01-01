import assert from "node:assert/strict";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";

const base = process.env.DRASHX_TEST_BASE ?? "http://127.0.0.1:4524";
let fixture,app,faithSession;
if(!process.env.DRASHX_TEST_BASE){
 const id="00000000-0000-4000-8000-000000000356", enc=o=>Buffer.from(JSON.stringify(o)).toString("base64url"), expires=Math.floor(Date.now()/1000)+3600;
 const user={id,email:"naming@example.test",aud:"authenticated",role:"authenticated",created_at:"2026-01-01",app_metadata:{},user_metadata:{}};
 faithSession="base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:id,exp:expires}),"fixture"].join("."),refresh_token:"fixture",expires_at:expires,user});
 const legacy=documentBySlug("privacy"), current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
 fixture=createServer((req,res)=>{
  const path=new URL(req.url,"http://localhost").pathname.split("/").at(-1);
  function send(value,status=200){if(req.headers.accept?.includes("object")&&Array.isArray(value))value=value[0]??null;res.writeHead(status,{"Content-Type":"application/json"}).end(JSON.stringify(value));}
  switch(path){
   case "user":return send(user);
   case "profiles":return send([{id,full_name:"Naming fixture",details_prompted_at:"2026-01-01"}]);
   case "public_profile_drafts":return send([{religion:"Judaism"}]);
   case "legal_documents":return send([{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}]);
   case "legal_acceptances":return send(["terms","privacy","acceptable-use"].map(slug=>({slug,version:slug==="privacy"?notice.version:"2026-12-14.2"})));
   default:return send([]);
  }
 });
 fixture.listen(4567,"127.0.0.1");await once(fixture,"listening");
 app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p","4524"],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:4567",NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},stdio:["ignore","inherit","inherit"]});
 let ready=false;for(let i=0;i<100&&!ready;i++){try{ready=(await fetch(base,{signal:AbortSignal.timeout(3000)})).ok;}catch{await sleep(150);}}assert(ready);
}
const pages = [
  { path: "/browse", title: "Books", kind: "browse" },
  { path: "/browse/tanakh/torah/genesis", title: "Genesis", kind: "book" },
  { path: "/read/sections", title: "Section reader", kind: "sections" },
  { path: "/browse/judaism/tanakh/torah/genesis", title: "Bereishit", kind: "tradition" },
  { path: "/browse/christianity/new-testament/gospels/matthew", title: "Matthew", kind: "tradition" },
  { path: "/read/genesis/1", title: "Genesis 1", chapter: 1, next: { title: "Genesis 2", href: "/read/genesis/2" } },
  {
    path: "/read/genesis/25",
    title: "Genesis 25",
    chapter: 25,
    prev: { title: "Genesis 24", href: "/read/genesis/24" },
    next: { title: "Genesis 26", href: "/read/genesis/26" },
  },
  {
    path: "/read/genesis/50",
    title: "Genesis 50",
    chapter: 50,
    prev: { title: "Genesis 49", href: "/read/genesis/49" },
    next: { title: "Exodus 1", href: "/read/exodus/1" },
  },
];
const viewports = [
  { width: 320, colorScheme: "dark" },
  { width: 320, colorScheme: "light" },
  { width: 390, colorScheme: "dark" },
  { width: 390, colorScheme: "light" },
  { width: 1280, colorScheme: "dark" },
  { width: 1280, colorScheme: "light" },
];
const executablePath = process.env.CHROMIUM_PATH ?? (await bundled.executablePath());
const browser = await chromium.launch({
  executablePath,
  args: process.env.CHROMIUM_PATH ? [] : bundled.args,
});

try {
  for (const viewport of viewports) {
    const page = await browser.newPage({
      viewport: { width: viewport.width, height: 900 },
      colorScheme: viewport.colorScheme,
      isMobile: viewport.width < 768,
      hasTouch: viewport.width < 768,
    });
    await page.context().route("**/*",r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
    page.setDefaultTimeout(20000);
    const pageErrors = [];
    page.on("pageerror", error => pageErrors.push(error.message));

    for (const item of pages) {
      await page.goto(`${base}${item.path}`);
      const heading = page.getByRole("heading", { name: item.title, exact: true, level: 1 });
      await heading.waitFor();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${item.path} overflows at ${viewport.width}px`);

      if (item.kind === "browse") {
        const sections = page.getByRole("link", { name: "Works by section", exact: true });
        const box = await sections.boundingBox();
        assert.ok(box && box.height >= 44 && box.width >= 44, "Works by section link must remain an accessible touch target");
        assert.equal(await sections.count(),1);assert.equal((await sections.innerText()).trim(),viewport.width<640?"Sections":"Works by section");
        assert.equal(await sections.locator("svg").count(), 1);
        await sections.focus();
        assert.ok(await sections.evaluate(element => element.matches(":focus-visible")));
        await page.keyboard.press("Enter");
        await page.waitForURL("**/read/sections");
      }

      if (item.kind === "book") {
        const breadcrumbs = page.getByRole("navigation", { name: "Breadcrumb", exact: true });
        assert.equal(await breadcrumbs.locator('[aria-current="page"]').count(), 1);
      }

      if (item.kind === "sections") {
        const back = page.getByRole("link", { name: "Back to Books", exact: true });
        assert.equal(await back.getAttribute("href"), "/browse");
        const box = await back.boundingBox();
        assert.ok(box && box.width >= 44 && box.height >= 44);
      }

      if (item.chapter) {
        const nav = page.getByRole("navigation", { name: `Chapters around Genesis ${item.chapter}`, exact: true });
        assert.equal(await nav.count(), 1);
        assert.equal(
          await nav.locator("a").count(),
          Number(Boolean(item.prev)) + Number(Boolean(item.next)),
          `Unexpected chapter link count on ${item.path} at ${viewport.width}px`,
        );
        const sticky=page.locator("[data-reader-sticky-header]");await sticky.waitFor();
        const picker=sticky.getByRole("button",{name:/Choose book and chapter:/});assert.equal(await picker.count(),1);const pickerBox=await picker.boundingBox();assert(pickerBox&&pickerBox.width>=44&&pickerBox.height>=44);
        assert.equal(await page.getByRole("button",{name:"Browse books",exact:true}).count(),0);
        assert.ok(await page.locator('p[lang="he"][dir="rtl"]').count() > 0, "Hebrew original text must remain RTL");

        for (const [direction, destination] of [["prev", item.prev], ["next", item.next]]) {
          if (!destination) continue;
          const label = `${direction === "prev" ? "Previous" : "Next"} chapter: ${destination.title}`;
          const link = nav.getByRole("link", { name: label, exact: true });
          assert.equal(await link.getAttribute("title"), label);
          assert.equal(await link.getAttribute("rel"), direction);
          assert.equal(await link.getAttribute("href"), destination.href);
          const box = await link.boundingBox();
          assert.ok(box && box.width >= 44 && box.height >= 44, `${label} must be a 44px touch target`);
          await link.focus();
          assert.ok(await link.evaluate(element => element.matches(":focus-visible")), `${label} must show keyboard focus`);
          assert.ok(await link.evaluate(element => [getComputedStyle(element),getComputedStyle(element,"::before")].some(style=>style.outlineStyle!=="none"&&parseFloat(style.outlineWidth)>=2)), `${label} must have a visible focus outline`);
        }
      }
    }

    if(faithSession&&viewport.width===1280){
      await page.context().addCookies([{name:"sb-127-auth-token",value:faithSession,url:base}]);
      await page.goto(base+"/read/genesis/50");
      await page.getByRole("heading",{name:"Bereishit 50",exact:true,level:1}).waitFor();
      const nav=page.getByRole("navigation",{name:"Chapters around Bereishit 50",exact:true});
      const next=nav.getByRole("link",{name:"Next chapter: Shemot 1",exact:true});
      await next.waitFor();assert.equal(await next.getAttribute("href"),"/read/exodus/1");
    }
    assert.deepEqual(pageErrors, []);
    await page.close();
    console.log(`${viewport.width}px ${viewport.colorScheme}: public headings and chapter controls verified.`);
  }
} finally {
  await browser.close();app?.kill();fixture?.close();
}

import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const legacy=documentBySlug("privacy");
const current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
const fixturePublication=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];
import {selectMenuValue,readMenuValue} from "./select-menu-test-helper.mjs";
// Runs on the actual project page and serves only disposable fixture records.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const id = "00000000-0000-4000-8000-000000000811";
const user = {id, email:"coverage@example.test", aud:"authenticated", role:"authenticated", app_metadata:{}, user_metadata:{}, created_at:"2026-01-01"};
const enc = value => Buffer.from(JSON.stringify(value)).toString("base64url");
const exp = Math.floor(Date.now()/1000)+3600;
const session = "base64-"+enc({access_token:[enc({alg:"HS256"}),enc({exp,sub:id}),"fixture"].join("."),refresh_token:"fixture",expires_at:exp,user});
const active = {id:9,slug:"coverage-fixture",title:"Coverage fixture",owner_id:id,created_at:"2026-01-01",description:""};
const empty = {...active,id:10,slug:"coverage-empty",title:"Empty fixture"};
const coverage = [
  {id:1,slug:"genesis",title:"Genesis",work:"tanakh",chapter:1,total:100,covered:1,translated:0,worked:1,hasArticles:false},
  {id:2,slug:"exodus",title:"Exodus",work:"tanakh",chapter:1,total:100,covered:0,translated:0,hasArticles:true},
  {id:3,slug:"leviticus",title:"Leviticus",work:"tanakh",chapter:1,total:100,covered:0,translated:0,hasArticles:false},
  {id:5,slug:"joshua",title:"Joshua",work:"tanakh",chapter:null,total:0,covered:0,translated:0,hasArticles:true},
  {id:4,slug:"matthew",title:"Matthew",work:"nt",chapter:1,total:20,covered:0,translated:1,worked:1,hasArticles:false},
];
const api = createServer(async (req,res) => {
  const path = new URL(req.url,"http://localhost");
  function send(body) {
    if (req.headers.accept?.includes("object") && Array.isArray(body)) body = body[0] ?? null;
    res.writeHead(200,{"Content-Type":"application/json"}).end(JSON.stringify(body));
  }
  switch(path.pathname.split("/").at(-1)) {
    case "user": return send(user);
    case "profiles": return send([{id,full_name:"Fixture",details_prompted_at:"2026-01-01"}]);
    case "legal_documents": return send(fixturePublication);
    case "legal_acceptances": return send(["terms","privacy","acceptable-use"].map(slug=>({slug,version:slug==="privacy"?notice.version:"2026-12-14.2"})));
    case "projects": return send([path.searchParams.get("slug")==="eq.coverage-empty"?empty:active]);
    case "project_members": return send([{user_id:id,role:"owner"}]);
    case "project_progress": {
      const chunks=[];
      for await (const chunk of req) chunks.push(chunk);
      const isEmpty = JSON.parse(Buffer.concat(chunks)).p_project_id === empty.id;
      return send({ commentaries:isEmpty?0:1, unresolvedReplies:0, books: isEmpty ? [{...coverage[2]}] : coverage });
    }
    default: return send([]);
  }
});
api.listen(Number(process.env.DRASHX_FIXTURE_API_PORT)||0,"127.0.0.1");
await once(api,"listening");
const port=process.env.DRASHX_TEST_PORT??"4517",base="http://127.0.0.1:"+port;
const next=spawn(process.execPath,["node_modules/next/dist/bin/next",process.env.DRASHX_TEST_START??"dev","-H","127.0.0.1","-p",port],{
  env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+api.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},
  stdio:["ignore","inherit","inherit"],
});
let browser;
try {
  let ready=false;
  for(let i=0;i<100&&!ready;i++){
    try { ready=(await fetch(base,{signal:AbortSignal.timeout(15_000)})).ok; } catch {await sleep(200);}
  }
  assert(ready);
  browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
  for (const width of [390,1280]) {
    const context=await browser.newContext({viewport:{width,height:850},colorScheme:width===390?"dark":"light",hasTouch:width===390});
    await context.addCookies([{name:"sb-127-auth-token",value:session,url:base}]);
    const page=await context.newPage();
    const errors=[];
    page.on("pageerror",error=>errors.push(error.message));
    await page.goto(base+"/projects/"+active.slug);
    await page.getByText("Book coverage",{exact:true}).click();
    const panel=page.locator("details",{has:page.locator("summary",{hasText:"Book coverage"})});
    for (const title of ["Genesis","Exodus","Matthew","Joshua"]) await panel.getByText(title,{exact:true}).waitFor();
    assert.equal(await panel.getByText("Leviticus",{exact:true}).count(),0);
    assert.equal(await panel.getByRole("link",{name:/Joshua/}).count(),0);
    assert.equal(await page.getByText("Translation complete",{exact:true}).count(),0);
    const sort=panel.getByRole("combobox",{name:"Sort by"});
    const slugs=()=>panel.locator("[data-book-slug]").evaluateAll(rows=>rows.map(row=>row.dataset.bookSlug));
    assert.equal(await readMenuValue(sort),"canon");
    assert.deepEqual(await slugs(),["genesis","exodus","joshua","matthew"]);
    await selectMenuValue(sort,"progress");
    await panel.getByText("5% overall verse progress",{exact:true}).waitFor();
    assert.deepEqual(await slugs(),["matthew","genesis","exodus","joshua"]);
    await selectMenuValue(sort,"canon");
    await panel.getByRole("heading",{name:"Hebrew Bible",exact:true}).waitFor();
    assert.deepEqual(await slugs(),["genesis","exodus","joshua","matthew"]);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.goto(base+"/projects/"+empty.slug);
    const summary = page.locator("summary",{hasText:"Book coverage"});
    await summary.waitFor();
    if (width===390) await summary.tap();
    else { await summary.focus(); await page.keyboard.press("Space"); }
    await page.getByText("Add a translation edit, an article tied to a book, or commentary to see that book here.").waitFor();
    assert.equal(await page.getByText("Leviticus",{exact:true}).count(),0);
    assert.deepEqual(errors,[]);
    console.log(width+"px: contribution filter, canon and progress order, empty state, and tile removal verified");
    await context.close();
  }
} finally { await browser?.close(); next.kill(); api.closeAllConnections(); api.close(); }

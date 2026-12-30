import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import chromiumBinary from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import { documentBySlug, documentBody } from "../lib/legal.ts";
import { reviewedAnalyticsPublication as notice, reviewedAnalyticsDisclosure as disclosure } from "../lib/analytics-policy-manifest.mjs";

// Fixture matches the currently published reviewed privacy policy; no real account or event.
const legacy = documentBySlug("privacy");
const privacy = { ...legacy, version:notice.version, publishedAt:notice.publishedAt, title:notice.title,
  sections:legacy.sections.map(item=>item.heading==="Cookies and analytics"?{...item,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:item) };
const privacyBody=documentBody(privacy);
assert.equal(createHash("sha256").update(privacyBody).digest("hex"),notice.sha256);

const users=[
  {id:"10000000-0000-4000-8000-000000000001",role:"owner"},
  {id:"10000000-0000-4000-8000-000000000002",role:"viewer"},
  {id:"10000000-0000-4000-8000-000000000003",role:null},
];
const createUser=user=>({ id:user.id, email:"fixture@example.test",aud:"authenticated",role:"authenticated",created_at:"2026-01-01",app_metadata:{},user_metadata:{} });
const encode = value=>Buffer.from(JSON.stringify(value)).toString("base64url");
function cookie(user) {
  const exp=Math.floor(Date.now()/1000)+3600;
  return "base64-"+encode({access_token:[encode({alg:"HS256"}),encode({sub:user.id,exp}),"fixture"].join("."), refresh_token:"fixture", expires_at:exp, user:createUser(user)});
}
const api=createServer(async(req,res)=>{
  const route = new URL(req.url,"http://localhost").pathname.split("/").at(-1);
  let id;
  try {id=JSON.parse(Buffer.from(req.headers.authorization.split(".")[1],"base64url")).sub;}catch{}
  const user=users.find(x=>x.id===id);
  let data=[];
  if (route==="profiles" && user) data=[{id,full_name:"Fixture",details_prompted_at:"2026-01-01"}];
  if (route==="legal_documents") data=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:privacyBody,requires_acceptance:true}];
  if (route==="legal_acceptances" && user) data=["terms","privacy","acceptable-use"].map(slug=>({slug,version:slug==="privacy"?notice.version:"2026-12-14.2"}));
  if (route==="project_members" && user?.role) data=[{project_id:15,user_id:id,role:user.role}];
  if (route==="projects" && user?.role) data=[{id:15,slug:"sample-journal",title:"Sample Journal",owner_id:users[0].id}];
  if (route==="user") data=user?createUser(user):{message:"Unauthorized"};
  if (req.headers.accept?.includes("object")&&Array.isArray(data)) data=data[0]??null;
  res.writeHead(route==="user"&&!user?401:200,{"Content-Type":"application/json"}).end(JSON.stringify(data));
});
const apiPort=Number(process.env.DRASHX_FIXTURE_API_PORT??4567);
api.listen(apiPort,"127.0.0.1");await once(api,"listening");
const port=process.env.DRASHX_TEST_PORT??"4557", base="http://127.0.0.1:"+port;
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",port],{
  env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+apiPort,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},
  stdio:["ignore","inherit","inherit"],
});
let browser;
try {
  let ready=false;
  for(let i=0;i<80&&!ready;i++) {try {ready=(await fetch(base)).ok;}catch{await sleep(150);}}
  assert(ready);
  browser=await chromium.launch({executablePath:await chromiumBinary.executablePath(),args:chromiumBinary.args});
  for(const [width,theme,user,readerHeading,resume] of [
    [320,"dark",null,null],
    [390,"light",users[0],"Exodus 2","sample-journal~exodus~2~3"],
    [768,"dark",users[1],"Genesis 1","not-a-member~exodus~2~3"],
    [1280,"light",users[2],"Genesis 1"],
  ]) {
    const context=await browser.newContext({viewport:{width,height:900},hasTouch:width<768,colorScheme:theme,reducedMotion:"reduce"});
    if(user) {
      const cookies=[{name:"sb-127-auth-token",value:cookie(user),url:base}];
      if (resume) cookies.push({name:"dx-project-"+createHash("sha256").update(user.id).digest("hex").slice(0,16),value:resume,url:base});
      await context.addCookies(cookies);
    }
    const page=await context.newPage();
    await page.addInitScript(theme=>{localStorage.setItem("drashx-reader-prefs",JSON.stringify({theme}));},theme);
    const failures=[], mediaRequests=[];
    page.on("pageerror",e=>failures.push(e.message));
    page.on("request",request=>{if(/(?:\/marketing\/|%2Fmarketing%2F)/i.test(request.url()))mediaRequests.push(request.url());});
    await page.goto(base);
    if(user) {
      await page.getByRole("main").getByRole("heading",{level:1,name:readerHeading,exact:true}).waitFor({timeout:10000});
      console.log(width+"px: signed-in reader landing preserved ("+user.role+").");
      await page.goto(base+"/features");
      const signedFeatureAction=page.getByRole("main").getByRole("link",{name:"Start a project",exact:true}).first();await signedFeatureAction.waitFor();
      assert.equal(await signedFeatureAction.getAttribute("href"),"/projects/new","signed-in visitor starts a project without going through registration");
      await context.clearCookies();
      await page.goto(base);
    }
    const main=page.getByRole("main");
    assert.equal(await main.getByText("Supabase is not configured.",{exact:false}).count(),0,"runtime fixture configuration must not inherit the static build warning");
    assert.equal(await main.getByRole("heading",{level:1}).textContent(),"Turn the notes in your margins into a book.");
    assert(await main.getByText("Study Scripture, write commentary, work with others, and prepare your own book for print. All in one place.",{exact:true}).isVisible());
    const ctas=main.getByRole("link",{name:"Get Started",exact:true});
    await ctas.first().waitFor();
    assert.equal(await ctas.count(),2);
    for (const cta of await ctas.all()) {
      assert.equal(await cta.getAttribute("href"),"/register?next=%2Fprojects%2Fnew");
      assert(await cta.evaluate(el=>el.getBoundingClientRect().height>=44));
    }
    assert.equal(await main.getByRole("figure",{name:"Interactive Job Study Edition sample"}).count(),1,"homepage retains the interactive book");
    const sample=main.getByRole("region",{name:"See what your notes can become."});await sample.waitFor();
    assert(await sample.evaluate(el=>el.previousElementSibling?.getAttribute("aria-labelledby")==="drashx-hero"&&el.nextElementSibling?.getAttribute("aria-labelledby")==="workflow-title"),"book sample is immediately after hero and before features");
    const sampleLink=main.getByRole("link",{name:"Explore sample book",exact:true});assert.equal(await sampleLink.getAttribute("href"),"#book-preview");await sampleLink.click();await page.waitForURL(url=>url.hash==="#book-preview");
    const featureRegion=main.getByRole("region",{name:"Make Scripture study into something you can share."});
    for(const title of ["Study","Write","Collaborate","Print"])assert(await featureRegion.getByRole("heading",{name:title,exact:true}).isVisible());
    assert.equal(await featureRegion.getByRole("link",{name:"View all features",exact:true}).getAttribute("href"),"/features");
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.equal(await main.getByRole("navigation",{name:"Explore DrashX features"}).count(),0);
    await page.keyboard.press("Tab");await ctas.first().focus();
    assert(await ctas.first().evaluate(link=>link.matches(":focus-visible")&&getComputedStyle(link,"::before").outlineStyle!=="none"),"shared pill keyboard focus outline remains visible");
    const json = await page.locator('script[type="application/ld+json"]').allTextContents();
    const structured = json.map(text=>JSON.parse(text));
    assert.equal(structured.filter(o=>o["@type"]==="Organization").length,1);
    const web = structured.find(o=>o["@type"]==="WebSite");
    assert(web && !web.potentialAction);
    const faq = structured.find(o=>o["@type"]==="FAQPage");
    const details = main.getByRole("region",{name:"Common questions"}).locator("details");
    assert.equal(faq.mainEntity.length,await details.count());
    const availability=faq.mainEntity.find(entry=>entry.name==="What religions are supported?").acceptedAnswer.text;
    assert(availability.includes("Book of Mormon"));
    assert(availability.includes("Quran") && availability.includes("English reference translations"));
    assert.match(availability,/Judaism.*Christianity.*Latter-day Saints.*Islam/);
    assert.match(faq.mainEntity.find(entry=>entry.name==="What does free give me?").acceptedAnswer.text,/without an account.*free account.*no billing today.*Pro is coming later/);
    assert(!/Doctrine and Covenants|Pearl of Great Price/.test(availability));
    for(const [index,entry] of faq.mainEntity.entries()){
      const disclosure = details.nth(index);
      assert.equal((await disclosure.locator("summary").innerText()).trim(),entry.name);
      assert.equal((await disclosure.locator("p").textContent()).trim(),entry.acceptedAnswer.text);
    }
    await details.first().locator("summary").focus();
    await page.keyboard.press("Enter");
    assert(await details.first().evaluate(el=>el.open));
    assert(await details.first().locator("p").isVisible());
    const login=main.getByRole("link",{name:"Log in",exact:true});
    assert.equal(await login.count(),1);assert.equal(await login.getAttribute("href"),"/login");assert((await login.boundingBox()).height>=44);
    const secondary=main.getByRole("link",{name:"Read without an account",exact:true});
    assert.equal(await secondary.getAttribute("href"),"/browse");
    assert.equal(await main.getByRole("link",{name:"User Guide"}).getAttribute("href"),"/help/user-guide");
    const footer=page.getByRole("contentinfo").getByRole("navigation",{name:"Footer"});
    for(const [label,href] of [["Email support","mailto:support@drashx.com"],["Pricing","/pricing"],["Privacy Policy","/legal/privacy"],["Terms of Service","/legal/terms"]]) {
      assert.equal(await footer.getByRole("link",{name:label,exact:true}).getAttribute("href"),href);
    }
    assert.equal(await main.getByRole("heading",{name:"See commentary in action"}).count(),0);
    assert.equal(await main.getByRole("heading",{name:"See what a book can look like"}).count(),0);
    const hero = main.getByRole("img", {name:"A reader studying a printed book and writing at a laptop in a sunlit home study"});
    await hero.evaluate(image=>image.decode());
    const heroSource = await hero.evaluate(image=>({src:image.currentSrc,priority:image.fetchPriority,srcset:image.srcset,complete:image.complete}));
    assert(heroSource.complete && heroSource.priority==="high" && heroSource.srcset.includes("480w"));
    assert.match(heroSource.src, /\/marketing\/dxt-genesis\/hero-(480|768|1080)\.webp/);
    assert(mediaRequests.some(url=>/\/marketing\/dxt-genesis\/hero-(480|768|1080)\.webp/.test(url)),"responsive hero image requested");
    assert(!mediaRequests.some(url=>/\/marketing\/dxt-genesis\/hero\.webp(?:\?|$)/.test(url)),"full-size fallback is not downloaded at tested viewport and DPR");
    assert(!mediaRequests.some(url=>url.includes("/_next/image")),"pre-sized static images require no image optimizer");
    assert(mediaRequests.every(url=>!url.includes("genesis-study-edition.pdf")),"no sample PDF requests");
    assert.deepEqual(failures,[]);
    await ctas.first().blur();
    if(process.env.DRASHX_HOME_SHOTS)await page.screenshot({path:process.env.DRASHX_HOME_SHOTS+"/homepage-"+width+".png",fullPage:true});
    await context.close();
    console.log(width+"px "+theme+": marketing preview, FAQ, accessibility, and guest path verified.");
  }
  // Fresh contexts prove that the responsive preload and actual image select
  // the same asset (including a full-size high-density desktop fallback).
  for (const [width,dpr,expected] of [[320,1,"hero-480.webp"],[390,2,"hero-768.webp"],[390,3,"hero-1080.webp"],[768,1,"hero-768.webp"],[1280,1,"hero-768.webp"],[1280,2,"hero.webp"]]) {
    const context=await browser.newContext({viewport:{width,height:900},deviceScaleFactor:dpr,reducedMotion:"reduce"});
    const page=await context.newPage();
    const images=[];
    page.on("response",res=>{if(/\/marketing\/dxt-genesis\/hero(?:-\d+)?\.webp(?:\?|$)/.test(res.url()))images.push(res);});
    await page.goto(base);
    const hero=page.getByRole("img",{name:"A reader studying a printed book and writing at a laptop in a sunlit home study"});
    await hero.evaluate(image=>image.decode());
    assert.equal(new URL(await hero.evaluate(image=>image.currentSrc)).pathname.split("/").at(-1),expected);
    assert.equal(images.length,1,"responsive preload must not duplicate the hero download");
    assert.equal(images[0].status(),200);
    const bytes=(await images[0].body()).length;
    assert(bytes<=({"hero-480.webp":18188,"hero-768.webp":39268,"hero-1080.webp":67450,"hero.webp":128774})[expected]);
    assert(await page.locator('link[rel="preload"][as="image"][fetchpriority="high"][imagesrcset]').count(),"responsive high-priority preload emitted");
    await context.close();
    console.log(`${width}px DPR ${dpr}: one ${expected} request (${bytes} bytes).`);
  }
  const guest=await browser.newPage();
  await guest.goto(base);
  await guest.getByRole("main").getByRole("link",{name:"Get Started",exact:true}).first().click();
  await guest.waitForURL(url=>url.pathname==="/register"&&url.searchParams.get("next")==="/projects/new");
  await guest.getByRole("main").getByRole("heading",{level:1}).waitFor();
  await guest.goto(base); await guest.getByRole("main").getByRole("link",{name:"Log in",exact:true}).click();
  await guest.waitForURL("**/login");
  await guest.goto(base); await guest.getByRole("main").getByRole("link",{name:"Read without an account",exact:true}).click();
  await guest.waitForURL("**/browse");
  await guest.getByRole("heading",{name:"Books",exact:true}).waitFor();
  console.log("Guest reading link works through the rendered route.");
} finally {
  await browser?.close(); app.kill(); api.closeAllConnections(); api.close();
}

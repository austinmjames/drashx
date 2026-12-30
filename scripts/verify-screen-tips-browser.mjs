// First-visit tips on the reader, map and timeline, and their reset in Settings (AUS-299).
// Local Next build as a guest; no database. Usage: node scripts/verify-screen-tips-browser.mjs   (DRASHX_SHOTS=folder for pictures)
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import {chromium} from "playwright-core";
const port=Number(process.env.DRASHX_TEST_PORT||4592),base=`http://127.0.0.1:${port}`,shots=process.env.DRASHX_SHOTS;
const env={...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0"};
for(const name of ["NEXT_PUBLIC_SUPABASE_URL","NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY","NEXT_PUBLIC_SUPABASE_ANON_KEY"])delete env[name];
const server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env,stdio:"inherit"});let browser;
try{
 let ready=false;for(let i=0;i<100&&!ready;i++){try{ready=(await fetch(base+"/read/genesis/1")).ok;}catch{}if(!ready)await sleep(100);}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 await Promise.all([[320,"dark"],[390,"light"],[768,"dark"],[1280,"light"]].map(async([width,colorScheme])=>{
  const context=await browser.newContext({viewport:{width,height:850},hasTouch:width<1024,isMobile:width<768,colorScheme,reducedMotion:"reduce",serviceWorkers:"block"});await context.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await context.addInitScript(()=>{window.shift=0;new PerformanceObserver(list=>{for(const entry of list.getEntries())if(!entry.hadRecentInput)window.shift+=entry.value;}).observe({type:"layout-shift",buffered:true});});
  const page=await context.newPage();page.setDefaultTimeout(15000);const faults=[];page.on("pageerror",e=>faults.push(e.message));
  const tip=page.locator("[data-tip]"),seen=()=>page.evaluate(()=>JSON.parse(localStorage.getItem("drashx:screen-tips")??"null")),shot=async name=>{if(shots)await page.screenshot({path:`${shots}/tip-${name}-${width}.png`});};
  const open=async path=>{await page.goto(base+path);await page.locator("main button").first().waitFor();await sleep(1400);};
  // The card sits on the screen, beside its control and never over it, with its arrow on it.
  const points=async selector=>{await sleep(200);const now=await page.evaluate(selector=>{const box=node=>{const b=node.getBoundingClientRect();return{l:b.left,r:b.right,t:b.top,b:b.bottom};},card=document.querySelector("[data-tip]"),c=box(card),a=box(card.querySelector("span"));
    return{c,a,shown:getComputedStyle(card).visibility,fits:document.documentElement.scrollWidth<=innerWidth,w:innerWidth,h:innerHeight,targets:[...document.querySelectorAll(selector)].filter(n=>n.getClientRects().length).map(box),small:[...card.querySelectorAll("button")].filter(b=>b.getBoundingClientRect().height<44).length};},selector);
   const {c,a}=now;assert.equal(now.shown,"visible");assert(now.fits&&c.l>=0&&c.r<=now.w&&c.t>=0&&c.b<=now.h,JSON.stringify(now));assert.equal(now.small,0);
   const mid=(a.l+a.r)/2;assert(now.targets.some(t=>(c.t>=t.b||c.b<=t.t)&&mid>=t.l-2&&mid<=t.r+2&&Math.min(Math.abs(c.t-t.b),Math.abs(t.t-c.b))<=13),selector+" "+JSON.stringify({c,a,t:now.targets.slice(0,3)}));};
  const step=(at,of)=>tip.getByText(`${at} of ${of}`,{exact:true}).waitFor(),next=()=>tip.getByRole("button",{name:"Next",exact:true}).click();
  await open("/read/genesis/1");await step(1,4);assert(await tip.evaluate(card=>getComputedStyle(card).pointerEvents==="none"&&[...card.querySelectorAll("button")].every(button=>getComputedStyle(button).pointerEvents==="auto")),"guide text does not intercept nearby reader controls");await points('[aria-label^="Choose book and chapter"]');const before=await page.evaluate(()=>window.shift);assert(before<.1,`layout shift ${before}`);await shot("reader");
  await next();await step(2,4);await points('main [aria-label="Reader options"]');await next();await step(3,4);await points(".verse-commentary-trigger");await shot("verse");
  // The control itself can be used at any time, and counts as the next step.
  await page.locator('[id="Gen.1.1-commentary-trigger"]').click();await page.getByRole(width<768?"dialog":"complementary",{name:width<768?"Commentary":"Commentary panel",exact:true}).waitFor();if(width<768)await page.getByRole("button",{name:"Back to reader"}).click();
  await step(4,4);await points("[data-word-study]");await tip.getByRole("button",{name:"Done"}).focus();await page.keyboard.press("Enter");assert.equal(await tip.count(),0);assert(await page.evaluate(()=>document.activeElement!==document.body),"focus goes to the control");assert.deepEqual((await seen()).seenGuides,["reader"]);
  await open("/read/genesis/1");assert.equal(await tip.count(),0);
  // Another screen has its own, and closing them there closes only those.
  await open("/research/maps");await step(1,3);await points('form[aria-label="Map places"]');await shot("map");await next();await points('section[aria-label="Map place list"] li button');await next();await step(3,3);await points('[aria-label="Layers"]');await shot("layers");await tip.getByRole("button",{name:"Dismiss tips"}).click();assert.equal(await tip.count(),0);
  await open("/research/maps");assert.equal(await tip.count(),0);
  await open("/research/timeline");await step(1,3);await points('form[aria-label="Timeline"]');await next();await points('[title="Filter timeline"]');await shot("timeline");await next();await points("[data-timeline-track] button[aria-expanded]");await page.keyboard.press("Escape");await sleep(100);assert.equal(await tip.count(),0,"Escape closes them");
  await page.goto(base+"/settings?section=help");await page.getByRole("button",{name:"Reset screen tips"}).click();await page.getByText("Tips will show again on each screen.").waitFor();await shot("settings");
  await open("/research/timeline");await tip.getByRole("button",{name:"Hide all tips"}).click();assert.equal(await tip.count(),0);assert((await seen()).hideAllGuides);
  for(const path of ["/read/genesis/1","/research/maps"]){await open(path);assert.equal(await tip.count(),0);}
  // A link into the middle of a chapter does not use them up; they wait for their control.
  await page.evaluate(()=>localStorage.removeItem("drashx:screen-tips"));await open("/read/genesis/1?v=25&resume=0");
  if(await page.evaluate(()=>document.querySelector('[aria-label^="Choose book and chapter"]').getBoundingClientRect().bottom<0)){assert(!await tip.isVisible());assert.equal(await seen(),null);await page.evaluate(()=>scrollTo(0,0));await sleep(400);}
  await points('[aria-label^="Choose book and chapter"]');
  // When the viewport gets very short, a tip may wait rather than clipping.
  await page.setViewportSize({width,height:320});await sleep(150);
  assert(await page.evaluate(()=>{const tip=document.querySelector('[data-tip]');if(!tip||getComputedStyle(tip).visibility==='hidden')return true;const box=tip.getBoundingClientRect();return box.top>=0&&box.bottom<=innerHeight;}));
  await page.setViewportSize({width,height:850});await points('[aria-label^="Choose book and chapter"]');
  assert.deepEqual(faults,[]);await context.close();console.log(width,colorScheme,"pointed steps, once per screen, dismiss, hide all, reset PASS");
 }));
}finally{await browser?.close();if(server.exitCode===null){server.kill();await once(server,"exit").catch(()=>{});}}

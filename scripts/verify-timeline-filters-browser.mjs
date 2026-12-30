// Several religions at once, kept in the address (#724). Local Next build and the real catalog; no database.
// Usage: node scripts/verify-timeline-filters-browser.mjs   (DRASHX_SHOTS=folder for pictures)
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import {chromium} from "playwright-core";
const port=Number(process.env.DRASHX_TEST_PORT||4591),base=`http://127.0.0.1:${port}`,shots=process.env.DRASHX_SHOTS;
const env={...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0"};
for(const name of ["NEXT_PUBLIC_SUPABASE_URL","NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY","NEXT_PUBLIC_SUPABASE_ANON_KEY"])delete env[name];
const server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env,stdio:"inherit"});let browser;
try{
 let ready=false;for(let i=0;i<100&&!ready;i++){try{ready=(await fetch(base+"/research/timeline")).ok;}catch{}if(!ready)await sleep(100);}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 await Promise.all([[320,"dark"],[390,"light"],[768,"dark"],[1280,"light"]].map(async([width,colorScheme])=>{
  const context=await browser.newContext({viewport:{width,height:850},hasTouch:width<1024,isMobile:width<768,colorScheme,reducedMotion:"reduce",serviceWorkers:"block"});
  await context.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  const page=await context.newPage();page.setDefaultTimeout(15000);const faults=[];page.on("pageerror",e=>faults.push(e.message));
  await page.goto(base+"/research/timeline");
  const line=page.getByRole("region",{name:"Biblical timeline"}),opener=line.getByRole("button",{name:/^Filter timeline/}),summary=page.locator("section[aria-label='Biblical timeline'] > p[role=status]"),sheet=page.getByRole("dialog",{name:"Filter"}),religion=sheet.getByRole("group",{name:"Religion"}),chip=name=>religion.getByRole("button",{name,exact:true});
  const query=()=>new URL(page.url()).searchParams,events=async()=>Number(/(\d+) events?$/u.exec((await summary.innerText()).trim())[1]),on=()=>religion.locator("[aria-pressed=true]").allInnerTexts();
  const everything=await events();
  await opener.click();await religion.waitFor();assert.deepEqual(await on(),["All religions"]);
  await chip("Jewish").click();const jewish=await events();assert.equal(query().get("religion"),"jewish");
  // The second is picked with the keyboard: nothing moves, focus stays, both count.
  await chip("Islamic").focus();await page.keyboard.press("Space");assert.deepEqual(await on(),["Jewish","Islamic"]);assert(await chip("Islamic").evaluate(el=>el===document.activeElement));
  const both=await events();assert(both>jewish&&both<everything,`${jewish} < ${both} < ${everything}`);assert.equal(query().get("religion"),"jewish,islamic");
  await chip("Jewish").click();const islamic=await events();assert.equal(jewish+islamic,both);await chip("Jewish").click();
  await chip("World history").click();const three=await events();assert(three>both&&three<everything);
  const boxes=await religion.getByRole("button").evaluateAll(all=>all.map(el=>el.getBoundingClientRect().height));assert(boxes.every(height=>height>=44),boxes.join());
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector("dialog,[role=dialog]").scrollWidth<=document.querySelector("dialog,[role=dialog]").clientWidth));
  if(shots)await page.screenshot({path:`${shots}/filters-${width}-${colorScheme}.png`});
  await page.evaluate(()=>{document.documentElement.dir="rtl";});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.evaluate(()=>{document.documentElement.dir="ltr";});
  await sheet.getByRole("switch",{name:"Matters of belief"}).click({force:true});const narrowed=await events();assert(narrowed<three);assert.equal(query().get("beliefs"),"off");
  await page.keyboard.press("Escape");await sheet.waitFor({state:"detached"});assert.equal(await opener.getAttribute("aria-label"),"Filter timeline, 2 on");
  await summary.filter({hasText:/^Jewish, Islamic, World history · /u}).waitFor();
  // A reload, and Back from another page, show the same events.
  await page.reload();await summary.filter({hasText:/World history · /u}).waitFor();assert.equal(await events(),narrowed);
  const kept=page.url();await page.getByRole("link",{name:"Back to Resources"}).click();await page.waitForURL(/\/research\/resources$/u);await page.goBack();await page.waitForURL(kept);
  await summary.filter({hasText:/World history · /u}).waitFor();assert.equal(await events(),narrowed);
  // Clearing leaves a plain address; what the address cannot mean is ignored.
  await opener.click();await sheet.getByRole("button",{name:"Clear filters"}).click();assert.deepEqual(await on(),["All religions"]);assert.equal(await events(),everything);assert.equal(new URL(page.url()).search,"");
  await page.goto(base+"/research/maps-timelines?view=timeline&religion=christian,nobody&calendar=hebrew&time=nope");
  await summary.filter({hasText:/^Christian · /u}).waitFor();await opener.click();assert.deepEqual(await on(),["Christian"]);await chip("All religions").click();assert.equal(new URL(page.url()).search,"?view=timeline&calendar=hebrew");
  assert.deepEqual(faults,[]);await context.close();console.log(width,colorScheme,"several religions, keyboard, address, reload and Back PASS");
 }));
}finally{await browser?.close();if(server.exitCode===null){server.kill();await once(server,"exit").catch(()=>{});}}

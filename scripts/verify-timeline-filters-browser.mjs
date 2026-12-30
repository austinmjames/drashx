// Several religions, types and regions at once, kept in the address (#724, AUS-279). Local Next build and the real catalog; no database.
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
  const pills=()=>line.getByRole("list",{name:"Filters on"}).getByRole("button").allInnerTexts();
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
  assert.deepEqual(await pills(),["Jewish","Islamic","World history","No matters of belief"]);
  // A reload, and Back from another page, show the same events.
  await page.reload();await line.getByRole("button",{name:"Remove filter: World history"}).waitFor();assert.equal(await events(),narrowed);
  const kept=page.url();await page.getByRole("link",{name:"Back to Resources"}).click();await page.waitForURL(/\/research\/resources$/u);await page.goBack();await page.waitForURL(kept);
  await line.getByRole("button",{name:"Remove filter: World history"}).waitFor();assert.equal(await events(),narrowed);
  // Clearing leaves a plain address; what the address cannot mean is ignored.
  await opener.click();await sheet.getByRole("button",{name:"Clear filters"}).click();assert.deepEqual(await on(),["All religions"]);assert.equal(await events(),everything);assert.equal(new URL(page.url()).search,"");
  await page.goto(base+"/research/maps-timelines?view=timeline&religion=christian,nobody&calendar=hebrew&time=nope");
  await line.getByRole("button",{name:"Remove filter: Christian"}).waitFor();await opener.click();assert.deepEqual(await on(),["Christian"]);await chip("All religions").click();assert.equal(new URL(page.url()).search,"?view=timeline&calendar=hebrew");
  // Types and regions: a group's box takes all of it, and shows a dash when only part is picked.
  await page.goto(base+"/research/timeline");await opener.click();const region=sheet.getByRole("group",{name:"Region"}),box=name=>region.getByRole("checkbox",{name,exact:true}),mixed=name=>box(name).evaluate(el=>el.indeterminate);
  assert.equal(await box("Judea").count(),0,"groups start closed");await box("Levant and Near East").click();const levant=await events();assert(levant>100&&levant<everything);assert.equal(query().get("region"),"levant");
  await sheet.getByText(`${levant} events`,{exact:true}).waitFor();
  await region.getByRole("button",{name:"Levant and Near East: show regions"}).click();assert(await box("Judea").isChecked());await box("Judea").focus();await page.keyboard.press("Space");
  assert(await mixed("Levant and Near East"));assert(!await box("Levant and Near East").isChecked());assert.equal(query().get("region"),"galilee,syria,arabia,transjordan,sinai");const less=await events();assert(less<levant);
  await box("Egypt and Africa").click();const wider=await events();assert(wider>less);await sheet.getByRole("group",{name:"Event type"}).getByRole("button",{name:"People",exact:true}).click();const people=await events();assert(people<wider&&people>0);assert.equal(query().get("type"),"people");
  assert((await region.locator("label").evaluateAll(all=>all.filter(el=>el.getClientRects().length).map(el=>el.getBoundingClientRect().height))).every(height=>height>=44));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if(shots){await region.scrollIntoViewIfNeeded();await page.screenshot({path:`${shots}/regions-${width}-${colorScheme}.png`});}
  await page.keyboard.press("Escape");await sheet.waitFor({state:"detached"});assert.deepEqual(await pills(),["People","Galilee and Samaria","Phoenicia and Syria","Arabia","Transjordan","Sinai and Negev","Egypt and Africa"]);
  if(shots)await page.screenshot({path:`${shots}/pills-${width}-${colorScheme}.png`});
  await line.getByRole("button",{name:"Remove filter: People"}).click();assert.equal(await events(),wider);assert(await opener.evaluate(el=>el===document.activeElement),"focus stays beside the search");
  await page.reload();await line.getByRole("button",{name:"Remove filter: Egypt and Africa"}).waitFor();assert.equal(await events(),wider);await opener.click();assert(await mixed("Levant and Near East"));assert(await box("Galilee and Samaria").isVisible(),"a partly picked group opens");
  assert.deepEqual(faults,[]);await context.close();console.log(width,colorScheme,"several religions, keyboard, address, reload and Back PASS");
 }));
}finally{await browser?.close();if(server.exitCode===null){server.kill();await once(server,"exit").catch(()=>{});}}

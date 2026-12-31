// The reader's side panel: Commentary and Research for the selected verse, and its width (AUS-295).
// Local Next build and the real catalog; no database. Usage: node scripts/verify-verse-research-browser.mjs   (DRASHX_SHOTS=folder for pictures)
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
 let ready=false;for(let i=0;i<100&&!ready;i++){try{ready=(await fetch(base+"/read/2-kings/17")).ok;}catch{}if(!ready)await sleep(100);}assert(ready);
 assert.equal((await fetch(base+"/api/research/verse?book=genesis&chapter=99&verse=1")).status,404);
 assert.equal((await fetch(base+"/api/research/verse?book=genesis&chapter=1&verse=32")).status,404);
 assert.equal((await fetch(base+"/api/research/verse?book=genesis&chapter=1&verse=300")).status,404);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 await Promise.all([[320,"dark"],[390,"light"],[768,"dark"],[1280,"light"]].map(async([width,colorScheme])=>{
  const phone=width<768,context=await browser.newContext({viewport:{width,height:850},hasTouch:width<1024,isMobile:phone,colorScheme,reducedMotion:"reduce",serviceWorkers:"block"});
  let fail=false;await context.route("**/*",r=>{const url=new URL(r.request().url());return url.origin!==base||fail&&url.pathname==="/api/research/verse"?r.abort():r.continue();});
  const page=await context.newPage();page.setDefaultTimeout(15000);const faults=[];page.on("pageerror",e=>faults.push(e.message));
  await page.goto(base+"/read/2-kings/17");const verse=n=>page.locator(`[id="2Kgs.17.${n}-commentary-trigger"]`),address=()=>new URL(page.url()).pathname;
  const panel=name=>page.getByRole(phone?"dialog":"complementary",{name:phone?name:`${name} panel`,exact:true}),tab=name=>page.getByRole("tab",{name,exact:true});
  await verse(6).click();await panel("Commentary").waitFor();assert.equal(await tab("Commentary").getAttribute("aria-selected"),"true");
  const place=()=>verse(6).evaluate(el=>Math.round(el.getBoundingClientRect().top)),before=await place();
  await tab("Research").click();const research=panel("Research");await research.waitFor();await research.getByRole("heading",{name:/Kings 17:6$/}).waitFor();
  assert(Math.abs(await place()-before)<=1,"the text stays where it was");
  const row=research.locator("details",{hasText:"Fall of Samaria"}).first();await row.locator("summary").click();await row.getByText(/capital of the northern kingdom/).waitFor();
  assert((await research.locator("summary,[role=tab]").evaluateAll(all=>all.map(el=>el.getBoundingClientRect().height))).every(height=>height>=44));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert(await research.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  if(shots)await page.screenshot({path:`${shots}/research-${width}-${colorScheme}.png`});
  // The map and the timeline open over the text and give back exactly what was there (AUS-298).
  {
   const spot=()=>page.evaluate(()=>[scrollY,Math.round(document.getElementById("2Kgs.17.6").getBoundingClientRect().top)]),reader=page.getByRole("region",{name:"Scripture reader"}),back=page.getByRole("button",{name:phone?"Back to research":"Back to the text"}),dock=page.getByRole("region",{name:"Verse",exact:true}),clean=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
   const halah=research.locator("details",{hasText:"Halah"}).first();await halah.locator("summary").click();const open=halah.getByRole("button",{name:"Show Halah on the map"});await open.scrollIntoViewIfNeeded();const start=await spot();
   await open.click();const map=page.getByRole("region",{name:"Map view"});await map.getByRole("button",{name:"Halah",pressed:true}).waitFor();await map.locator("svg[role=application] [data-marker]").first().waitFor({state:"attached"});await dock.getByText(/carried Israel away/).waitFor();
   assert(await page.getByRole("heading",{name:"Map",exact:true}).evaluate(el=>el===document.activeElement));assert(await clean());if(!phone){assert(await research.isVisible(),"notes and research stay beside the map");assert.equal(await reader.locator("[inert]").count(),1);}
   assert((await map.locator("button,a[title]").evaluateAll(all=>all.map(el=>el.getBoundingClientRect().height))).every(height=>height>=44));
   if(shots)await page.screenshot({path:`${shots}/map-${width}-${colorScheme}.png`});
   if(width===768)assert((await dock.boundingBox()).y+(await dock.boundingBox()).height<=(await page.getByRole("navigation",{name:"Workspace navigation"}).boundingBox()).y+1,"the bar below covers nothing");
   // Another place of the chapter shows its own verse, without choosing it in the text.
   await map.getByRole("button",{name:"Sepharvaim"}).click();await dock.getByRole("heading",{name:/17:24$/}).waitFor();await dock.getByText(/Sepharvaim/).waitFor();await dock.getByRole("button",{name:"Back to 17:6"}).click();await dock.getByRole("heading",{name:/17:6$/}).waitFor();
   if(!phone){await page.mouse.move(width-60,500);await page.mouse.wheel(0,900);await sleep(150);}
   await back.click();await map.waitFor({state:"detached"});await sleep(100);assert.deepEqual(await spot(),start,"same verse, same place");assert(await open.evaluate(el=>el===document.activeElement));assert.equal(address(),"/read/2-kings/17");
   const line=research.getByRole("button",{name:"Show Fall of Samaria on the timeline"}).first();await line.click();const timeline=page.getByRole("region",{name:"Timeline view"});await timeline.locator("li[aria-current=true]").waitFor();const first=await timeline.locator("ol>li").count();
   if(shots)await page.screenshot({path:`${shots}/timeline-${width}-${colorScheme}.png`});
   const current=()=>timeline.locator("li[aria-current=true]").evaluate(el=>Math.round(el.getBoundingClientRect().top)),earlier=timeline.getByRole("button",{name:"Show earlier events"});await earlier.focus();const was=await current();await page.keyboard.press("Enter");await page.waitForFunction(count=>document.querySelectorAll("[aria-label='Events by date'] ol>li").length>count,first);assert(Math.abs(await current()-was)<=60,"earlier events do not push the list away");assert(await clean());
   await page.keyboard.press("Escape");await timeline.waitFor({state:"detached"});await sleep(100);assert.deepEqual(await spot(),start);assert(await line.evaluate(el=>el===document.activeElement));assert(await research.isVisible());
  }
  // The filter on the right keeps only the kinds picked, for every verse and after a reload (AUS-301).
  {
   const filter=research.getByRole("button",{name:/^Filter research/}),title=research.getByRole("heading",{name:/Kings 17:6$/}),group=research.getByRole("group",{name:"Show"}),sections=()=>research.locator("section[aria-label]").evaluateAll(all=>all.map(el=>el.getAttribute("aria-label")));
   const all=await sections();assert.deepEqual(all,["People and places","Timeline","Related passages"]);assert.equal(await group.count(),0,"closed until asked for");
   const [button,name,pane]=await Promise.all([filter.boundingBox(),title.boundingBox(),research.boundingBox()]);assert(button.x>name.x&&pane.x+pane.width-(button.x+button.width)<=32,"on the right");assert(button.width>=44&&button.height>=44);
   await filter.click();await group.getByRole("button",{name:"Places"}).click();assert.deepEqual(await sections(),["Places"]);assert.equal(await filter.getAttribute("aria-label"),"Filter research, 1 on");
   await group.getByRole("button",{name:"Related passages"}).click();assert.deepEqual(await sections(),["Places","Related passages"]);assert(await research.evaluate(el=>el.scrollWidth<=el.clientWidth+1));assert((await group.locator("button").evaluateAll(all=>all.map(el=>el.getBoundingClientRect().height))).every(height=>height>=44));
   if(shots)await page.screenshot({path:`${shots}/filter-${width}-${colorScheme}.png`});
   await group.getByRole("button",{name:"All"}).click();assert.deepEqual(await sections(),all);assert.equal(await filter.getAttribute("aria-label"),"Filter research");await filter.click();assert.equal(await group.count(),0);
   // Credits sit with each passage and entry, not in a block at the end.
   const passage=research.locator("section[aria-label='Related passages'] details").first();await passage.locator("summary").click();await passage.getByRole("link",{name:/OpenBible|World English Bible notes|Robertson/}).waitFor();assert.equal(await research.getByText(/They are study links/).count(),0);
   assert.equal(await research.locator("a[href*='/read/matthew'],a[href*='/read/acts'],a[href*='/read/romans']").count(),0,"no New Testament without a religion that has it");await passage.locator("summary").click();
  }
  // Keys move between the tabs.
  await tab("Research").focus();await page.keyboard.press("ArrowLeft");assert.equal(await tab("Commentary").getAttribute("aria-selected"),"true");assert(await tab("Commentary").evaluate(el=>el===document.activeElement));await page.keyboard.press("End");await research.waitFor();
  // Another verse, without a new page; the tab stays.
  if(phone){await page.getByRole("button",{name:"Back to reader"}).click();await research.waitFor({state:"detached"}).catch(()=>{});}
  await verse(5).click();await research.getByRole("heading",{name:/Kings 17:5$/}).waitFor();assert.equal(address(),"/read/2-kings/17");
  if(phone)await page.getByRole("button",{name:"Back to reader"}).click();
  // A failed lookup says so and can be tried again.
  fail=true;await verse(4).click();await research.getByText("Research could not be loaded.").waitFor();fail=false;await research.getByRole("button",{name:/again/i}).click();await research.locator("summary").first().waitFor();
  const divider=page.getByRole("separator",{name:"Resize panel"});
  if(phone){assert.equal(await divider.count(),0);await page.getByRole("button",{name:"Back to reader"}).click();}
  else{
   const wide=()=>research.evaluate(el=>el.getBoundingClientRect().width),first=await wide();
   await divider.focus();await page.keyboard.press("ArrowLeft");await page.keyboard.press("ArrowLeft");assert.equal(await divider.getAttribute("aria-valuenow"),"42");assert(await wide()>first+15);
   const box=await divider.boundingBox();await page.mouse.move(box.x+box.width/2,400);await page.mouse.down();await page.mouse.move(box.x-60,400,{steps:4});await page.mouse.up();const dragged=await wide(),share=await divider.getAttribute("aria-valuenow");assert(Number(share)>42);
   const again=await divider.boundingBox();await page.mouse.move(again.x+again.width/2,400);await page.mouse.down();await page.mouse.move(5,400,{steps:4});await page.mouse.up();assert.equal(await divider.getAttribute("aria-valuenow"),"60","neither side can vanish");await divider.focus();
   for(let n=60;n>Number(share);n-=2)await page.keyboard.press("ArrowRight");
   assert(Math.abs(await wide()-dragged)<30);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  // The tab and the width are kept.
  const width0=phone?0:await research.evaluate(el=>el.getBoundingClientRect().width);
  await page.reload();await verse(6).click();await research.waitFor();if(!phone){assert(Math.abs(await research.evaluate(el=>el.getBoundingClientRect().width)-width0)<=1);await divider.dblclick();assert.equal(await divider.getAttribute("aria-valuenow"),"38");}
  assert.deepEqual(faults,[]);await context.close();console.log(width,colorScheme,"tabs, verse change, retry, width, reload PASS");
 }));
 // Research in a column of its own, only where there is room (AUS-297).
 {
  const context=await browser.newContext({viewport:{width:1440,height:850},colorScheme:"light",reducedMotion:"reduce",serviceWorkers:"block"});await context.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  const page=await context.newPage();page.setDefaultTimeout(15000);const faults=[];page.on("pageerror",e=>faults.push(e.message));
  const verse=n=>page.locator(`[id="2Kgs.17.${n}-commentary-trigger"]`),column=page.getByRole("complementary",{name:"Research column"}),panel=page.getByRole("complementary",{name:/panel$/}),show=page.getByRole("button",{name:"Show research in its own column"}),hide=page.getByRole("button",{name:"Move research back to a tab"}),tab=name=>page.getByRole("tab",{name,exact:true}),fits=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),size=el=>el.evaluate(node=>node.getBoundingClientRect().width);
  await page.goto(base+"/read/2-kings/17");await verse(6).click();await tab("Research").click();assert.equal(await column.count(),0,"two panes unless asked");
  const spot=()=>verse(6).evaluate(el=>el.getBoundingClientRect().top),still=async(what,at=start6)=>{await sleep(80);assert(Math.abs(await spot()-at)<=2,`${what} keeps the verse in place: ${at} ${await spot()}`);};const start6=await spot();
  await show.focus();await page.keyboard.press("Enter");await column.getByRole("heading",{name:/17:6$/}).waitFor();await hide.and(page.locator(":focus")).waitFor();assert.equal(await tab("Research").count(),0);await panel.getByRole("heading",{name:"Commentary",exact:true}).waitFor();assert(await fits());await still("open");
  if(shots)await page.screenshot({path:`${shots}/columns-1440.png`});
  await page.getByRole("button",{name:"Collapse commentary"}).click();await still("collapse");await page.getByRole("button",{name:"Expand commentary"}).click();await still("expand");
  await verse(5).click();await column.getByRole("heading",{name:/17:5$/}).waitFor();await verse(6).click();
  const text=page.getByRole("region",{name:"Scripture reader"});assert(await size(text)>=420,"the text keeps a readable width");
  for(const [name,target] of [["Resize panel",panel],["Resize research",column]]){
   const here=await spot(),divider=page.getByRole("separator",{name,exact:true}),start=await size(target),box=await divider.boundingBox();
   await page.mouse.move(box.x+box.width/2,400);await page.mouse.down();await page.mouse.move(box.x+box.width/2-50,400,{steps:4});await page.mouse.up();const grown=await size(target)-start;assert(grown>30&&grown<70,`${name} follows the pointer: ${grown}`);
   await divider.press("End");assert.equal(await divider.getAttribute("aria-valuenow"),"34");await still(name,here);
  }
  assert(await size(text)>=300);assert(await fits());const widths=[await size(panel),await size(column)];
  await page.reload();await verse(6).click();await column.waitFor();assert((await Promise.all([size(panel),size(column)])).every((now,index)=>Math.abs(now-widths[index])<=1));
  await page.getByRole("button",{name:"Collapse commentary"}).click();assert(await column.isVisible());assert(await fits());await page.getByRole("button",{name:"Expand commentary"}).click();
  // Less room: two panes and the tab again. More room: the choice is remembered.
  await page.setViewportSize({width:1439,height:850});await column.waitFor({state:"detached"});await tab("Research").waitFor();assert.equal(await show.count(),0);assert(await fits());
  await page.setViewportSize({width:1920,height:900});await column.waitFor();assert(await fits());if(shots)await page.screenshot({path:`${shots}/columns-1920.png`});
  await hide.click();await column.waitFor({state:"detached"});await show.and(page.locator(":focus")).waitFor();await tab("Research").waitFor();await page.goto(base+"/read/2-kings/17");await verse(6).click();await tab("Research").waitFor();assert.equal(await column.count(),0);
  assert.deepEqual(faults,[]);await context.close();console.log("1440 research column: open, resize both, reload, collapse, narrow, close PASS");
 }
}finally{await browser?.close();if(server.exitCode===null){server.kill();await once(server,"exit").catch(()=>{});}}

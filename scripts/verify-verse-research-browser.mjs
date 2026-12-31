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
   const spot=()=>page.evaluate(()=>[scrollY,Math.round(document.getElementById("2Kgs.17.6").getBoundingClientRect().top)]),reader=page.getByRole("region",{name:"Scripture reader"}),back=page.getByRole("button",{name:phone?"Back to research":"Back to the text"}),strip=page.locator("[data-studio-panel]"),dock=page.getByRole("region",{name:"Verse",exact:true}),clean=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
   const halah=research.locator("details",{hasText:"Halah"}).first();await halah.locator("summary").click();const open=halah.getByRole("button",{name:"Show Halah on the map"});await open.scrollIntoViewIfNeeded();const start=await spot();const inner=()=>strip.evaluate(el=>el.scrollTop),held=phone?0:await inner();
   await open.click();const map=page.getByRole("region",{name:"Map view"});await map.getByRole("button",{name:"Halah",pressed:true}).waitFor();await map.locator("svg[role=application] [data-marker]").first().waitFor({state:"attached"});await dock.getByText(/carried Israel away/).waitFor();
   assert(await page.getByRole("heading",{name:"Map",exact:true}).evaluate(el=>el===document.activeElement));assert(await clean());if(!phone){assert.equal(await research.isVisible(),false,"a narrow strip with the verse and a place to write");assert.equal(await tab("Commentary").getAttribute("aria-selected"),"true","without a notebook, commentary");assert((await strip.boundingBox()).width<=360);assert.equal(await reader.locator("[inert]").count(),1);}
   assert((await map.locator("button,a[title]").evaluateAll(all=>all.map(el=>el.getBoundingClientRect().height))).every(height=>height>=44));
   if(!phone){await sleep(100);assert.equal(await page.locator("[data-tip]").filter({visible:true}).count(),0,"no tip for a covered control");}
   if(shots)await page.screenshot({path:`${shots}/map-${width}-${colorScheme}.png`});
   if(width===768)assert((await strip.boundingBox()).y+(await strip.boundingBox()).height<=(await page.getByRole("navigation",{name:"Workspace navigation"}).boundingBox()).y+1,"the bar below covers nothing");
   // Another place of the chapter shows its own verse, without choosing it in the text.
   await map.getByRole("button",{name:"Sepharvaim"}).click();await dock.getByRole("heading",{name:/17:24$/}).waitFor();await dock.getByText(/Sepharvaim/).waitFor();await dock.getByRole("button",{name:"Back to 17:6"}).click();await dock.getByRole("heading",{name:/17:6$/}).waitFor();
   if(!phone){await page.mouse.move(width-60,500);await page.mouse.wheel(0,900);await sleep(150);}
   await back.click();await map.waitFor({state:"detached"});await sleep(100);assert.deepEqual(await spot(),start,"same verse, same place");if(!phone)assert(Math.abs(await inner()-held)<=1,"the panel is scrolled as before");assert(await open.evaluate(el=>el===document.activeElement));assert.equal(address(),"/read/2-kings/17");
   const line=research.getByRole("button",{name:"Show Fall of Samaria on the timeline"}).first();await line.scrollIntoViewIfNeeded();const again=await spot();await line.click();const timeline=page.getByRole("region",{name:"Timeline view"});await timeline.locator("li[aria-current=true]").waitFor();const first=await timeline.locator("ol>li").count();
   if(shots)await page.screenshot({path:`${shots}/timeline-${width}-${colorScheme}.png`});
   // A failed read says so beside the button that asked, which tries again (AUS-326).
   const around="**/api/research/events**",refuse=r=>r.fulfill({status:503,body:"{}"});await page.route(around,refuse);await timeline.getByRole("button",{name:"Show later events"}).click();
   const failure=timeline.getByText("These events could not be loaded. Try again.",{exact:false});await failure.waitFor();assert.equal(await page.locator("[data-action-toast]").count(),0);await page.unroute(around,refuse);
   await timeline.getByRole("button",{name:"Show later events"}).click();await failure.waitFor({state:"detached"});
   const current=()=>timeline.locator("li[aria-current=true]").evaluate(el=>Math.round(el.getBoundingClientRect().top)),earlier=timeline.getByRole("button",{name:"Show earlier events"});await earlier.focus();const was=await current();await page.keyboard.press("Enter");await page.waitForFunction(count=>document.querySelectorAll("[aria-label='Events by date'] ol>li").length>count,first);assert(Math.abs(await current()-was)<=60,"earlier events do not push the list away");assert(await clean());
   await page.keyboard.press("Escape");await timeline.waitFor({state:"detached"});await sleep(100);assert.deepEqual(await spot(),again);assert(await line.evaluate(el=>el===document.activeElement));assert(await research.isVisible());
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
 // A middle pane beside the commentary, only where there is room (AUS-297, AUS-304).
 {
  const context=await browser.newContext({viewport:{width:1440,height:850},colorScheme:"light",reducedMotion:"reduce",serviceWorkers:"block"});await context.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  const page=await context.newPage();page.setDefaultTimeout(15000);const faults=[];page.on("pageerror",e=>faults.push(e.message));
  const verse=n=>page.locator(`[id="2Kgs.17.${n}-commentary-trigger"]`),middle=page.getByRole("complementary",{name:/^Middle pane/}),panel=page.getByRole("complementary",{name:/panel$/}),trigger=page.getByRole("button",{name:"View",exact:true}),menu=page.getByRole("group",{name:"View",exact:true}),tab=name=>page.getByRole("tab",{name,exact:true}),fits=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),size=el=>el.evaluate(node=>node.getBoundingClientRect().width);
  const view=async name=>{await trigger.click();await menu.getByRole("button",{name,exact:true}).click();await menu.waitFor({state:"hidden"});},shot=async name=>{if(shots)await page.screenshot({path:`${shots}/${name}-1440.png`});};
  const picker=middle.getByRole("combobox",{name:"Middle pane"}),switchTo=async name=>{await picker.click();await page.getByRole("option",{name,exact:true}).click();};
  await page.goto(base+"/read/2-kings/17");await verse(6).click();await tab("Research").click();assert.equal(await middle.count(),0,"two panes unless asked");
  const spot=()=>verse(6).evaluate(el=>el.getBoundingClientRect().top),still=async(what,at=start6)=>{await sleep(80);assert(Math.abs(await spot()-at)<=2,`${what} keeps the verse in place: ${at} ${await spot()}`);};const start6=await spot();
  await trigger.focus();await page.keyboard.press("Enter");await menu.waitFor();await shot("view-menu");assert((await menu.locator("button").evaluateAll(all=>all.map(el=>el.getBoundingClientRect().height))).every(height=>height>=44));assert.equal(await menu.getByRole("button",{name:"2 panes"}).getAttribute("aria-pressed"),"true");
  await menu.getByRole("button",{name:"3 panes"}).focus();await page.keyboard.press("Enter");await middle.getByRole("heading",{name:/17:6$/}).waitFor();await trigger.and(page.locator(":focus")).waitFor();assert.equal(await tab("Research").count(),0);await panel.getByRole("heading",{name:"Commentary",exact:true}).waitFor();assert(await fits());await still("open");await shot("columns");
  const right=async()=>{const [a,b]=await Promise.all([middle.boundingBox(),panel.boundingBox()]);assert(a.x+a.width<=b.x,"commentary stays on the right");};await right();
  await page.getByRole("button",{name:"Collapse commentary"}).click();await still("collapse");await right();assert(await fits());
  {const divider=page.getByRole("separator",{name:"Resize middle pane"}),box=await divider.boundingBox(),pane=await middle.boundingBox();assert(Math.abs(box.x+box.width-pane.x)<=2,"the border stands beside the pane");}
  await page.getByRole("button",{name:"Expand commentary"}).click();await still("expand");
  await verse(5).click();await middle.getByRole("heading",{name:/17:5$/}).waitFor();await verse(6).click();
  const text=page.getByRole("region",{name:"Scripture reader"});assert(await size(text)>=420,"the text keeps a readable width");
  for(const [name,target] of [["Resize panel",panel],["Resize middle pane",middle]]){
   const here=await spot(),divider=page.getByRole("separator",{name,exact:true}),start=await size(target),box=await divider.boundingBox();
   await page.mouse.move(box.x+box.width/2,400);await page.mouse.down();await page.mouse.move(box.x+box.width/2-50,400,{steps:4});await page.mouse.up();const grown=await size(target)-start;assert(grown>30&&grown<70,`${name} follows the pointer: ${grown}`);
   await divider.press("End");assert.equal(await divider.getAttribute("aria-valuenow"),"34");await still(name,here);
  }
  assert(await size(text)>=300);assert(await fits());const widths=[await size(panel),await size(middle)];
  await page.reload();await verse(6).click();await middle.waitFor();assert((await Promise.all([size(panel),size(middle)])).every((now,index)=>Math.abs(now-widths[index])<=1));for(const name of ["Resize panel","Resize middle pane"])await page.getByRole("separator",{name,exact:true}).dblclick();
  // Research opens its place in the same pane; the text and the commentary stay.
  const halah=middle.locator("details",{hasText:"Halah"}).first();await halah.locator("summary").click();await halah.getByRole("button",{name:"Show Halah on the map"}).click();await middle.getByRole("button",{name:/Halah$/,pressed:true}).waitFor();assert.equal(await text.locator("[inert]").count(),0);assert(await verse(6).isVisible());assert(await panel.isVisible());await shot("middle-map");
  await verse(24).click();await middle.getByRole("button",{name:/^In this verse: (Babylon|Cuthah?|Avva|Hamath|Sepharvaim|Samaria)/,pressed:true}).waitFor();
  await middle.getByRole("button",{name:/Halah$/}).click();assert.equal(await verse(24).getAttribute("aria-pressed"),"true","a place alone does not move the commentary");await middle.getByRole("group",{name:"Verses"}).getByRole("button",{name:"17:6"}).click();await page.waitForFunction(()=>document.getElementById("2Kgs.17.6-commentary-trigger").getAttribute("aria-pressed")==="true");assert(await verse(6).evaluate(el=>{const top=el.getBoundingClientRect().top;return top>60&&top<innerHeight;}));
  // Every pin of the verse is filled. A pressed place marks its verses in the text; the text does not move (AUS-235).
  const marked=()=>text.locator("[data-linked]").evaluateAll(all=>all.map(el=>el.id)),pins=()=>middle.locator("[data-marker][data-linked]").count();
  await verse(24).click();await page.waitForFunction(()=>document.querySelectorAll("[data-marker][data-linked]").length>1);const many=await pins();await shot("synced-map");
  await verse(6).click();await page.waitForFunction(count=>document.querySelectorAll("[data-marker][data-linked]").length!==count,many);assert.deepEqual(await marked(),[]);
  const kept=await spot();await middle.getByRole("group",{name:"Places in this chapter"}).getByRole("button",{name:/Sepharvaim$/}).click();await page.waitForFunction(()=>document.querySelectorAll("[data-studio-verse-card][data-linked]").length>1);assert(!(await marked()).includes("2Kgs.17.6"));
  assert.match(await text.locator("[data-linked] .verse-commentary-trigger").first().getAttribute("aria-label"),/belongs to Sepharvaim$/);await still("a pressed place",kept);await shot("synced-text");
  // The large map: the three panes come back as they were, with the same place open (AUS-235).
  const before=await spot(),spans=async()=>Promise.all([size(text),size(middle),size(panel)]),was=await spans(),enlarge=middle.getByRole("button",{name:"Enlarge map"});await enlarge.click();const large=page.getByRole("region",{name:"Map view"});await large.getByRole("button",{name:/Sepharvaim$/,pressed:true}).waitFor();assert.equal(await middle.isVisible(),false);await page.getByRole("region",{name:"Verse",exact:true}).getByRole("heading",{name:/17:6$/}).waitFor();assert.equal(await page.getByRole("separator").count(),0);assert(await fits());await shot("large-map");
  await page.getByRole("tab",{name:"Commentary"}).click();await page.keyboard.press("Escape");await large.waitFor({state:"detached"});await sleep(100);assert.deepEqual(await spans(),was,"the same panes");await still("the large map",before);assert(await enlarge.evaluate(el=>el===document.activeElement));await middle.getByRole("button",{name:/Sepharvaim$/,pressed:true}).waitFor();assert.equal(await page.evaluate(()=>localStorage.getItem("drashx:reader-panel-tab")),"research","the usual tab is not changed");
  await switchTo("Timeline");await middle.locator("li[aria-current=true]").waitFor();await shot("middle-timeline");assert.deepEqual(await marked(),[],"another view takes the marks back");
  // Another verse moves within the same timeline: what was opened stays open.
  const events=middle.getByRole("group",{name:"Events by date"}),row=events.locator("li",{hasText:/This chapter/}).filter({hasNot:page.locator("[aria-current]")}).first();
  assert(await events.locator("li",{hasText:/This verse/}).count()>0);
  await events.evaluate(el=>{el.dataset.same="yes";});await verse(5).click();await sleep(700);assert.equal(await events.getAttribute("data-same"),"yes","the timeline is not drawn again");
  if(await row.count()){await row.locator("summary").click();await page.waitForFunction(()=>document.querySelectorAll("[data-studio-verse-card][data-linked]").length>0);await row.locator("summary").click();await page.waitForFunction(()=>!document.querySelector("[data-studio-verse-card][data-linked]"));}
  await verse(6).click();
  await switchTo("Resources");assert.match(await middle.getByRole("link",{name:/^Related passages/}).getAttribute("href"),/2-kings/);
  // Another passage: its verses open the same commentary panel, and the text on the left does not move.
  await switchTo("Second passage");const box=middle.getByRole("textbox",{name:"Second passage"});await box.waitFor();await box.fill("Genesis 1");await box.press("Enter");const fifth=middle.getByRole("button",{name:/^Open commentary for .+ 1:5$/});await fifth.waitFor();const held=await spot();await fifth.click();
  await panel.getByRole("heading",{name:/1:5$/}).waitFor();assert.equal(await fifth.getAttribute("aria-pressed"),"true");assert.equal(await text.locator(".verse-commentary-trigger[aria-pressed=true]").count(),0);await still("another passage",held);assert.equal(new URL(page.url()).pathname,"/read/2-kings/17");await shot("middle-passage");
  await verse(6).click();await panel.getByRole("heading",{name:/17:6$/}).waitFor();assert.equal(await fifth.getAttribute("aria-pressed"),"false");
  await page.reload();await verse(6).click();await box.waitFor();await switchTo("Research");
  await page.setViewportSize({width:1920,height:900});assert(await fits());if(shots)await page.screenshot({path:`${shots}/columns-1920.png`});
  // Less room: two panes and the tab again, and the menu says why. More room: the choice is remembered.
  await page.setViewportSize({width:1439,height:850});await middle.waitFor({state:"detached"});await tab("Research").waitFor();assert(await fits());await trigger.click();const three=menu.getByRole("button",{name:"3 panes"});assert.equal(await three.getAttribute("aria-disabled"),"true");await menu.getByText("Widen the window for 3 panes.").waitFor();await three.click({force:true});assert.equal(await middle.count(),0);await shot("view-narrow");await page.keyboard.press("Escape");
  await page.setViewportSize({width:1440,height:850});await middle.waitFor();
  await middle.getByRole("button",{name:"Close middle pane"}).click();await middle.waitFor({state:"detached"});await trigger.and(page.locator(":focus")).waitFor();await tab("Research").waitFor();
  // Asked for before any verse is chosen, the first verse in view is chosen.
  await page.goto(base+"/read/2-kings/17");assert.equal(await middle.count(),0);await view("Map");await middle.waitFor();assert.equal(await verse(1).getAttribute("aria-pressed"),"true");assert(await fits());
  assert.deepEqual(faults,[]);await context.close();console.log("1440 view menu, middle pane, both widths, map, timeline, second passage, narrow, close PASS");
 }
}finally{await browser?.close();if(server.exitCode===null){server.kill();await once(server,"exit").catch(()=>{});}}

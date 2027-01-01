// Disposable loopback fixture, actual research inventory, no hosted data.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import {join} from "node:path";
import {gzipSync} from "node:zlib";
import {selectMenuValue} from "./select-menu-test-helper.mjs";
import bundled from "@sparticuz/chromium";
import {chromium} from "playwright-core";
const output=process.argv[2];assert(output);
const detailFixture=process.argv.includes("--detail-fixture");
const api=createServer((req,res)=>{const name=new URL(req.url,"http://localhost").pathname.split("/").at(-1);res.writeHead(name==="user"?401:200,{"content-type":"application/json"});res.end(name==="user"?JSON.stringify({message:"Not signed in"}):"[]");});
api.listen(4582,"127.0.0.1");await once(api,"listening");
const base="http://127.0.0.1:4581";
const server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p","4581"],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:4582",NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture",DRASHX_PROJECT_TIMELINES_ENABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0"},stdio:"inherit"});
let browser;
try{
 let ready=false;for(let i=0;i<100&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(3000)})).ok;}catch{}if(!ready)await sleep(120);}assert(ready);
 // Budget the actual server HTML including serialized RSC payload. More
 // inventory batches must not silently grow it back into a multi-MB page.
 const html=await (await fetch(base+"/research/timeline")).text(),raw=Buffer.byteLength(html),gzip=gzipSync(html).length;
 assert(raw<=1750000&&gzip<=235000,`timeline payload budget: ${raw} raw, ${gzip} gzip`);
 assert((html.match(/data-timeline-card/g)||[]).length<=80,"bounded initial cards, including before/undated events");
 console.log("Timeline initial response:",raw,"raw,",gzip,"gzip PASS");
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const [width,theme] of [[320,"light"],[390,"dark"],[768,"light"],[1280,"light"]]){
  const context=await browser.newContext({viewport:{width,height:850},hasTouch:width<768,isMobile:width<640,colorScheme:theme,reducedMotion:"reduce",serviceWorkers:"block"});
  await context.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  const page=await context.newPage();page.setDefaultTimeout(15000);const faults=[];page.on("pageerror",e=>faults.push(e.message));
  await page.goto(base+"/research/timeline");
  const line=page.getByRole("region",{name:"Biblical timeline"});await line.waitFor();
  assert.equal(await line.getByRole("button",{name:"By date",exact:true}).count(),0);
  assert.equal(await line.getByText("Selected dates, not a full chronology.").count(),0);
  assert.equal(await line.getByRole("button",{name:"Scripture sequence",exact:true}).count(),0);
  const ordered=line.getByRole("list",{name:"Events by date"}),years=await ordered.locator(":scope > li").evaluateAll(items=>items.map(el=>Number(el.dataset.startYear)));
  assert(years.length===64&&years.every((year,i)=>Number.isFinite(year)&&(i===0||year>=years[i-1])),"dates in chronological order");
  const target=line.locator("li[data-timeline-event]").filter({has:page.getByRole("heading",{name:"Birth of Enoch",exact:true})});await target.waitFor();
  const layout=async(rtl=false)=>{
   const d=await target.locator("[data-timeline-date]").boundingBox(),m=await target.locator("[data-event-kind]").boundingBox(),c=await target.locator("[data-timeline-card]").boundingBox();
   assert(d&&m&&c&&(rtl?(c.x+c.width<=m.x+2&&m.x+m.width<=d.x+2):(d.x+d.width<=m.x+2&&m.x+m.width<=c.x+2)),"date, marker, card occupy separate logical columns");
   assert.equal(await target.locator("[data-event-kind]").getAttribute("data-event-kind"),"birth");
  };
  await layout();
  const summary=target.locator("[data-timeline-summary]");assert(await summary.isVisible());
  const qualifications=target.locator("[data-timeline-qualifications]");assert.equal(await qualifications.innerText(),"Traditional date · Jewish");
  assert(await qualifications.evaluate(el=>{const s=getComputedStyle(el);return s.backgroundColor==="rgba(0, 0, 0, 0)"&&s.borderTopWidth==="0px"&&s.borderTopLeftRadius==="0px";}),"qualifications are plain text, not pills");
  assert(await summary.evaluate(el=>{const s=getComputedStyle(el);return s.whiteSpace==="nowrap"&&s.overflow==="hidden"&&s.textOverflow==="ellipsis"&&el.textContent.trim().length>0;}),"one visible line, full text available");
  await page.evaluate(()=>document.documentElement.dir="rtl");await layout(true);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.evaluate(()=>document.documentElement.dir="ltr");
  const filter=line.getByRole("button",{name:/^Filter timeline/});await filter.click();
  const filterDialog=page.getByRole("dialog",{name:"Filter"});await filterDialog.waitFor();
  const category=filterDialog.getByRole("group",{name:"Event type",exact:true});
  assert(await category.getByRole("button").count()>2,"only categories that have events");
  const belief=filterDialog.getByRole("switch",{name:"Matters of belief"});
  const gap=await belief.evaluate(input=>{const label=input.closest("label"),text=label.firstElementChild.getBoundingClientRect(),track=label.lastElementChild.getBoundingClientRect();return track.x-text.right;});
  assert(gap>=0&&gap<=16,`label/switch gap ${gap}px`);await page.keyboard.press("Escape");await filterDialog.waitFor({state:"detached"});
  if(detailFixture){
   const action=target.getByRole("button",{name:"Birth of Enoch",exact:true});
   assert.equal(await target.locator("[data-timeline-long-description]").count(),0);
   await action.click();
   const detail=target.locator("[data-timeline-long-description]");await detail.waitFor();
   assert.equal(await detail.innerText(),"Synthetic fixture detail: a unique manuscript term.");
   await action.click();assert.equal(await detail.count(),0);
   const lookup=line.getByRole("searchbox",{name:"Find an event or year"});
   await lookup.fill("unique manuscript term");await lookup.press("Enter");
   await line.locator("[data-timeline-event]").first().waitFor();assert.equal(await line.locator("[data-timeline-event]").count(),1);
   await lookup.fill("");await lookup.press("Enter");
  }
  // Dates are separate from calendar. Counts concern the complete filtered
  // inventory, not just the mounted page. Named events remain searchable.
  const traditional=line.locator("#event-birth-of-david"),historical=line.locator("#event-birth-of-david-historical");
  const lookup=line.getByRole("searchbox",{name:"Find an event or year"}),ask=async text=>{await lookup.fill(text);await lookup.press("Enter");await page.waitForFunction(()=>!document.querySelector("section[aria-label='Biblical timeline'][aria-busy]"));};
  const total=async()=>Number((await line.locator(":scope > p[role=status]").innerText()).split(" ")[0]);
  const chooseDates=async value=>{await filter.click();await filterDialog.waitFor();await selectMenuValue(filterDialog.getByRole("combobox",{name:"Dates",exact:true}),value);await page.keyboard.press("Escape");await filterDialog.waitFor({state:"detached"});};
  const bothCount=await total();assert(bothCount>1000);
  await chooseDates("jewish");assert.equal(await total(),bothCount-21);
  await ask("Birth of David");assert.equal(await historical.count(),0);assert.equal(await traditional.count(),1);assert.equal(await traditional.locator("[data-timeline-qualifications]").innerText(),"Jewish tradition");
  assert.equal(await filter.getAttribute("aria-label"),"Filter timeline, 1 on");
  await traditional.getByRole("button",{name:"Birth of David",exact:true}).click();
  await traditional.getByRole("button",{name:/Another date:/}).click();
  await page.waitForFunction(()=>document.activeElement?.id==="event-birth-of-david-historical");
  assert.equal(await historical.count(),1);assert.equal(await historical.locator("[data-timeline-qualifications]").innerText(),"Historical");assert.equal(await filter.getAttribute("aria-label"),"Filter timeline");
  await chooseDates("historical");assert.equal(await total(),bothCount-21);
  await ask("Birth of David");assert.equal(await traditional.count(),0);assert.equal(await historical.count(),1);
  await ask("The Exodus");assert.equal(await line.locator("#event-the-exodus").count(),1);
  await ask("Bava ben Buta and Herod");assert.equal(await line.locator("#event-bava-ben-buta-and-herod").count(),1);
  await ask("");await chooseDates("both");assert.equal(await total(),bothCount);assert.equal(await line.getByRole("region",{name:"Before creation"}).count(),1);
  // Paging keeps a bounded card tree, exact order and keyboard focus.
  const range=line.locator("[data-timeline-range=top]"),initialIds=await ordered.locator(":scope > li").evaluateAll(els=>els.map(e=>e.id));
  await line.getByRole("navigation",{name:"Timeline dates",exact:true}).getByRole("button",{name:"Later"}).click();
  await page.waitForFunction(()=>document.activeElement?.matches("li[data-timeline-event]"));
  assert.match(await range.innerText(),/^Dates 65–128 of /);
  assert.equal(await ordered.locator(":scope > li").count(),64);
  assert(!(await ordered.locator(":scope > li").evaluateAll(els=>els.map(e=>e.id))).some(id=>initialIds.includes(id)));
  await line.getByRole("navigation",{name:"Timeline dates",exact:true}).getByRole("button",{name:"Earlier"}).click();
  assert.deepEqual(await ordered.locator(":scope > li").evaluateAll(els=>els.map(e=>e.id)),initialIds);
  await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight/3));await page.waitForTimeout(150);
  const sticky=await page.evaluate(()=>{
   const bar=document.querySelector("[data-timeline-bar]"),r=bar.getBoundingClientRect(),track=document.querySelector("ol[data-timeline-track]"),left=track.getBoundingClientRect().left,
    offset=parseFloat(getComputedStyle(track,"::before").insetInlineStart),x=left+offset,y=r.top+3;
   return {scroll:scrollY,barTop:r.top,bg:getComputedStyle(bar).backgroundColor,covered:bar.contains(document.elementFromPoint(x,y)),x,barLeft:r.left,barRight:r.right};
  });assert(sticky.scroll>1000&&sticky.covered&&sticky.x>=sticky.barLeft&&sticky.x<=sticky.barRight&&sticky.bg!=="rgba(0, 0, 0, 0)",`sticky header covers rail: ${JSON.stringify(sticky)}`);
  await page.screenshot({path:join(output,`sticky-${width}.png`)});
  const search=line.getByRole("searchbox",{name:"Find an event or year"});await search.fill("Death of Sarah");await search.press("Enter");
  const sarah=line.locator("li[data-timeline-event]").filter({has:page.getByRole("heading",{name:"Death of Sarah",exact:true})});await sarah.waitFor();
  assert.equal(await sarah.locator("[data-event-kind]").getAttribute("data-event-kind"),"death");
  const row=sarah.getByRole("button",{name:"Death of Sarah",exact:true});await row.focus();await row.press("Enter");
  assert.equal(await row.getAttribute("aria-expanded"),"true");assert.match(await sarah.locator("[data-timeline-long-description]").innerText(),/Machpelah/);assert.equal(await sarah.getByRole("link",{name:"Genesis 23:1"}).count(),0);
  const source=sarah.getByRole("button",{name:"Sources for Death of Sarah",exact:true});await source.focus();await source.press("Enter");
  const sources=page.getByRole("dialog",{name:"Sources"});await sources.waitFor();
  assert.deepEqual(await sources.getByRole("link").allInnerTexts(),["Genesis 23:1","Genesis 17:17","Genesis 23:2","Genesis 23:16","Genesis 23:19"]);
  await page.keyboard.press("Escape");await sources.waitFor({state:"detached"});await page.waitForFunction(()=>document.activeElement?.getAttribute("aria-label")==="Sources for Death of Sarah");
  const add=sarah.getByRole("button",{name:"Add Death of Sarah to project",exact:true});const b=await add.boundingBox();assert(b&&b.width>=44&&b.height>=44);
  await add.click();const signIn=page.getByRole("dialog");await signIn.getByRole("link",{name:"Sign in"}).waitFor();await page.keyboard.press("Escape");
  await search.fill("Bava ben Buta and Herod");await search.press("Enter");
  const bava=line.locator("li[data-timeline-event]").filter({has:page.getByRole("heading",{name:"Bava ben Buta and Herod",exact:true})});await bava.waitFor();
  assert.equal(await line.getByRole("heading",{name:"Date unknown",exact:true}).count(),0);assert.equal(await bava.locator("[data-timeline-date]").innerText(),"Unknown");assert(await bava.locator("[data-timeline-long-description]").count()===0);
  await bava.getByRole("button",{name:"Bava ben Buta and Herod",exact:true}).click();const bavaDetail=await bava.locator("[data-timeline-long-description]").innerText();assert.match(bavaDetail,/prickly garland/);assert.match(bavaDetail,/Rashi as animal hide placed around his eyes/);assert.match(bavaDetail,/One day Herod/);assert.match(bavaDetail,/rebuilding the Temple/);assert.doesNotMatch(bavaDetail,/daily|crown of thorns/i);assert.equal(await bava.locator("[data-timeline-period]").innerText(),"Between 37 BCE and 20 BCE");
  await bava.getByRole("button",{name:"Sources for Bava ben Buta and Herod"}).click();
  await sources.waitFor();assert.match(await sources.innerText(),/CC BY-SA/);
  assert.equal(decodeURI(await sources.getByRole("link",{name:/Babylonian Talmud, Bava Batra 3b/}).getAttribute("href")),"https://he.wikisource.org/wiki/בבא_בתרא_ג_ב");
  assert.equal(decodeURI(await sources.getByRole("link",{name:/Babylonian Talmud, Bava Batra 4a/}).getAttribute("href")),"https://he.wikisource.org/wiki/בבא_בתרא_ד_א");
  assert.equal(decodeURIComponent(await sources.getByRole("link",{name:/Rashi, Commentary on Bava Batra 4a/}).getAttribute("href")),'https://he.wikisource.org/wiki/רש"י_על_הש"ס/בבא_בתרא/פרק_א');
  for(const name of ["Deuteronomy 17:15","Ecclesiastes 10:20","Exodus 22:27"]){assert.equal(await sources.getByRole("link",{name,exact:true}).count(),1);assert.equal(await bava.getByRole("link",{name,exact:true}).count(),0);}
  await page.keyboard.press("Escape");await sources.waitFor({state:"detached"});
  await search.fill("The flood ends");await search.press("Enter");
  const flood=line.locator("li[data-timeline-event]").filter({has:page.getByRole("heading",{name:"The flood ends",exact:true})});
  await flood.waitFor();assert.equal(await flood.locator("[data-timeline-long-description]").count(),0);
  await flood.getByRole("button",{name:"The flood ends",exact:true}).click();
  assert.match(await flood.locator("[data-timeline-long-description]").innerText(),/rainbow/);
  await flood.getByRole("button",{name:"Sources for The flood ends"}).click();await sources.waitFor();assert(await sources.getByRole("link",{name:/Genesis/}).count()>0);
  await page.keyboard.press("Escape");await sources.waitFor({state:"detached"});
  // Each newly expanded tradition displays the reviewed description only on expansion.
  for(const [id,title,detail,sourcePattern] of [
   ["event-acacian-schism","Rome and Constantinople divide",/emperor Zeno/,/Ayer/],
   ["event-karbala","Husayn is killed at Karbala",/Husayn, Ali’s son/,/Nicholson|Muir/],
   ["event-abinadi-killed","Abinadi is put to death",/Abinadi warns/,/Mosiah/],
   ["event-act-of-supremacy","England’s church leaves Rome",/Henry had already/,/Smith/]
  ]){
   await search.fill(title);await search.press("Enter");const event=line.locator("#"+id);await event.waitFor();
   assert.equal(await event.locator("[data-timeline-long-description]").count(),0);
   await event.getByRole("button",{name:title,exact:true}).click();
   assert.match(await event.locator("[data-timeline-long-description]").innerText(),detail);
   await event.getByRole("button",{name:`Sources for ${title}`,exact:true}).click();await sources.waitFor();
   assert.match(await sources.innerText(),sourcePattern);
   await page.keyboard.press("Escape");await sources.waitFor({state:"detached"});
  }
  await search.fill("Saladin takes Jerusalem");await search.press("Enter");
  const saladin=line.locator("#event-saladin-takes-jerusalem");await saladin.waitFor();
  await saladin.getByRole("button",{name:"Saladin takes Jerusalem",exact:true}).click();
  await saladin.getByRole("button",{name:"Sources for Saladin takes Jerusalem"}).waitFor();
  assert.equal(await saladin.locator("[data-timeline-long-description]").count(),0,"unsubstantiated longer details remain withheld");
  await search.fill("70 CE");await search.press("Enter");await line.getByText("Closest to 70 CE: Destruction of the Second Temple, 70 CE",{exact:true}).waitFor();
  await page.waitForFunction(()=>document.activeElement?.matches("li[aria-current]"));assert.equal(await ordered.locator(":scope > li").count(),64);
  await page.goto(base+"/research/timeline#event-lds-smoot-hearings-end");
  await page.waitForFunction(()=>document.activeElement?.id==="event-lds-smoot-hearings-end");
  assert(await line.locator("#event-lds-smoot-hearings-end").getByRole("button",{name:"Senator Smoot keeps his seat"}).count());
  assert((await ordered.locator(":scope > li").count())<=64);
  // The old shared hash must not re-jump or erase a newer search when
  // switching from the timeline to the map and back.
  if(width===390){
   await page.goto(base+"/research/maps-timelines?view=timeline#event-lds-smoot-hearings-end");
   await page.waitForFunction(()=>document.activeElement?.id==="event-lds-smoot-hearings-end");
   await ask("Fall of Samaria");await line.locator("#timeline-samaria").getByRole("heading",{name:"Fall of Samaria"}).waitFor();
   await page.getByRole("button",{name:"Maps",exact:true}).click();await page.getByRole("button",{name:"Timelines",exact:true}).click();
   assert.equal(await lookup.inputValue(),"Fall of Samaria");await line.locator("#timeline-samaria").getByRole("heading",{name:"Fall of Samaria"}).waitFor();
  }
  await page.goto(base+"/research/timeline");await page.reload();await target.scrollIntoViewIfNeeded();
  await page.screenshot({path:join(output,`timeline-${width}.png`)});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(faults,[]);
  await context.close();console.log(width,theme,"chronological ordering, distinct date/marker/card, one-line summary, RTL, adjacent beliefs, sticky coverage, sources and add flow PASS");
 }
}finally{await browser?.close();server.kill();api.close();}

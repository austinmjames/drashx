// The Maps page opens on its first places and loads the rest behind them (AUS-370). Needs a running site at DRASHX_TEST_URL.
import assert from "node:assert/strict";
import {gzipSync} from "node:zlib";
import {chromium} from "playwright-core";
const base=process.env.DRASHX_TEST_URL||"http://127.0.0.1:3217",browser=await chromium.launch({executablePath:process.env.DRASHX_CHROMIUM_PATH||process.env.CHROMIUM_PATH||"/tmp/chromium",args:["--no-sandbox"]});
const api="**/api/research/map-places",all=await (await fetch(base+"/api/research/map-places")).json();
const far=all.places.filter(p=>p.id.startsWith("place:")&&p.locations.length).at(-1);
async function open(width,path="/research/maps",hold,stored){
 const c=await browser.newContext({viewport:{width,height:844},hasTouch:width<768}),page=await c.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.route("**/*",r=>new URL(r.request().url()).origin===base?r.fallback():r.abort());if(hold)await page.route(api,hold);if(stored)await c.addInitScript(value=>localStorage.setItem("drashx:map-draft",value),stored);
 await page.goto(base+path);return {c,page,errors,status:page.getByLabel("Map place list").getByRole("status"),find:async name=>{await page.getByRole("searchbox",{name:"Find a place"}).fill(name);await page.getByRole("searchbox",{name:"Find a place"}).press("Enter");}};
}
try{
 const html=await (await fetch(base+"/research/maps")).text(),size=gzipSync(html).length;
 assert(size<130_000,`the page is ${size} bytes compressed`);assert(!html.includes(far.id),"later places are not in the page");
 for(const width of [390,1280]){
  let release;const held=new Promise(done=>{release=done;});
  const {c,page,errors,status,find}=await open(width,"/research/maps",async route=>{await held;await route.continue();});
  await page.waitForTimeout(600);
  assert.match(await status.textContent(),/^\d{3} places$/,"the count is right before the rest arrive");const before=await status.textContent();
  assert.equal(await page.locator('[aria-label="Map place list"] ol li').count(),16);
  await find(far.name);assert.equal(await status.textContent(),"Loading places");
  release();await page.waitForFunction(()=>/^\d+ places?$/.test(document.querySelector('[aria-label="Map place list"] [role=status]').textContent));
  assert(await page.locator('[aria-label="Map place list"] ol li').count()>=1);
  await page.waitForFunction(()=>Number(document.querySelector("svg[data-zoom]").dataset.zoom)>1);
  await find("");await page.waitForFunction(text=>document.querySelector('[aria-label="Map place list"] [role=status]').textContent===text,before);
  await page.getByRole("navigation",{name:"Map result pages"}).getByRole("button",{name:"Next"}).click();assert.equal(await page.locator('[aria-label="Map place list"] ol li').count(),16);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);await c.close();
 }
 console.log("PASS first places at once, search while the rest load, paging");
 {let fail=true;const {c,page,status,find}=await open(390,"/research/maps",route=>fail?route.abort():route.continue());
  await page.getByText("Some places did not load.").waitFor();assert.equal(await page.locator('[aria-label="Map place list"] ol li').count(),16,"the first places stay usable");
  await find(far.name);assert.equal(await page.getByText("No places match").count(),0,"a missing list is not reported as no match");
  fail=false;await page.getByRole("button",{name:/Try again/}).click();await page.waitForFunction(()=>/^\d+ places?$/.test(document.querySelector('[aria-label="Map place list"] [role=status]').textContent));
  assert.equal(await page.getByText("Some places did not load.").count(),0);assert.match(await status.textContent(),/^\d+ place/);await c.close();}
 {const {c,page}=await open(1280,"/research/maps?place="+far.id.replace(":","-"),()=>{});
  await page.getByRole("region",{name:"Selected place"}).waitFor();assert(await page.locator(`g[data-marker]`).count()>0);await c.close();}
 console.log("PASS failed load with Try again, and a linked place before the rest arrive");
 if(process.env.DRASHX_PROJECT_MAPS_ENABLED==="1"){
  let release;const held=new Promise(done=>{release=done;});
  const stored=JSON.stringify([{id:"00000000-0000-4000-8000-000000000370",catalogId:far.id,modernId:far.locations[0].modernId}]);
  const {c,page}=await open(390,"/research/maps?place="+far.id.replace(":","-"),async route=>{await held;await route.continue();},stored);
  const detail=page.getByRole("region",{name:"Selected place"});await detail.waitFor();
  const add=detail.getByRole("button",{name:/^Add .* to your map$/}).first();await add.waitFor();
  assert(await add.isDisabled(),"adding must wait for the full catalog and original draft");
  assert.equal(await page.evaluate(()=>localStorage.getItem("drashx:map-draft")),stored);
  release();await page.waitForFunction(()=>document.querySelector('[aria-label="Added places"]')!==null);
  assert(await add.isEnabled());assert.equal(await add.getAttribute("aria-pressed"),"true");
  assert.equal(await page.evaluate(()=>localStorage.getItem("drashx:map-draft")),stored);
  await c.close(); console.log("PASS held draft stays intact and add waits for the full catalog");
 }
}finally{await browser.close();}

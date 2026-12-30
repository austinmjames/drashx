// AUS-280: local optimized production browser; public fixture only.
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
const port=4478,base=`http://127.0.0.1:${port}`,env={...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0"};
delete env.NEXT_PUBLIC_SUPABASE_URL;delete env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;delete env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const next=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env,stdio:"inherit"});let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(base+"/research/maps")).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const [width,scheme] of [[390,"light"],[1280,"dark"]]){
  const context=await browser.newContext({viewport:{width,height:850},isMobile:width<768,hasTouch:width<768,colorScheme:scheme});
  const page=await context.newPage();await page.addInitScript(()=>{const pending=sessionStorage.getItem("dx-test-map-next");if(pending){localStorage.setItem("drashx:map-view",pending);sessionStorage.removeItem("dx-test-map-next");}});const errors=[],requests=[];page.on("pageerror",e=>errors.push(e.message));page.on("request",r=>{if(r.url().includes("/maps/terrain/"))requests.push(r.url());});
  await page.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await page.goto(base+"/research/maps");const svg=page.locator("svg[data-zoom]");await svg.waitFor();
  assert.equal(await svg.getAttribute("data-zoom"),"1.00");assert.equal(requests.length,0);
  const setView=async(lat,lon,zoom,off=[])=>{
   await page.evaluate(({lat,lon,zoom,off})=>sessionStorage.setItem("dx-test-map-next",JSON.stringify({off,panel:false,at:{zoom,x:(lon+180)/360*800,y:(90-lat)/180*476.945}})),{lat,lon,zoom,off});
   await page.reload();await page.waitForFunction(({lat,lon,zoom})=>{const svg=document.querySelector("svg[data-zoom]"),z=Number(svg?.dataset.zoom),b=svg?.getAttribute("viewBox")?.split(" ").map(Number);return b&&z>1&&z>=zoom*.4&&z<=zoom*1.3&&Math.abs(b[0]+b[2]/2-(lon+180)/360*800)<2&&Math.abs(b[1]+b[3]/2-(90-lat)/180*476.945)<2;},{lat,lon,zoom},{polling:100});
  };
  const label=kind=>svg.locator(`[data-physical-kind="${kind}"]`);
  for(const [lat,lon,z,labelName] of [[35,24,8,"Mediterranean Sea"],[34,28,14,"Mediterranean Sea"],[40,13,32,"Apennines"],[37.8,12.5,64,""],[34,44,14,"Zagros Mountains"],[25,30,15,"Nile"],[31,35,42,""]]){
   await setView(lat,lon,z);
   const images=svg.locator("[data-regional-terrain] image");
   await images.first().waitFor({timeout:15000});
   const actual=await images.evaluateAll(async all=>Promise.all(all.map(async el=>{const r=await fetch(el.getAttribute("href"));const b=await r.blob();await createImageBitmap(b);return [r.ok,r.headers.get("cache-control"),b.size];})));
   assert(actual.every(([ok,cache,bytes])=>ok&&cache.includes("immutable")&&bytes>0&&bytes<80000),JSON.stringify(actual));
   assert(actual.length<=22);
   if(labelName&&z<40)assert(await label("water").count()>0&&await label("range").count()>0);
   const names=await svg.locator("[data-terrain-name]").evaluateAll(all=>all.map(e=>e.dataset.terrainName));
   if(labelName)assert(names.includes(labelName),`${width} ${lat},${lon}: ${labelName} missing: ${names}`);
   if(lat===31)assert(await svg.locator("[data-terrain] image").count()>0,"existing high-resolution detail remains");
   console.log(width,lat,lon,z,names.join(", "),actual.length,"tiles",await svg.locator("[data-map-scale]").getAttribute("data-map-scale"));
   if(process.env.DRASHX_MAP_SHOTS&&[14,64,32].includes(z))await svg.screenshot({timeout:60000,path:`${process.env.DRASHX_MAP_SHOTS}/${width}-${lat}-${lon}.png`});
  }
  await setView(40,13,32);
  const pins=await svg.locator("[data-marker]").count(),layers=page.getByRole("button",{name:"Layers",exact:true}),menu=page.getByRole("group",{name:"Layers"});
  await layers.click();await menu.waitFor();
  const toggle=async name=>{await menu.getByRole("switch",{name,exact:true}).focus();await page.keyboard.press("Space");};
  await toggle("Terrain");assert.equal(await svg.locator("[data-regional-terrain]").count(),0);assert(await label("water").count()>0);
  await toggle("Mountains");assert.equal(await label("peak").count()+await label("range").count(),0);assert(await label("water").count()>0);
  await toggle("Water names");assert.equal(await label("water").count(),0);
  await toggle("Mountains");assert(await label("range").count()>0);assert.equal(await label("water").count(),0);
  await toggle("Terrain");await svg.locator("[data-regional-terrain] image").first().waitFor();
  assert.equal(await svg.locator("[data-marker]").count(),pins);
  await page.keyboard.press("Escape");
  await setView(45,-100,32);assert.equal(await svg.locator("[data-regional-terrain]").count(),0);
  assert.deepEqual(errors,[]);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await context.close();
 }
 console.log("AUS-280 optimized map browser checks passed");
}finally{await browser?.close();next.kill("SIGTERM");}

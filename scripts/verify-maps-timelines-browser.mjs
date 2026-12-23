// Optimized local Next tests against the actual licensed catalog, no hosted DB/API.
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
const port=Number(process.env.DRASHX_TEST_PORT||4401),base=`http://127.0.0.1:${port}`;
const env={...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0"};
delete env.NEXT_PUBLIC_SUPABASE_URL;delete env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;delete env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const next=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env,stdio:"inherit"});let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(base+"/research/maps-timelines")).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const [width,scheme] of [[320,"dark"],[390,"light"],[768,"dark"],[1280,"light"]]){
  const page=await browser.newPage({viewport:{width,height:850},isMobile:width<768,hasTouch:width<768,colorScheme:scheme});const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await page.goto(base+"/browse");await page.getByRole("link",{name:"Maps & timelines",exact:true}).click();
  await page.getByRole("heading",{name:"Biblical maps and timelines"}).waitFor();
  const svg=page.getByRole("img",{name:/Levant map of possible modern locations/});await svg.waitFor();
  assert(await svg.locator("path").count()>10);await page.getByText(/Major waters in this view: Dead Sea, Jordan, Sea of Galilee/).waitFor();assert(await svg.locator("g[data-marker]").count()>1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  const svgFill=await svg.locator("g").first().evaluate(g=>getComputedStyle(g).fill);assert.notEqual(svgFill,"rgb(0, 0, 0)");
  const input=page.getByRole("searchbox",{name:"Find a place"});await input.fill("Capernaum");await input.press("Enter");
  const placeList=page.getByRole("region",{name:"Map place list"});const choice=placeList.getByRole("button",{name:/^Capernaum /});await choice.waitFor();
  if(width<768)await choice.tap();else{await choice.focus();await choice.press("Enter");}const selected=page.getByRole("region",{name:"Selected place"});await selected.getByRole("heading",{name:"Capernaum"}).waitFor();
  await selected.getByText("Tell Hum",{exact:true}).waitFor();await selected.getByText("Khirbet Minyeh",{exact:true}).waitFor();
  assert.equal(await svg.locator("g[data-marker]").count(),2);assert.match(await selected.getByRole("link",{name:/View 16 verse references/}).getAttribute("href"),/\/research\/people-places\/place-/);
  const marker=svg.locator("g[data-marker]").first();await marker.locator("circle").last().click({force:true});assert.equal(await choice.getAttribute("aria-pressed"),"true");
  await input.fill("Bethlehem");await input.press("Enter");await placeList.getByRole("button",{name:/^Bethlehem /}).first().waitFor();assert.equal(await placeList.getByRole("button",{name:/^Bethlehem /}).count(),2);
  await placeList.getByRole("button",{name:/^Bethlehem .*No mapped point/}).click();await selected.getByText(/No eligible mapped coordinate/).waitFor();
  await page.getByRole("button",{name:"Mediterranean",exact:true}).click();await page.getByRole("img",{name:/Mediterranean map/}).waitFor();
  await page.getByRole("button",{name:"Timelines",exact:true}).click();await page.getByRole("heading",{name:"Fall of Samaria"}).waitFor();await page.getByText("c. 587 BCE–586 BCE",{exact:true}).waitFor();
  await page.getByRole("button",{name:"Roman",exact:true}).click();await page.getByRole("heading",{name:"Destruction of the Second Temple"}).waitFor();assert.equal(await page.getByRole("heading",{name:"Fall of Samaria"}).count(),0);
  const roman=page.getByRole("listitem").filter({has:page.getByRole("heading",{name:"Destruction of the Second Temple"})});assert.match(await roman.getByRole("link",{name:"Matthew 24:2"}).getAttribute("href"),/resume=0/);
  await roman.getByRole("button",{name:"Find on map"}).click();await selected.getByRole("heading",{name:"Jerusalem"}).waitFor();await selected.getByText("Old City of Jerusalem",{exact:true}).waitFor();assert.match(await selected.getByRole("link",{name:"Coordinate source"}).getAttribute("href"),/2585320642/);
  await page.getByRole("button",{name:"Timelines",exact:true}).click();await page.getByRole("button",{name:"Scripture sequence",exact:true}).click();await page.getByRole("heading",{name:"Patriarchs and matriarchs"}).waitFor();assert.equal(await page.getByRole("heading",{name:"Destruction of the Second Temple"}).count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
  await page.getByRole("button",{name:"Maps",exact:true}).click();await page.screenshot({path:`${process.env.DRASHX_MAP_SHOTS||"/tmp"}/drashx-map-${width}.png`,fullPage:false});
  console.log(`${width}px ${scheme}: actual map geometry, place namesakes, disputed points, source-linked coordinates, region and timeline controls, exact verse links, no overflow PASS`);await page.close();
 }
 const p=await browser.newPage({viewport:{width:1280,height:850}});await p.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());await p.goto(base+"/research/people-places/place-e8580642996e05d0e06de50b");await p.getByRole("link",{name:"View on map"}).click();await p.getByRole("region",{name:"Selected place"}).getByRole("heading",{name:"Jerusalem"}).waitFor();await p.goto(base+"/legal/attributions");await p.getByRole("heading",{name:"Maps and timelines"}).waitFor();
 console.log("Bidirectional entity/map navigation and public map attribution PASS");await p.close();
}finally{await browser?.close();if(next.exitCode===null){next.kill();await once(next,"exit").catch(()=>{});}}

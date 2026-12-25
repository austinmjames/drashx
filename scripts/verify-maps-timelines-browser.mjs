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
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:process.env.DRASHX_TEST_DISABLE_GPU==="1"?[...bundled.args.filter(arg=>!/^--(?:in-process-gpu|use-gl=|use-angle=|enable-unsafe-swiftshader)/.test(arg)),"--disable-gpu","--disable-software-rasterizer"]:bundled.args});
 for(const [width,scheme] of [[320,"dark"],[390,"light"],[768,"dark"],[1280,"light"]]){
  const page=await browser.newPage({viewport:{width,height:850},isMobile:width<768,hasTouch:width<768,colorScheme:scheme});const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await page.goto(base+"/research/resources");await page.getByRole("link",{name:/^Maps & timelines/}).last().click();
  await page.getByRole("heading",{name:"Biblical maps and timelines"}).waitFor();
  const svg=page.getByRole("img",{name:/Map of possible modern locations/});await svg.waitFor();
  assert(await svg.locator("path").count()>10);assert.equal(await svg.getAttribute("viewBox"),await svg.evaluate(el=>`0 0 ${el.getAttribute("width")} ${el.getAttribute("height")}`),"opens on the whole world");assert(await svg.locator("g[data-marker]").count()>1);
  const firstMarker=svg.locator("g[data-marker] circle").first();const markerWidth=await firstMarker.evaluate(el=>el.getBoundingClientRect().width);const originalView=await svg.getAttribute("viewBox"),zoomIn=page.getByRole("button",{name:"Zoom in",exact:true}),zoomOut=page.getByRole("button",{name:"Zoom out",exact:true}),fit=page.getByRole("button",{name:"World",exact:true}).last();
  assert(await zoomOut.isDisabled());await zoomIn.focus();await zoomIn.press("Enter");assert.notEqual(await svg.getAttribute("viewBox"),originalView);assert(Math.abs((await firstMarker.evaluate(el=>el.getBoundingClientRect().width))-markerWidth)<2);
  const zoomed=await svg.getAttribute("viewBox");await page.getByRole("button",{name:"Pan right",exact:true}).click();assert.notEqual(await svg.getAttribute("viewBox"),zoomed);
  for(let i=0;i<20&&!(await zoomIn.isDisabled());i++)await zoomIn.click();assert(await zoomIn.isDisabled());
  await fit.click();assert.equal(await svg.getAttribute("viewBox"),originalView);
  await svg.scrollIntoViewIfNeeded();const box=await svg.boundingBox();assert(box);
  if(width<768){const cdp=await page.context().newCDPSession(page),x=box.x+box.width/2,y=box.y+box.height/2;await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:x-15,y,id:1},{x:x+15,y,id:2}]});await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:x-40,y,id:1},{x:x+40,y,id:2}]});await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});await page.waitForFunction(v=>document.querySelector("svg[data-zoom]").getAttribute("viewBox")!==v,originalView);await fit.click();}
  else {await page.mouse.move(box.x+box.width/2,box.y+box.height/2);const scroll=await page.evaluate(()=>{window.addEventListener("wheel",e=>{document.body.dataset.wheelPrevented=String(e.defaultPrevented);},{once:true});return window.scrollY;});await page.mouse.wheel(0,300);await page.waitForTimeout(150);assert.equal(await page.locator("body").getAttribute("data-wheel-prevented"),"false");assert.equal(await svg.getAttribute("viewBox"),originalView);assert(await page.evaluate(()=>window.scrollY)>=scroll);await svg.scrollIntoViewIfNeeded();const nb=await svg.boundingBox();await page.mouse.move(nb.x+nb.width/2,nb.y+nb.height/2);await page.keyboard.down("Control");await page.mouse.wheel(0,-300);await page.keyboard.up("Control");await page.waitForFunction(v=>document.querySelector("svg[data-zoom]").getAttribute("viewBox")!==v,originalView);
   const wheelView=await svg.getAttribute("viewBox");await page.mouse.move(nb.x+nb.width/2,nb.y+nb.height/2);await page.mouse.down();await page.mouse.move(nb.x+nb.width/2-30,nb.y+nb.height/2,{steps:4});await page.mouse.up();assert.notEqual(await svg.getAttribute("viewBox"),wheelView);await fit.click();}
  assert.equal(await svg.getAttribute("viewBox"),originalView);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  const svgFill=await svg.locator("g[fill]").first().evaluate(g=>getComputedStyle(g).fill);assert.notEqual(svgFill,"rgb(0, 0, 0)");
  const input=page.getByRole("searchbox",{name:"Find a place"});await input.fill("Capernaum");await input.press("Enter");
  const placeList=page.getByRole("region",{name:"Map place list"});const choice=placeList.getByRole("button",{name:/^Capernaum /});await choice.waitFor();assert(Number(await svg.getAttribute("data-zoom"))>20,"search moves to the place");
  if(width<768)await choice.tap();else{await choice.focus();await choice.press("Enter");}const selected=page.getByRole("region",{name:"Selected place"});await selected.getByRole("heading",{name:"Capernaum"}).waitFor();
  await selected.getByText("Tell Hum",{exact:true}).waitFor();await selected.getByText("Khirbet Minyeh",{exact:true}).waitFor();
  assert.equal(await svg.locator("g[data-marker]").count(),2);assert.match(await selected.getByRole("link",{name:/View 16 verse references/}).getAttribute("href"),/\/research\/people-places\/place-/);
  const marker=svg.locator("g[data-marker]").first();await marker.locator("circle").last().click({force:true});assert.equal(await choice.getAttribute("aria-pressed"),"true");const oldMarker=await marker.locator("circle").last().boundingBox(),oldSvg=await svg.boundingBox();await zoomIn.click();const newMarker=await marker.locator("circle").last().boundingBox(),newSvg=await svg.boundingBox();assert(oldMarker&&newMarker&&oldSvg&&newSvg&&Math.abs((oldMarker.x-oldSvg.x)-(newMarker.x-newSvg.x))<2&&Math.abs((oldMarker.y-oldSvg.y)-(newMarker.y-newSvg.y))<2);await fit.click();
  await input.fill("Bethlehem");await input.press("Enter");await placeList.getByRole("button",{name:/^Bethlehem /}).first().waitFor();assert.equal(await placeList.getByRole("button",{name:/^Bethlehem /}).count(),2);
  await placeList.getByRole("button",{name:/^Bethlehem .*No mapped point/}).click();await selected.getByText(/No eligible mapped coordinate/).waitFor();
  await zoomIn.click();await page.getByRole("button",{name:"Levant",exact:true}).click();await page.getByText(/Major waters in this region: Dead Sea, Jordan, Sea of Galilee/).waitFor();assert(Number(await svg.getAttribute("data-zoom"))>5);await page.getByRole("button",{name:"World",exact:true}).last().click();assert.equal(await svg.getAttribute("data-zoom"),"1.00");
  await page.getByRole("button",{name:"Timelines",exact:true}).click();await page.getByRole("heading",{name:"Fall of Samaria"}).waitFor();await page.getByText("c. 587 BCE–586 BCE",{exact:true}).waitFor();
  await page.getByRole("button",{name:"Roman",exact:true}).click();await page.getByRole("heading",{name:"Destruction of the Second Temple"}).waitFor();assert.equal(await page.getByRole("heading",{name:"Fall of Samaria"}).count(),0);
  const roman=page.getByRole("listitem").filter({has:page.getByRole("heading",{name:"Destruction of the Second Temple"})});assert.match(await roman.getByRole("link",{name:"Matthew 24:2"}).getAttribute("href"),/resume=0/);
  await roman.getByRole("button",{name:"Find on map"}).click();await selected.getByRole("heading",{name:"Jerusalem"}).waitFor();await selected.getByText("Old City of Jerusalem",{exact:true}).waitFor();assert.match(await selected.getByRole("link",{name:"Coordinate source"}).getAttribute("href"),/2585320642/);
  await page.getByRole("button",{name:"Timelines",exact:true}).click();await page.getByRole("button",{name:"Scripture sequence",exact:true}).click();await page.getByRole("heading",{name:"Patriarchs and matriarchs"}).waitFor();assert.equal(await page.getByRole("heading",{name:"Destruction of the Second Temple"}).count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
  await page.getByRole("button",{name:"Maps",exact:true}).click();await page.screenshot({path:`${process.env.DRASHX_MAP_SHOTS||"/tmp"}/drashx-map-${width}.png`,fullPage:false});
  console.log(`${width}px ${scheme}: actual bounded zoom, touch pinch / intentional wheel, pan/reset, map geometry, place namesakes, disputed points, source-linked coordinates, region and timeline controls, exact verse links, no overflow PASS`);await page.close();
 }
 const p=await browser.newPage({viewport:{width:1280,height:850}});await p.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());await p.goto(base+"/research/people-places/place-e8580642996e05d0e06de50b");await p.getByRole("link",{name:"View on map"}).click();await p.getByRole("region",{name:"Selected place"}).getByRole("heading",{name:"Jerusalem"}).waitFor();await p.setViewportSize({width:800,height:850});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.emulateMedia({forcedColors:"active",reducedMotion:"reduce"});await p.getByRole("button",{name:"Zoom in",exact:true}).click();await p.getByRole("button",{name:"World",exact:true}).last().click();await p.goto(base+"/legal/attributions");await p.getByRole("heading",{name:"Maps and timelines"}).waitFor();
 console.log("Bidirectional entity/map navigation and public map attribution PASS");await p.close();
}finally{await browser?.close();if(next.exitCode===null){next.kill();await once(next,"exit").catch(()=>{});}}

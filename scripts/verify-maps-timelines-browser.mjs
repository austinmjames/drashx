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
  const page=await browser.newPage({viewport:{width,height:850},isMobile:width<768,hasTouch:width<768,colorScheme:scheme});const errors=[];let terrainRequests=0;page.on("request",r=>{if(r.url().includes("/maps/terrain/"))terrainRequests++;});page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await page.goto(base+"/research/resources");await page.getByRole("link",{name:/^Maps & timelines/}).last().click();
  await page.getByRole("heading",{name:"Maps and timelines"}).waitFor();
  const svg=page.getByRole("application",{name:/Map of possible modern locations/});await svg.waitFor();
  assert(await svg.locator("path").count()>10);assert.equal(await svg.getAttribute("data-zoom"),"1.00","opens on the whole world");assert(await svg.locator("g[data-marker]").count()>1);
  // The map takes the room there is (#724): beside its panel on a computer, across the page on a phone.
  const frame=await svg.boundingBox();if(width>=1024){
   assert(frame.width>width*.55&&frame.height>850*.6,"a large map");const list=page.locator("#map-places");assert(await list.evaluate(el=>el.scrollHeight>el.clientHeight&&getComputedStyle(el).overflowY==="auto"),"the list scrolls beside the map");
   const hide=page.getByRole("button",{name:"Hide places"}),hit=await hide.boundingBox();assert(hit.width>=44&&hit.height>=44);await hide.press("Enter");assert.equal(await page.getByRole("searchbox",{name:"Find a place"}).isVisible(),false);
   await page.waitForFunction(old=>document.querySelector("svg[data-zoom]").getBoundingClientRect().width>old+250,frame.width);const show=page.getByRole("button",{name:"Show places"});assert.equal(await show.evaluate(el=>el===document.activeElement),true);await show.press("Enter");await page.getByRole("searchbox",{name:"Find a place"}).waitFor();
   await page.waitForFunction(old=>Math.abs(document.querySelector("svg[data-zoom]").getBoundingClientRect().width-old)<2,frame.width);
  }else{assert(frame.width>width-60&&frame.height>frame.width*.6);assert.equal(await page.getByRole("button",{name:/^(Hide|Show) places/}).count(),0);}
  // Double text size: the title stays readable, the map keeps most of a computer page, nothing runs off the side.
  await page.evaluate(()=>{document.documentElement.style.fontSize="200%";});await page.waitForTimeout(150);
  const large=await page.evaluate(()=>({over:document.documentElement.scrollWidth>innerWidth,title:document.querySelector("main h1").getBoundingClientRect().width,map:document.querySelector("svg[data-zoom]").getBoundingClientRect().width,page:document.querySelector("main").getBoundingClientRect().width}));
  assert(!large.over&&large.title>150&&(width<1024||large.map>large.page*.5),JSON.stringify(large));await page.evaluate(()=>{document.documentElement.style.fontSize="";});await page.waitForFunction(old=>Math.abs(document.querySelector("svg[data-zoom]").getBoundingClientRect().width-old)<2,frame.width);
  const early=terrainRequests;const firstMarker=svg.locator("g[data-marker] circle").first();const markerWidth=await firstMarker.evaluate(el=>el.getBoundingClientRect().width);const originalView=await svg.getAttribute("viewBox"),key=async k=>{await svg.focus();await page.keyboard.press(k);},fit=()=>key("0"),moved=v=>page.waitForFunction(old=>document.querySelector("svg[data-zoom]").getAttribute("viewBox")!==old,v);
  assert.equal(await page.getByRole("button",{name:/^(Zoom|Pan|World|Levant)/}).count(),0,"no map buttons");
  await key("+");await moved(originalView);assert(Math.abs((await firstMarker.evaluate(el=>el.getBoundingClientRect().width))-markerWidth)<2);
  const zoomed=await svg.getAttribute("viewBox");await key("ArrowRight");await moved(zoomed);
  await fit();assert.equal(await svg.getAttribute("viewBox"),originalView);
  await svg.locator("g[data-marker]").first().locator("circle").last().click({force:true});await moved(originalView);assert(Number(await svg.getAttribute("data-zoom"))>1.5);assert.equal(await page.getByRole("region",{name:"Selected place"}).count(),0,"a pile spreads before a place opens");await fit();
  await svg.scrollIntoViewIfNeeded();const box=await svg.boundingBox();assert(box);
  if(width<768){const cdp=await page.context().newCDPSession(page),x=box.x+box.width/2,y=box.y+box.height/2;await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:x-15,y,id:1},{x:x+15,y,id:2}]});await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:x-40,y,id:1},{x:x+40,y,id:2}]});await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});await page.waitForFunction(v=>document.querySelector("svg[data-zoom]").getAttribute("viewBox")!==v,originalView);await fit();}
  else {await page.mouse.move(box.x+box.width/2,box.y+box.height/2);const scroll=await page.evaluate(()=>{window.addEventListener("wheel",e=>{document.body.dataset.wheelPrevented=String(e.defaultPrevented);},{once:true});return window.scrollY;});for(let i=0;i<30;i++)await page.mouse.wheel(0,100);assert.equal(await svg.getAttribute("data-zoom"),"1.00");await page.evaluate(()=>window.addEventListener("wheel",e=>{document.body.dataset.wheelPrevented=String(e.defaultPrevented);},{once:true}));await page.mouse.wheel(0,300);await page.waitForTimeout(150);assert.equal(await page.locator("body").getAttribute("data-wheel-prevented"),"false");await fit();assert(await page.evaluate(()=>window.scrollY)>=scroll);await svg.scrollIntoViewIfNeeded();const nb=await svg.boundingBox();await page.mouse.move(nb.x+nb.width/2,nb.y+nb.height/2);await page.mouse.wheel(0,-300);await page.waitForFunction(v=>document.querySelector("svg[data-zoom]").getAttribute("viewBox")!==v,originalView);
   const wheelView=await svg.getAttribute("viewBox");await page.mouse.move(nb.x+nb.width/2,nb.y+nb.height/2);await page.mouse.down();await page.mouse.move(nb.x+nb.width/2-30,nb.y+nb.height/2,{steps:4});await page.mouse.up();assert.notEqual(await svg.getAttribute("viewBox"),wheelView);await fit();}
  assert.equal(await svg.getAttribute("viewBox"),originalView);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  const svgFill=await svg.locator("g[fill]").first().evaluate(g=>getComputedStyle(g).fill);assert.notEqual(svgFill,"rgb(0, 0, 0)");
  const input=page.getByRole("searchbox",{name:"Find a place"});await input.fill("Capernaum");await input.press("Enter");
  const placeList=page.getByRole("region",{name:"Map place list"});const choice=placeList.getByRole("button",{name:/^Capernaum /});await choice.waitFor();assert(Number(await svg.getAttribute("data-zoom"))>20,"search moves to the place");
  // Measured terrain (#716): nothing downloaded before now; pictures, names and distance appear; one button hides them.
  assert.equal(early,0,"no terrain for the world view");await svg.locator("[data-terrain] image").first().waitFor();assert(await svg.locator("[data-terrain-name]").count()>0);
  const loaded=await svg.locator("[data-terrain] image").evaluateAll(async all=>Promise.all(all.map(async el=>{const r=await fetch(el.getAttribute("href"));return r.ok&&r.headers.get("cache-control")?.includes("immutable");})));assert(loaded.length&&loaded.every(Boolean),"every picture exists and is kept");
  await page.getByText(/shorelines are modern, .*approximate modern drainage traced from those heights, not ancient routes\. Area names have no exact borders/).waitFor();const layers=page.getByRole("button",{name:"Layers",exact:true}),hit=await layers.boundingBox();assert(hit.width>=44&&hit.height>=44);
  // Each layer has its own switch (#724). Turning one off never drops a place.
  const pins=await svg.locator("g[data-marker]").count(),menu=page.getByRole("group",{name:"Layers"}),flip=async name=>{await menu.getByRole("switch",{name,exact:true}).focus();await page.keyboard.press("Space");};
  await layers.focus();await layers.press("Enter");await menu.waitFor();const sheet=await menu.boundingBox();assert(sheet.x>=0&&sheet.x+sheet.width<=width&&sheet.y>=0&&sheet.y+sheet.height<=850,"the menu stays on screen");if(process.env.DRASHX_MAP_SHOTS)await page.screenshot({path:`${process.env.DRASHX_MAP_SHOTS}/layers-${width}.png`});
  assert.deepEqual(await menu.getByRole("switch").evaluateAll(all=>all.map(el=>[el.closest("label").textContent.trim(),el.checked,el.closest("label").getBoundingClientRect().height>=44])),["Terrain","Place names","Regions","Mountains","Water names"].map(name=>[name,true,true]));
  assert(await svg.locator("[data-place-name=Capernaum]").count()>0);await flip("Place names");assert.equal(await svg.locator("[data-place-name]").count(),0);
  await flip("Terrain");assert.equal(await svg.locator("[data-terrain]").count(),0);assert(await svg.locator("[data-terrain-name]").count()>0,"names stay without terrain");
  for(const name of ["Regions","Mountains","Water names"])await flip(name);assert.equal(await svg.locator("[data-terrain-name]").count(),0);assert.equal(await svg.locator("g[data-marker]").count(),pins);
  // Choices and the place on the map are still there after a reload.
  await page.keyboard.press("Escape");await page.waitForTimeout(400);const left=await svg.getAttribute("viewBox");await page.reload();await page.waitForFunction(()=>Number(document.querySelector("svg[data-zoom]")?.getAttribute("data-zoom"))>20);
  const near=(a,b)=>a.split(" ").every((n,i)=>Math.abs(n-b.split(" ")[i])<.05);assert(near(left,await svg.getAttribute("viewBox")),"the same view");assert.equal(await svg.locator("[data-terrain],[data-terrain-name],[data-place-name]").count(),0);
  await layers.focus();await layers.press("Enter");for(const name of ["Terrain","Place names","Regions","Mountains","Water names"])await flip(name);await page.keyboard.press("Escape");await svg.locator("[data-terrain]").waitFor();
  // Full screen: the map takes the window, the page behind cannot be reached, and Escape goes back to the same button.
  const whole=page.getByRole("button",{name:"Full screen",exact:true});await whole.focus();await whole.press("Enter");const big=page.getByRole("dialog",{name:"Biblical map"});await big.waitFor();await page.waitForTimeout(150);
  const room=await svg.boundingBox();assert(room.width>=(width>=1024?width*.6:width-30)&&room.height>(width>=1024?800:350),JSON.stringify(room));assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth||[...document.querySelectorAll("header,nav")].some(el=>!el.closest("[inert]")&&!el.closest("[role=dialog]"))),false);
  if(process.env.DRASHX_MAP_SHOTS)await page.screenshot({path:`${process.env.DRASHX_MAP_SHOTS}/full-${width}.png`});
  await layers.focus();await layers.press("Enter");await menu.waitFor();await page.keyboard.press("Escape");await menu.waitFor({state:"hidden"});assert.equal(await big.count(),1,"Escape closes the menu first");
  await page.getByRole("button",{name:"Hide places"}).press("Enter");await page.waitForFunction(old=>document.querySelector("svg[data-zoom]").getBoundingClientRect().height*document.querySelector("svg[data-zoom]").getBoundingClientRect().width>old*1.2,room.width*room.height);await page.getByRole("button",{name:"Show places"}).press("Enter");
  await page.getByRole("button",{name:"Exit full screen"}).focus();await page.keyboard.press("Escape");await big.waitFor({state:"detached"});assert.equal(await whole.evaluate(el=>el===document.activeElement),true);assert.equal(await page.locator("[inert]").count(),0);
  await input.fill("Capernaum");await input.press("Enter");await choice.waitFor();
  const barAt=()=>svg.locator("[data-map-scale]").getAttribute("data-map-scale").then(Number),far=await barAt();for(let i=0;i<9;i++)await key("+");assert.equal(await svg.getAttribute("data-zoom"),"1200.00","closer where there is measured detail");assert(await barAt()<far/10);
  if(width<768)await choice.tap();else{await choice.focus();await choice.press("Enter");}const selected=page.getByRole("region",{name:"Selected place"});await selected.getByRole("heading",{name:"Capernaum"}).waitFor();
  await selected.getByText("Tell Hum",{exact:true}).waitFor();await selected.getByText("Khirbet Minyeh",{exact:true}).waitFor();
  assert.equal(await svg.locator("g[data-marker]").count(),2);assert.match(await selected.getByRole("link",{name:/View 16 verse references/}).getAttribute("href"),/\/research\/people-places\/place-/);
  const marker=svg.locator("g[data-marker]").first();await marker.locator("circle").last().click({force:true});assert.equal(await choice.getAttribute("aria-pressed"),"true");const oldMarker=await marker.locator("circle").last().boundingBox(),oldSvg=await svg.boundingBox();await key("+");const newMarker=await marker.locator("circle").last().boundingBox(),newSvg=await svg.boundingBox();assert(oldMarker&&newMarker&&oldSvg&&newSvg&&Math.abs((oldMarker.x-oldSvg.x)-(newMarker.x-newSvg.x))<2&&Math.abs((oldMarker.y-oldSvg.y)-(newMarker.y-newSvg.y))<2);await fit();
  await input.fill("Bethlehem");await input.press("Enter");await placeList.getByRole("button",{name:/^Bethlehem /}).first().waitFor();assert.equal(await placeList.getByRole("button",{name:/^Bethlehem /}).count(),2);
  await placeList.getByRole("button",{name:/^Bethlehem .*No mapped point/}).click();await selected.getByText(/No eligible mapped coordinate/).waitFor();
  await fit();assert.equal(await svg.getAttribute("viewBox"),originalView);
  await page.getByRole("button",{name:"Timelines",exact:true}).click();await page.getByRole("heading",{name:"Fall of Samaria"}).waitFor();await page.getByText("c. 587–586 BCE",{exact:true}).waitFor();
  // Search and jump (#695): words narrow the line, a year moves to the closest event and keeps the rest.
  const when=page.getByRole("searchbox",{name:"Find an event or year"}),line=page.getByRole("region",{name:"Biblical timeline"}),ask=async text=>{await when.fill(text);await when.press("Enter");};
  await ask("70 CE");await line.getByText("Closest to 70 CE: Destruction of the Second Temple, 70 CE",{exact:true}).waitFor();const here=line.locator("li[aria-current]");assert.equal(await here.count(),1);await page.waitForFunction(()=>document.activeElement?.matches("li[aria-current]"));const spot=await here.boundingBox();assert(spot.y>=0&&spot.y<850,"moved into view");assert(await page.getByRole("heading",{name:"Fall of Samaria"}).count());
  const pick=async(label,option)=>{await page.getByRole("combobox",{name:label}).click();await page.getByRole("option",{name:option}).click();};
  await pick("Calendar","Hebrew years");await line.getByText("3830–3831 AM",{exact:true}).waitFor();await line.getByText(/traditional dating can differ/).waitFor();await ask("3174");await line.getByText(/^Closest to 3174 AM: Fall of Jerusalem/).waitFor();await pick("Calendar","BCE / CE");
  await ask("zzz");await line.getByText(/^No events match/).waitFor();
  await when.fill("");assert.equal(await page.getByRole("combobox",{name:"Tradition"}).count(),1);assert.equal(await page.getByRole("heading",{name:"Battle of Badr"}).count(),1);
  {await pick("Tradition","Islamic");await line.getByText("8 events",{exact:true}).waitFor();assert.equal(await page.getByRole("heading",{name:"Fall of Samaria"}).count(),0);assert.equal(await line.getByText("Year not known",{exact:true}).count(),2);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if(process.env.DRASHX_MAP_SHOTS)await page.screenshot({path:`${process.env.DRASHX_MAP_SHOTS}/tradition-${width}.png`});await pick("Tradition","All traditions");}
  if(process.env.DRASHX_MAP_SHOTS){await ask("70 CE");await page.waitForTimeout(200);await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:`${process.env.DRASHX_MAP_SHOTS}/timeline-${width}.png`});}
  // The Jewish count of years and the time before creation.
  {
   const early=line.getByRole("region",{name:"Before creation"});assert.equal(await early.getByRole("listitem").count(),4);assert.equal(await early.getByText("Jewish theology",{exact:true}).count(),2);assert.equal(await early.getByText(/BCE|not known/).count(),0);
   await when.fill("");if(process.env.DRASHX_MAP_SHOTS)await page.screenshot({path:`${process.env.DRASHX_MAP_SHOTS}/before-${width}.png`,fullPage:false});
   await pick("Tradition","Jewish");await line.getByText("92 events",{exact:true}).waitFor();await pick("Calendar","Hebrew years");await ask("2448");await line.getByText(/^Closest to 2448 AM: The Exodus, 2448 AM/).waitFor();if(process.env.DRASHX_MAP_SHOTS){await page.waitForTimeout(200);await page.screenshot({path:`${process.env.DRASHX_MAP_SHOTS}/jewish-${width}.png`});}await pick("Calendar","BCE / CE");
   {await pick("Calendar","BCE / CE");await ask("165 BCE");await line.getByText("Closest to 165 BCE: The Temple is rededicated, c. 165 BCE",{exact:true}).waitFor();await pick("Tradition","All traditions");await line.getByRole("button",{name:"Another date: 67–68 CE"}).waitFor();await line.getByRole("button",{name:"Another date: c. 516 BCE"}).waitFor();if(process.env.DRASHX_MAP_SHOTS)await page.screenshot({path:`${process.env.DRASHX_MAP_SHOTS}/second-${width}.png`});}
   const other=line.getByRole("button",{name:"Another date: c. 587–586 BCE"});await when.fill("");await other.focus();await other.press("Enter");await page.waitForFunction(()=>document.activeElement?.matches("li[aria-current]")&&/Fall of Jerusalem/.test(document.activeElement.textContent));
   assert.equal(await page.getByRole("combobox",{name:"Tradition"}).textContent(),"All traditions");await line.getByRole("button",{name:"Another date: 424–423 BCE"}).waitFor();assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   if(process.env.DRASHX_MAP_SHOTS)await page.screenshot({path:`${process.env.DRASHX_MAP_SHOTS}/differs-${width}.png`});
  }
  await ask("roman temple");await page.getByRole("heading",{name:"Destruction of the Second Temple"}).waitFor();assert.equal(await page.getByRole("heading",{name:"Fall of Samaria"}).count(),0);
  const roman=page.getByRole("listitem").filter({has:page.getByRole("heading",{name:"Destruction of the Second Temple"})});assert.match(await roman.getByRole("link",{name:"Matthew 24:2"}).getAttribute("href"),/resume=0/);
  await roman.getByRole("button",{name:"Find on map"}).click();await selected.getByRole("heading",{name:"Jerusalem"}).waitFor();await selected.getByText("Old City of Jerusalem",{exact:true}).waitFor();assert.match(await selected.getByRole("link",{name:"Coordinate source"}).getAttribute("href"),/2585320642/);
  await page.getByRole("button",{name:"Timelines",exact:true}).click();await page.getByRole("button",{name:"Scripture sequence",exact:true}).click();await page.getByRole("heading",{name:"Patriarchs and matriarchs"}).waitFor();assert.equal(await page.getByRole("heading",{name:"Destruction of the Second Temple"}).count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
  await page.getByRole("button",{name:"Maps",exact:true}).click();await page.screenshot({path:`${process.env.DRASHX_MAP_SHOTS||"/tmp"}/drashx-map-${width}.png`,fullPage:false});
  console.log(`${width}px ${scheme}: actual bounded zoom, touch pinch / wheel, pan/reset, map geometry, place namesakes, disputed points, source-linked coordinates, timeline controls, exact verse links, no overflow PASS`);await page.close();
 }
 const p=await browser.newPage({viewport:{width:1280,height:850}});await p.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());await p.goto(base+"/research/people-places/place-e8580642996e05d0e06de50b");await p.getByRole("link",{name:"View on map"}).click();await p.getByRole("region",{name:"Selected place"}).getByRole("heading",{name:"Jerusalem"}).waitFor();await p.setViewportSize({width:800,height:850});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.emulateMedia({forcedColors:"active",reducedMotion:"reduce"});await p.goto(base+"/legal/attributions");await p.getByRole("heading",{name:"Maps and timelines"}).waitFor();
 console.log("Bidirectional entity/map navigation and public map attribution PASS");await p.close();
}finally{await browser?.close();if(next.exitCode===null){next.kill();await once(next,"exit").catch(()=>{});}}

// The text above the half-open phone sheet scrolls by touch, and the sheet stays open.
// Local Next build and the real catalog; no database. Usage: node scripts/verify-reader-above-sheet-browser.mjs   (DRASHX_SHOTS=folder for pictures)
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import {chromium} from "playwright-core";
const port=Number(process.env.DRASHX_TEST_PORT||4593),base=`http://127.0.0.1:${port}`,shots=process.env.DRASHX_SHOTS;
const env={...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0"};
for(const name of ["NEXT_PUBLIC_SUPABASE_URL","NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY","NEXT_PUBLIC_SUPABASE_ANON_KEY"])delete env[name];
const server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env,stdio:"inherit"});let browser;
try{
 let ready=false;for(let i=0;i<100&&!ready;i++){try{ready=(await fetch(base+"/read/genesis/1")).ok;}catch{}if(!ready)await sleep(100);}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const [width,height,scheme] of [[320,640,"dark"],[390,844,"light"]]){
  const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,colorScheme:scheme,serviceWorkers:"block"});await context.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  const page=await context.newPage(),faults=[];page.setDefaultTimeout(15000);page.on("pageerror",e=>faults.push(e.message));const touch=await context.newCDPSession(page);
  /** A finger on the glass, resting before it lifts. `Input.synthesizeScrollGesture` scrolls nothing in headless Chromium. */
  const swipe=async(y,by)=>{const send=(type,at)=>touch.send("Input.dispatchTouchEvent",{type,touchPoints:at===undefined?[]:[{x:width/2,y:at}]});
   await send("touchStart",y);for(let i=1;i<=12;i++){await send("touchMove",y+by*i/12);await sleep(16);}await sleep(80);await send("touchMove",y+by);await send("touchEnd");await sleep(350);};
  const verse=at=>page.locator(`[id="Gen.${at}-commentary-trigger"]`),top=at=>verse(at).evaluate(el=>Math.round(el.getBoundingClientRect().top)),sheet=page.getByRole("dialog",{name:"Commentary"}),handle=sheet.locator("[data-sheet-handle]"),back=sheet.getByRole("button",{name:"Back to reader"});
  const open=async at=>{await verse(at).tap();await sheet.waitFor();await sleep(350);};
  await page.goto(base+"/read/genesis/1");await verse("1.4").waitFor();await sleep(700);
  const foot=()=>page.evaluate(()=>getComputedStyle(document.body).paddingBottom),below=await foot();await open("1.4");const start=await top("1.4"),box=await sheet.boundingBox();assert(Math.abs(box.y-height*.42)<=2,"half of the phone: "+box.y);
  {const [card,row]=await page.evaluate(()=>[document.getElementById("Gen.1.4").getBoundingClientRect(),document.querySelector("[data-reader-sticky-header]").getBoundingClientRect()].map(({top,bottom})=>({top,bottom})));assert(card.top>=row.bottom-1,"the chapter row covers the chosen verse");assert(card.bottom<=box.y||card.top-row.bottom<=1,"the chosen verse is above the sheet");}
  if(shots)await page.screenshot({path:`${shots}/above-${width}-before.png`});
  await swipe(height*.38,-200);assert(start-await top("1.4")>150,"the text above the sheet scrolls");assert(await sheet.isVisible());assert.deepEqual(await sheet.boundingBox(),box,"the sheet stays where it is");
  if(shots)await page.screenshot({path:`${shots}/above-${width}-after.png`});
  // The whole sheet holds the text still, and half of it gives the same place back.
  const here=await top("1.8");await handle.tap();await sleep(400);await swipe(height*.6,-200);assert(Math.abs(await top("1.8")-here)<=1,"nothing moves under the whole sheet");await handle.tap();await sleep(400);assert(Math.abs(await top("1.8")-here)<=1,"half open again keeps the place");
  await swipe(height*.1,140);assert(await top("1.8")-here>80,"and it scrolls again");
  const left=await top("1.8");await back.tap();await sheet.waitFor({state:"hidden"});await sleep(300);assert(Math.abs(await top("1.8")-left)<=1,"closing stays where the reader got to");assert(await verse("1.4").evaluate(el=>el===document.activeElement));
  // Without scrolling, closing goes back to where the verse was tapped.
  await verse("1.9").tap({trial:true});await sleep(300);const before=await page.evaluate(()=>scrollY);await open("1.9");await back.tap();await sheet.waitFor({state:"hidden"});await sleep(300);assert(Math.abs(await page.evaluate(()=>scrollY)-before)<=1,"the place before the tap: "+before+" "+await page.evaluate(()=>scrollY));
  // On through the end of the chapter: the next one loads, and the address follows.
  await open("1.9");for(let i=0;i<60&&!page.url().endsWith("/genesis/2");i++)await swipe(height*.38,-280);assert(page.url().endsWith("/read/genesis/2"),"reading goes on into the next chapter");assert(await sheet.isVisible());
  const far=await page.evaluate(()=>scrollY);await handle.tap();await sleep(400);await back.tap();await sheet.waitFor({state:"hidden"});await sleep(400);assert(Math.abs(await page.evaluate(()=>scrollY)-far)<=1,"kept after the whole sheet");
  // The last verse of all still comes up above the sheet.
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.equal(await foot(),below,"no space is left behind");
  await page.goto(base+"/read/revelation/22");const last=page.locator('[id="Rev.22.21-commentary-trigger"]');await last.scrollIntoViewIfNeeded();await sleep(500);await last.tap();await sheet.waitFor();await sleep(300);await handle.tap();// The height used last was the whole phone.
  await sleep(400);const card=await last.evaluate(el=>{const box=el.closest("article").getBoundingClientRect();return [box.top-document.querySelector("[data-reader-sticky-header]").getBoundingClientRect().bottom,box.bottom].map(Math.round);});
  assert(card[1]<=height*.42||Math.abs(card[0])<=1,"the last verse is above the sheet: "+card+" "+await foot());
  assert.deepEqual(faults,[]);await context.close();console.log(width,scheme,"reader scrolls above the sheet, holds under it, keeps its place, next chapter, last verse PASS");
 }
}finally{await browser?.close();if(server.exitCode===null){server.kill();await once(server,"exit").catch(()=>{});}}

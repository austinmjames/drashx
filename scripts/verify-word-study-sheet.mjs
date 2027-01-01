// Test actual WordStudy UI against a built local app with synthetic lexical responses.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import {chromium} from "playwright-core";

const root=process.env.DRASHX_TEST_APP_DIR??process.cwd();
const apiPort=Number(process.env.DRASHX_TEST_API_PORT??"4567");
const port=process.env.DRASHX_TEST_PORT??"4569",base="http://127.0.0.1:"+port;
const api=createServer((req,res)=>res.writeHead(200,{"content-type":"application/json"}).end("[]"));
api.listen(apiPort,"127.0.0.1");await once(api,"listening");
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",port],{
 cwd:root,env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+apiPort,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},
 stdio:["ignore","inherit","inherit"]});
const token={position:0,surface:"בְּרֵאשִׁית",lemma:"רֵאשִׁית",root:"ראש",prefixes:null,suffixes:null,partOfSpeech:"Noun",gender:null,number:null,person:null,tenseOrStem:null,gloss:"Synthetic gloss",lexiconId:"H7225",morphCode:null};
const matches=Array.from({length:12},(_,i)=>({osisId:"Gen.1."+(i+1),book:"genesis",title:"Genesis",chapter:1,verse:i+1,original:"סינתטי",translation:"Synthetic match "+(i+1),translationTitle:"Synthetic fixture",lang:"he"}));
let browser;
try{
 let ready=false;
 for(let i=0;i<60&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(3000)})).ok;}catch{await sleep(200);}}
 assert(ready,"local app starts");
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 const cases=[{width:320,touch:true},{width:390,touch:true},{width:600,touch:false},{width:1280,touch:false}];
 for(const {width,touch} of cases){
  const sheet=width<768;
  const c=await browser.newContext({viewport:{width,height:844},hasTouch:touch,isMobile:touch,colorScheme:width===390?"dark":"light",serviceWorkers:"block"});
  await c.route("**/*",async r=>{
   const u=new URL(r.request().url());
   if(u.origin!==base)return r.abort();
   if(u.pathname.startsWith("/api/read/tokens/")){
    return r.fulfill({json:u.pathname.endsWith("/references")?{indexed:true,matches,next:null}:{tokens:[token]}});
   }
   return r.continue();
  });
  const page=await c.newPage();page.setDefaultTimeout(10000);const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.goto(base+"/read/genesis/1",{waitUntil:"domcontentloaded"});
  const word=page.locator("button[data-word-study]").first();
  const card=page.locator("[data-word-popover]");
  await word.waitFor();
  if(sheet&&!touch){
   await word.hover();await page.waitForTimeout(350);
   assert.equal(await card.count(),0,"narrow mouse hover must not open a sheet");
  }
  if(touch)await word.tap();
  else if(sheet)await word.click();
  else {await page.keyboard.press("Tab");await word.focus();await page.keyboard.press("ArrowDown");}
  await card.waitFor();await card.getByText("Synthetic gloss",{exact:true}).waitFor();
  await page.waitForTimeout(500);
  assert.equal(await word.getAttribute("aria-expanded"),"true","word sheet stays open after initial focus/tap");
  const refs=card.getByRole("tab",{name:"References",exact:true});
  if(touch)await refs.tap();else if(sheet){await refs.hover();await refs.click();}else{await refs.focus();await page.keyboard.press("Enter");}
  await card.getByText("Synthetic match 1",{exact:true}).waitFor();
  await page.waitForTimeout(350);
  assert.equal(await card.count(),1,"references does not close the word card");
  const original=card.getByRole("button",{name:"Original",exact:true});
  if(touch)await original.tap();else await original.click();
  assert.equal(await original.getAttribute("aria-pressed"),"true");
  assert.equal(await card.locator('[lang="he"][dir="rtl"]').count()>=1,true,"RTL reference text");
  const info=card.getByRole("tab",{name:"Info",exact:true});
  if(touch)await info.tap();else await info.click();
  await card.getByText("Synthetic gloss",{exact:true}).waitFor();
  if(sheet&&!touch){
    // A mouse move without a down event cannot start a drag.
    const handle=card.locator("[data-sheet-handle]");const bounds=await handle.boundingBox();
    assert(bounds);let scrollBounds=await card.getByRole("tablist").boundingBox();
    assert(scrollBounds);await page.mouse.move(scrollBounds.x+10,scrollBounds.y+10);
    await page.mouse.move(scrollBounds.x+10,scrollBounds.y+32);
    await page.waitForTimeout(400);
    assert.equal(await card.getAttribute("data-sheet-detent"),"medium");
    // Intentional drag from the handle still expands to the full detent.
    await page.mouse.move(bounds.x+bounds.width/2,bounds.y+8);
    await page.mouse.down();await page.mouse.move(bounds.x+bounds.width/2,bounds.y-200,{steps:10});await page.mouse.up();
    await page.waitForTimeout(400);assert.equal(await card.getAttribute("data-sheet-detent"),"full");
  }
  if(touch){
    await page.getByRole("heading",{name:"Genesis 1",exact:true}).filter({visible:true}).first().tap();
  }else{await page.keyboard.press("Escape");}
  await card.waitFor({state:"detached"});await page.waitForTimeout(350);
  assert.equal(await word.getAttribute("aria-expanded"),"false");
  if(!sheet){
    await word.hover();await card.waitFor();await page.mouse.move(2,2);await card.waitFor({state:"detached"});
  }
  assert.deepEqual(errors,[],"no page exceptions, particularly invalid pointer capture");
  console.log(width,touch?"touch":"mouse/keyboard","gesture and reference controls PASS");
  await c.close();
 }
}finally{await browser?.close();app.kill();api.close();}

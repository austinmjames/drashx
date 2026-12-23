// Real reader/word card with synthetic token API; no private data or corpus writes.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import {chromium} from "playwright-core";
const apiPort=Number(process.env.DRASHX_TEST_API_PORT||4610),port=process.env.DRASHX_TEST_PORT||4609,base="http://127.0.0.1:"+port;
const api=createServer((req,res)=>res.writeHead(200,{"content-type":"application/json"}).end("[]"));
api.listen(apiPort,"127.0.0.1");await once(api,"listening");
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+apiPort,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},stdio:"inherit"});
const verses=new Map();
for(const file of ["data/texts/tanakh/genesis.json","data/texts/nt/matthew.json"]){const data=JSON.parse(await readFile(file,"utf8"));for(const v of data.verses.filter(v=>v.chapter===1))verses.set(v.osisId,v.original);}
let browser;
try{
 let ready=false;for(let i=0;i<60&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(3000)})).ok;}catch{await sleep(200);}}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const [width,scheme] of [[320,"dark"],[390,"light"],[1280,"dark"]]){
  const page=await browser.newPage({viewport:{width,height:850},isMobile:width<768,hasTouch:width<768,colorScheme:scheme,reducedMotion:"reduce"});
  const requests=[];
  await page.route("**/api/read/tokens/*",async route=>{
   const id=decodeURIComponent(new URL(route.request().url()).pathname.split("/").at(-1));requests.push(id);
   const surface=verses.get(id);const words=surface?.trim().split(/\s+/u)??[];
   const tokens=words.map((word,position)=>({position,surface:word,lemma:null,root:null,prefixes:null,suffixes:null,partOfSpeech:null,gender:null,number:null,person:null,tenseOrStem:null,gloss:position===1?null:"Fixture gloss "+position,lexiconId:null,morphCode:null}));
   if(id==="Gen.1.2"&&tokens.length)tokens[0].surface="mismatch";
   await route.fulfill({json:{tokens}});
  });
  const open=async()=>{const menu=page.getByRole("button",{name:"Page options",exact:true});if(await menu.isVisible())await menu.click();await page.getByRole("button",{name:"Reader options",exact:true}).click();const pane=page.getByRole("dialog",{name:"Reader options",exact:true});await pane.waitFor();return pane;};
  await page.goto(base+"/read/genesis/1");
  const verse=page.locator('[id="Gen.1.1"]');await verse.locator("button[data-word-study]").first().waitFor();assert.equal(requests.length,0);
  const opts=await open(),toggle=opts.getByRole("switch",{name:"Interlinear glosses",exact:true});assert.equal(await toggle.getAttribute("aria-checked"),"false");await toggle.click();await page.keyboard.press("Escape");await opts.waitFor({state:"hidden"});
  await verse.locator('[data-interlinear-gloss]').first().waitFor();assert.equal(await verse.locator('[data-interlinear="on"]').getAttribute("dir"),"rtl");assert.equal(await verse.locator('[data-interlinear-gloss]').first().getAttribute("lang"),"en");
  assert.equal(await verse.locator('[data-interlinear-gloss]').nth(1).innerText(),"—");
  await page.waitForTimeout(250);assert(requests.length<31,"must not eagerly fetch all chapter tokens");
  assert.equal(await page.locator('[id="Gen.1.2"] [data-interlinear-gloss]').count(),0);
  assert.equal(await verse.locator("button[data-word-study]").count(),verses.get("Gen.1.1").split(/\s+/u).length);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  const word=verse.locator("button[data-word-study]").first();await word.click();await page.getByRole("dialog",{name:/Lexicon entry/}).waitFor();await page.keyboard.press("Escape");
  await page.goto(base+"/read/matthew/1");const greek=page.locator('[id="Matt.1.1"]');await greek.locator("button[data-word-study]").first().waitFor();assert.equal(await greek.locator('[data-interlinear-gloss]').count(),0);
  const greekOpts=await open(),greekToggle=greekOpts.getByRole("switch",{name:"Interlinear glosses",exact:true});assert.equal(await greekToggle.getAttribute("aria-checked"),"false");await greekToggle.click();await page.keyboard.press("Escape");await greekOpts.waitFor({state:"hidden"});
  await greek.locator('[data-interlinear-gloss]').first().waitFor();assert.equal(await greek.locator('[data-interlinear="on"]').getAttribute("dir"),"ltr");assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.goto(base+"/read/genesis/1");await page.locator('[id="Gen.1.1"] [data-interlinear-gloss]').first().waitFor();
  const again=await open();await again.getByRole("switch",{name:"Interlinear glosses",exact:true}).click();await page.keyboard.press("Escape");await page.locator('[id="Gen.1.1"] [data-interlinear-gloss]').first().waitFor({state:"detached"});
  await page.close();console.log(width,scheme,"Hebrew/Greek alignment, RTL, opt-in, bounded lazy fetch, no mismatch, word study and book scope PASS");
 }
}finally{await browser?.close();app.kill();api.close();}

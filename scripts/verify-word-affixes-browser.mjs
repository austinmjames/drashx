// Actual reader word card QA against local fixtures only.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import {chromium} from "playwright-core";
const apiPort=Number(process.env.DRASHX_TEST_API_PORT??"4947");
const port=process.env.DRASHX_TEST_PORT??"4948",base="http://127.0.0.1:"+port;
const api=createServer((req,res)=>res.writeHead(200,{"content-type":"application/json"}).end("[]"));
api.listen(apiPort,"127.0.0.1");await once(api,"listening");
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",port],{
 env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+apiPort,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},
 stdio:["ignore","inherit","inherit"]});
const entries=[
 {verse:"Gen.1.1",position:0,surface:"בְּרֵאשִׁ֖ית",prefixes:"בְּ",suffixes:null,morphCode:"HR/Ncfsa",roles:["prefix","stem"]},
 {verse:"Gen.1.1",position:1,surface:"בָּרָ֣א",prefixes:null,suffixes:null,morphCode:"HVqp3ms",roles:["stem"]},
 {verse:"Gen.1.26",position:4,surface:"בְּצַלְמֵ֖נוּ",prefixes:"בְּ",suffixes:"נוּ",morphCode:"HR/Ncmsc/Sp1cp",roles:["prefix","stem","suffix"]},
 {verse:"John.1.1",position:0,surface:"Ἐν",prefixes:null,suffixes:null,morphCode:null,roles:["stem"]},
];
function lum(rgb){return rgb.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((s,x,i)=>s+x*[.2126,.7152,.0722][i],0);}
function contrast(a,b){const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
let browser;
try{
 let ready=false;
 for(let i=0;i<60&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(3000)})).ok;}catch{await sleep(200);}}
 assert(ready,"local production app starts");
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:process.env.DRASHX_TEST_DISABLE_GPU==="1"?bundled.args.filter(arg=>!arg.startsWith("--use-gl")).concat("--disable-gpu","--disable-software-rasterizer"):bundled.args});
 for(const {width,dark,touch,forced} of [
   {width:320,dark:false,touch:true},{width:390,dark:true,touch:true},{width:768,dark:false,touch:true},
   {width:1280,dark:true,touch:false},{width:1280,dark:false,touch:false,forced:true},
 ]){
  const context=await browser.newContext({viewport:{width,height:844},hasTouch:touch,isMobile:touch,colorScheme:dark?"dark":"light",forcedColors:forced?"active":"none",reducedMotion:"reduce",serviceWorkers:"block"});
  await context.route("**/*",async r=>{
   const u=new URL(r.request().url());
   if(u.origin!==base)return r.abort();
   if(u.pathname.startsWith("/api/read/tokens/")){
    const verse=decodeURIComponent(u.pathname.split("/").at(-1));
    return r.fulfill({json:{tokens:entries.filter(e=>e.verse===verse).map(({position,surface,prefixes,suffixes,morphCode})=>({position,surface,prefixes,suffixes,morphCode,lemma:surface,root:null,partOfSpeech:"Fixture",gender:null,number:null,person:null,tenseOrStem:null,gloss:"Synthetic gloss",lexiconId:null}))}});
   }
   return r.continue();
  });
  const page=await context.newPage();page.setDefaultTimeout(12000);const errors=[];page.on("pageerror",e=>errors.push(e.message));
  for(const entry of entries){
   await page.goto(base+(entry.verse.startsWith("John")?"/read/john/1":"/read/genesis/1"),{waitUntil:"domcontentloaded"});
   const word=page.locator(`[id="${entry.verse}"] button[data-word-study]`).nth(entry.position);
   await word.waitFor();await word.scrollIntoViewIfNeeded();
   if(touch)await word.tap();else {await word.focus();await word.press("ArrowDown");}
   const card=page.getByRole("dialog",{name:/Lexicon entry/});
   await card.getByText("Synthetic gloss",{exact:true}).waitFor();
   const header=card.locator("[data-word-segment]");
   const pronunciation=card.locator("[data-word-pronunciation-segment]");
   assert.deepEqual(await header.evaluateAll(nodes=>nodes.map(el=>el.dataset.wordSegment)),entry.roles);
   assert.deepEqual(await pronunciation.evaluateAll(nodes=>nodes.map(el=>el.dataset.wordPronunciationSegment)),entry.roles);
   assert.equal((await header.allTextContents()).join(""),entry.surface);
   const lang=entry.verse.startsWith("John")?"grc":"he";
   assert.equal(await header.first().evaluate(el=>el.parentElement.lang),lang);
   assert.equal(await header.first().evaluate(el=>el.parentElement.dir),lang==="he"?"rtl":"ltr");
   assert.ok((await header.allTextContents()).every(s=>!/^\p{M}/u.test(s)),"no detached combining marks");
   const bg=await card.evaluate(el=>getComputedStyle(el).backgroundColor);
   const stem=await header.locator("xpath=..").locator('[data-word-segment="stem"]').first().evaluate(el=>getComputedStyle(el).color);
   for(const spans of [header,pronunciation]){
    const items=await spans.evaluateAll(nodes=>nodes.map(el=>({role:el.dataset.wordSegment??el.dataset.wordPronunciationSegment,color:getComputedStyle(el).color,weight:Number(getComputedStyle(el).fontWeight),line:getComputedStyle(el).textDecorationLine})));
    for(const item of items){
      if(!forced){assert.ok(contrast(item.color,bg)>=4.5);assert.equal(item.line,"none");if(item.role!=="stem")assert.ok(contrast(item.color,stem)>=2.2);}
      else if(item.role!=="stem")assert.match(item.line,/underline/);
      assert.equal(item.weight,item.role==="stem"&&spans===pronunciation&&entry.roles.length>1?600:400);
    }
   }
   const box=await card.boundingBox();assert.ok(box&&box.x>=-1&&box.x+box.width<=width+1,"card fits viewport");
   await page.keyboard.press("Escape");await card.waitFor({state:"detached"});
   assert.equal(await word.getAttribute("aria-expanded"),"false");
  }
  assert.deepEqual(errors,[]);await context.close();
  console.log(width,dark?"dark":"light",forced?"forced colors":"normal colors","word affix card PASS");
 }
}finally{await browser?.close();app.kill();api.close();}

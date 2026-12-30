// Synthetic local-only network failure and recovery; no hosted calls.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { chromium } from "playwright-core";
import bundled from "@sparticuz/chromium";

let mode="healthy", bookReads=0, nativeBookReads=0, probes=0, availabilityReads=0, legacyReads=0;
const fixture=createServer((req,res)=>{
 const url=new URL(req.url,"http://localhost"),table=url.pathname.split("/").at(-1);
 const send=(body,status=200)=>res.writeHead(status,{"content-type":"application/json"}).end(JSON.stringify(body));
 if(table==="books"&&url.searchParams.get("slug")==="eq.genesis"){nativeBookReads++;return send({id:1,work_id:1});}
 if(table==="books"&&url.searchParams.get("slug")==="eq.al-fatiha"){
  bookReads++;
  if(mode==="hang")return;
  if(mode==="denied")return send({message:"denied"},403);
  return send({id:1,work_id:1});
 }
 if(table==="list_public_chapter_works"&&mode==="hang")return;
 if(table==="chapters")return send({id:1});
 if(table==="work_base_translations")return send({translation_id:1,translations:{title:"Fixture English",slug:"fixture-base",license:"public-domain",language_code:"en"}});
 if(table==="public_book_translation_availability"){
  availabilityReads++;
  assert.equal(req.method,"GET");assert.equal(url.searchParams.get("p_book_id"),"1");
  if(mode==="missing-rpc")return send({code:"PGRST202",message:"Schema cache missing function"},404);
  if(mode==="denied-rpc")return send({code:"42501",message:"denied"},403);
  return send([{id:1,title:"Fixture English",slug:"fixture-base"},{id:2,title:"Fixture alternate",slug:"fixture-alt"}]);
 }
 if(table==="translations"){legacyReads++;return send([{id:1,title:"Fixture English",slug:"fixture-base"},{id:2,title:"Fixture alternate",slug:"fixture-alt"}]);}
 if(table==="verses"){
  if(!url.searchParams.has("chapter_id")){probes++;return send([]);}
  return send([{osis_id:"S001.1.1",number:1,original_text:"بِسْمِ",verse_translations:[{translation_id:1,body:"Healthy fixture Scripture"},{translation_id:2,body:"Fixture alternate text"}]}]);
 }
 return send([]);
});
fixture.listen(Number(process.env.DRASHX_TEST_API_PORT||0),"127.0.0.1");await once(fixture,"listening");
const fixturePort=fixture.address().port;
const port=Number(process.env.DRASHX_TEST_PORT||4396),base="http://127.0.0.1:"+port;
const next=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+fixturePort,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture",DRASHX_PUBLIC_METRICS_ENABLED:"0"},stdio:"inherit"});
let browser;
try{
 let ready=false;
 for(let i=0;i<80&&!ready;i++){try{ready=(await fetch(base+"/login")).ok;}catch{await new Promise(r=>setTimeout(r,125));}}
 assert(ready);
 const data=async(book="al-fatiha")=>{const response=await fetch(base+"/api/read/"+book+"/1",{signal:AbortSignal.timeout(6000)});assert(response.ok);return response.json();};
 const healthy=await data();
 assert.equal(healthy.verses[0].translation,"Healthy fixture Scripture");
 assert.equal(healthy.verses[0].publicTranslationTexts["fixture-alt"],"Fixture alternate text");
 assert.equal(availabilityReads,1);assert.equal(legacyReads,0);
 mode="missing-rpc";assert.deepEqual(await data(),healthy);assert.equal(availabilityReads,2);assert.equal(legacyReads,1);
 mode="denied-rpc";assert.equal((await data()).source,"files");assert.equal(availabilityReads,3);assert.equal(legacyReads,1);
 console.log("Real HTTP database reader: optimized edition choices, missing-function compatibility, denied without fallback PASS");
 mode="hang";bookReads=0;nativeBookReads=0;
 const localStarted=performance.now(), native=await data("genesis");
 assert.equal(native.source,"files");assert.equal(native.notice,null);assert.equal(native.verses.length,31);assert.equal(nativeBookReads,0);
 assert.match(native.verses[0].translation,/In the beginning/);
 console.log("Real HTTP native Genesis: "+Math.round(performance.now()-localStarted)+"ms, zero online chapter queries PASS");
 let started=performance.now(),result=await data();
 assert.equal(result.source,"files");assert.match(result.notice,/Online Scripture is unavailable/);assert.equal(bookReads,1);assert.equal(probes,0);assert(performance.now()-started<4200);
 console.log("Real HTTP hanging catalog: "+Math.round(performance.now()-started)+"ms, one request, bounded canonical fallback PASS");
 mode="denied";bookReads=0;result=await data();assert.equal(result.source,"files");assert.match(result.notice,/unavailable/);assert.equal(bookReads,1);
 // Stop listening so the next request encounters actual connection refusal.
 fixture.closeAllConnections();await new Promise(resolve=>fixture.close(resolve));
 started=performance.now();result=await data();assert.equal(result.source,"files");assert.match(result.notice,/unavailable/);assert(performance.now()-started<4200);
 console.log("Real HTTP denied and refused catalog: "+Math.round(performance.now()-started)+"ms for refusal, canonical fallback PASS");
 fixture.listen(fixturePort,"127.0.0.1");await once(fixture,"listening");
 mode="hang";
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const width of [320,390,768,1280]){
  const page=await browser.newPage({viewport:{width,height:844},isMobile:width<768,hasTouch:width<768});
  await page.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  started=performance.now();
  await page.goto(base+"/read/genesis/1",{waitUntil:"domcontentloaded"});
  await page.locator('[id="Gen.1.1"] p[lang="he"]').first().waitFor({timeout:6000});
  assert.equal(await page.getByText("Online Scripture is unavailable. Showing the committed text.",{exact:true}).count(),0);
  assert(performance.now()-started<7000);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  const genesisMs=Math.round(performance.now()-started);
  started=performance.now();
  await page.goto(base+"/read/matthew/1",{waitUntil:"domcontentloaded"});
  await page.locator('[id="Matt.1.1"] p[lang="grc"]').first().waitFor({timeout:6000});
  assert.equal(await page.getByText("Online Scripture is unavailable. Showing the committed text.",{exact:true}).count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  console.log(width+"px actual reader: Genesis "+genesisMs+"ms, Matthew "+Math.round(performance.now()-started)+"ms, native text and no fallback banner PASS");
  await page.close();
 }
 mode="healthy";result=await data();assert.equal(result.source,"database");assert.equal(result.verses[0].translation,"Healthy fixture Scripture");assert.equal(result.notice,null);
 for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:844},isMobile:width<768,hasTouch:width<768});
  await page.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await page.goto(base+"/read/al-fatiha/1",{waitUntil:"domcontentloaded"});
  await page.getByText("Healthy fixture Scripture",{exact:true}).first().waitFor({timeout:8000});
  await page.getByRole("button",{name:"Reader options",exact:true}).click();
  const panel=page.getByRole("dialog",{name:"Reader options",exact:true});
  await panel.getByRole("combobox",{name:"Translation edition"}).click();
  await page.getByRole("option",{name:"Fixture alternate",exact:true}).click();
  await page.getByRole("button",{name:"Close options",exact:true}).click();
  await page.getByText("Fixture alternate text",{exact:true}).first().waitFor({timeout:8000});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  console.log(width+"px actual database reader: select alternate edition PASS");
  await page.close();
 }
 console.log("Healthy catalog recovery restores the exact current edition PASS");
}finally{
 await browser?.close();next.kill();fixture.closeAllConnections();if(fixture.listening)fixture.close();
}

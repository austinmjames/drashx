// Isolated local fixture: no actual alternative corpus, licenses or hosted writes.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {mkdir,readFile,writeFile,rm} from "node:fs/promises";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import {chromium} from "playwright-core";
const root="data/source-editions",manifestPath=`${root}/manifest.json`,originalManifest=await readFile(manifestPath);
assert.deepEqual(JSON.parse(originalManifest),{schemaVersion:1,editions:[]},"Never replace a real source registry with synthetic QA data.");
const emptyOnly=process.env.DRASHX_SOURCE_EMPTY_ONLY==="1";
const created=[];let app,api,browser,manifestWritten=false;
const samples=[
 {slug:"qa-original-hebrew",title:"QA Hebrew source",book:"genesis",osisId:"Gen.1.1",text:"בְּרֵאשִׁית · נוסח בדיקה",language:"hbo",direction:"rtl"},
 {slug:"qa-original-greek",title:"QA Greek source",book:"matthew",osisId:"Matt.1.1",text:"ἐν ἀρχῇ · δοκιμή",language:"grc",direction:"ltr"},
 {slug:"qa-original-latin",title:"QA Latin source",book:"genesis",osisId:"Gen.1.1",text:"In principio · exemplum",language:"la",direction:"ltr"},
 {slug:"qa-original-unloaded",title:"QA unloaded source",book:"genesis",osisId:"Gen.1.1",text:"Unavailable",language:"la",direction:"ltr",unloaded:true},
 {slug:"qa-original-corrupt",title:"QA corrupt source",book:"genesis",osisId:"Matt.1.1",text:"Wrong corpus",language:"la",direction:"ltr"},
];
try{
 const editions=[];
 if(!emptyOnly){
 for(const sample of samples){
  const bytes=Buffer.from(JSON.stringify([{osisId:sample.osisId,text:sample.text}]));
  if(!sample.unloaded){const dir=`${root}/${sample.slug}`;await mkdir(dir);created.push(dir);await writeFile(`${dir}/${sample.book}.json`,bytes);}
  editions.push({slug:sample.slug,title:sample.title,version:"Fixture 1",language:sample.language,direction:sample.direction,license:"public-domain",rights:"public-display-reviewed",territory:"worldwide-reviewed",alignment:"canonical-osis-reviewed",sourceUrl:"https://example.invalid/source",licenseUrl:"https://example.invalid/license",evidenceUrl:"https://example.invalid/evidence",attribution:"Synthetic test attribution; not an actual source edition.",reviewedAt:"2026-12-22",books:[{slug:sample.book,sha256:createHash("sha256").update(bytes).digest("hex")}]});
 }
 manifestWritten=true;await writeFile(manifestPath,JSON.stringify({schemaVersion:1,editions}));
 }
 if(process.env.DRASHX_SOURCE_PROJECT_ONLY==="1"){
  const child=spawn(process.execPath,["--import","tsx","scripts/verify-personal-review-browser.mjs"],{env:{...process.env,DRASHX_ORIGINAL_SOURCE_PROJECT_FIXTURE:"1"},stdio:"inherit"});
  const [code]=await once(child,"exit");assert.equal(code,0);
 }else{
  const apiPort=Number(process.env.DRASHX_TEST_API_PORT||4610),port=process.env.DRASHX_TEST_PORT||4609,base="http://127.0.0.1:"+port;
  api=createServer((_req,res)=>res.writeHead(200,{"content-type":"application/json"}).end("[]"));api.listen(apiPort,"127.0.0.1");await once(api,"listening");
  app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+apiPort,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},stdio:"inherit"});
  let ready=false;for(let i=0;i<60&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(3000)})).ok;}catch{await sleep(200);}}assert(ready);
  browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
  for(const [width,scheme] of emptyOnly?[[390,"light"],[1280,"dark"]]:[[320,"dark"],[390,"light"],[768,"dark"],[1280,"light"]]){
   const page=await browser.newPage({viewport:{width,height:850},isMobile:width<768,hasTouch:width<768,colorScheme:scheme,reducedMotion:"reduce"});page.setDefaultTimeout(15000);
   await page.route("**/*",route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
   const open=async()=>{const menu=page.getByRole("button",{name:"Page options",exact:true});if(await menu.isVisible())await menu.click();await page.getByRole("button",{name:"Reader options",exact:true}).click();const pane=page.getByRole("dialog",{name:"Reader options",exact:true});await pane.waitFor();return pane;};
   const close=async pane=>{await page.keyboard.press("Escape");await pane.waitFor({state:"hidden"});};
   const select=async(pane,title)=>{const dropdown=pane.getByRole("combobox",{name:"Original source edition"});await dropdown.click();const list=pane.getByRole("listbox",{name:"Original source edition"});await list.waitFor();assert(!((await list.innerText()).includes("QA unloaded source")));assert(!((await list.innerText()).includes("QA corrupt source")));await list.getByRole("option",{name:title}).click();};
   await page.goto(base+"/read/genesis/1");const verse=page.locator('[id="Gen.1.1"]');await verse.locator("button[data-word-study]").first().waitFor();
   let pane=await open();await pane.getByRole("switch",{name:"Interlinear glosses"}).waitFor();if(emptyOnly){assert.equal(await pane.getByRole("combobox",{name:"Original source edition"}).count(),0);await close(pane);assert.equal(await verse.locator("[data-original-source]").count(),0);await page.close();console.log(width,scheme,"empty registry hides selector; canonical reader intact PASS");continue;}await select(pane,"QA Hebrew source · Fixture 1");assert.equal(await pane.getByRole("switch",{name:"Interlinear glosses"}).count(),0);await close(pane);
   const alternate=verse.locator('[data-original-source="qa-original-hebrew"]');await alternate.waitFor();assert.equal(await alternate.textContent(),samples[0].text);assert.equal(await alternate.getAttribute("dir"),"rtl");assert.equal(await alternate.getAttribute("lang"),"he");assert.equal(await verse.locator("button[data-word-study]").count(),0);
   await page.locator('[data-reader-chapter][data-chapter="1"] [data-original-source-label]').getByText("Synthetic test attribution; not an actual source edition.",{exact:false}).waitFor();
   const gap=page.locator('[id="Gen.1.2"]');await gap.locator('[data-original-source-missing]').waitFor();assert(await gap.locator("button[data-word-study]").count()>0);
   await page.reload();await alternate.waitFor();
   pane=await open();await select(pane,"QA Latin source · Fixture 1");await close(pane);const latin=verse.locator('[data-original-source="qa-original-latin"]');await latin.waitFor();assert.equal(await latin.textContent(),samples[2].text);assert.equal(await latin.getAttribute("dir"),"ltr");assert.equal(await latin.getAttribute("lang"),"la");
   await page.goto(base+"/read/genesis/2");const unavailable=page.locator('[data-reader-chapter][data-chapter="2"] [data-original-source-fallback]');await unavailable.waitFor();pane=await open();assert.equal(await pane.getByRole("combobox",{name:"Original source edition"}).count(),0);await close(pane);await unavailable.getByRole("button",{name:"Reset source"}).click();await unavailable.waitFor({state:"hidden"});
   await page.goto(base+"/read/genesis/1");await verse.locator("button[data-word-study]").first().waitFor();assert.equal(await verse.locator('[data-original-source]').count(),0);
   await page.goto(base+"/read/matthew/1");const greek=page.locator('[id="Matt.1.1"]');await greek.locator("button[data-word-study]").first().waitFor();pane=await open();await select(pane,"QA Greek source · Fixture 1");await close(pane);const alternateGreek=greek.locator('[data-original-source="qa-original-greek"]');await alternateGreek.waitFor();assert.equal(await alternateGreek.textContent(),samples[1].text);assert.equal(await alternateGreek.getAttribute("dir"),"ltr");assert.equal(await alternateGreek.getAttribute("lang"),"grc");
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.close();console.log(width,scheme,"loaded-only source selector, partial fallback, attribution, direction, scope, reset and canonical word study PASS");
  }
  const response=await fetch(base+"/api/read/genesis/1");assert(response.ok);const chapter=await response.json();assert(chapter.verses[0].original!==samples[0].text);if(emptyOnly){assert.equal(chapter.publicOriginalChoices,undefined);assert.equal(chapter.verses[0].publicOriginalTexts,undefined);}else assert.equal(chapter.verses[0].publicOriginalTexts[samples[0].slug],samples[0].text);
 }
}finally{await browser?.close();app?.kill();api?.close();if(manifestWritten)await writeFile(manifestPath,originalManifest);for(const dir of created)await rm(dir,{recursive:true,force:true});}

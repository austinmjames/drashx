// Fully synthetic public-edition rows; never accesses hosted DB or real DXT content.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import {chromium} from "playwright-core";
const apiPort=Number(process.env.DRASHX_TEST_API_PORT||4694),port=Number(process.env.DRASHX_TEST_PORT||4693),base=`http://127.0.0.1:${port}`;
const meta={edition_slug:"qa-dxt",edition_title:"QA translation edition",work:{slug:"tanakh"}};
const anchor=(osis,original,ordinal=1,omitted=false)=>({ordinal,verse:{osis_id:osis,original_text:original,omitted_in_base:omitted}});
const note={source_note_key:"n1",ordinal:1,label:"Label",title:"Translation note",anchor:"Source anchor",supplied_note_id:"original-note-1",note_type:"textual-variant",body:"Synthetic edition footnote",sources:["Independent fixture source"]};
const unit=(id,number,body,anchors,alignment="mapped",variant_note=null,notes=[])=>({source_unit_key:id,unit_number:number,source_ref:`Genesis 1:${number}`,body,alignment_state:alignment,variant_note,anchors,notes});
const payload={source_chapter_key:"c1",label:"Genesis chapter 1",heading:"Synthetic chapter heading",edition:{...meta,license:"public-domain",attribution:"Synthetic attribution only",source_url:"https://example.invalid/source"},units:[
 unit("u1",1,"Synthetic combined translation",[anchor("Gen.1.1","Test original one"),anchor("Gen.1.2","Test original two",2)],"mapped",null,[note]),
 unit("u2",2,"Synthetic split translation",[anchor("Gen.1.2","Test original two")]),
 unit("u3",3,"Synthetic edition-only variant",[],"variant","No independent original witness"),
]};
let app,api,browser;
const start=async(enabled)=>{
 app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",DRASHX_SCRIPTURE_EDITIONS_ENABLED:enabled?"1":"0",NEXT_PUBLIC_SUPABASE_URL:`http://127.0.0.1:${apiPort}`,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},stdio:"inherit"});
 let ready=false;for(let i=0;i<80&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(2500)})).ok;}catch{}if(!ready)await sleep(150);}assert(ready);
};
const stop=async()=>{if(app?.exitCode===null){app.kill();await once(app,"exit").catch(()=>{});}};
try{
 api=createServer((req,res)=>{
  const u=new URL(req.url,`http://127.0.0.1:${apiPort}`);
  res.setHeader("Content-Type","application/json");
  if(u.pathname==="/rest/v1/scripture_edition_chapters"){
   const valid=u.searchParams.get("source_book_key")==="eq.genesis"&&u.searchParams.get("chapter_number")==="eq.1"&&u.searchParams.get("edition.work.slug")==="eq.tanakh";
   if(u.searchParams.get("select")?.includes("units:")){
    if(!valid||u.searchParams.get("edition.edition_slug")!=="eq.qa-dxt")return res.end("null");
    return res.end(JSON.stringify(payload));
   }
   return res.end(JSON.stringify(valid?[{source_chapter_key:"c1",edition:meta}]:[]));
  }
  return res.end("[]");
 });api.listen(apiPort,"127.0.0.1");await once(api,"listening");
 await start(true);
 const args=[...bundled.args.filter(arg=>!/^--(?:in-process-gpu|use-gl|use-angle|enable-unsafe-swiftshader)/.test(arg)),"--disable-gpu","--disable-software-rasterizer"];
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args});
 for(const [width,scheme] of [[320,"dark"],[390,"light"],[768,"dark"],[1280,"light"]]){
  const page=await browser.newPage({viewport:{width,height:850},hasTouch:width<768,isMobile:width<768,colorScheme:scheme,reducedMotion:"reduce"});
  page.setDefaultTimeout(16000);const errs=[];let requests=0;
  page.on("pageerror",error=>errs.push(error.message));
  page.on("request",req=>{if(req.url().includes("/source-editions"))requests++;});
  await page.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await page.goto(base+"/read/genesis/1?resume=0");await page.locator('[id="Gen.1.1"]').waitFor();
  assert.equal(requests,0,"No edition lookup until options open.");
  const menu=page.getByRole("button",{name:"Page options",exact:true});if(await menu.isVisible())await menu.click();
  await page.getByRole("button",{name:"Reader options",exact:true}).click();
  const pane=page.getByRole("dialog",{name:"Reader options",exact:true});await pane.waitFor();
  await page.waitForFunction(()=>performance.getEntriesByType("resource").some(r=>r.name.includes("/source-editions")));
  const select=pane.getByRole("combobox",{name:"Translation edition"});await select.click();
  await pane.getByRole("option",{name:"QA translation edition",exact:true}).click();
  await page.waitForURL("**/read/genesis/1/edition/qa-dxt");
  await page.getByText("Synthetic combined translation",{exact:true}).waitFor();
  await page.getByText("Synthetic split translation",{exact:true}).waitFor();
  assert.equal(await page.getByText("Test original two",{exact:true}).count(),1);
  await page.getByText(/Shared original passage/).waitFor();
  await page.getByText("No independent original witness",{exact:true}).waitFor();
  await page.getByText("Synthetic edition-only variant",{exact:true}).waitFor();
  await page.getByText("Footnotes (1)",{exact:true}).click();
  await page.getByText("Synthetic edition footnote",{exact:true}).waitFor();
  await page.getByText("On: Source anchor",{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  assert.deepEqual(errs,[]);await page.close();
  console.log(`${width}px: lazy option, actual source-first route, no repeated originals, variant, expandable footnotes, no overflow PASS`);
 }
 await browser.close();browser=undefined;await stop();await start(false);
 const disabled=await fetch(base+"/api/read/genesis/1/source-editions");assert.equal(disabled.status,404);
 const absent=await fetch(base+"/read/genesis/1/edition/qa-dxt");assert.equal(absent.status,404);
 console.log("Flag disabled: both discovery and reading route reject edition access PASS");
}finally{await browser?.close();await stop();api?.close();}

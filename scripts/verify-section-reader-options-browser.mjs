// Database-backed, local anonymous section-reader fixture. No live sources.
import assert from "node:assert/strict";
import {readFile,readdir} from "node:fs/promises";
import {createServer} from "node:http";
import {once} from "node:events";
import {spawn} from "node:child_process";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
if(!process.env.DRASHX_PGLITE_MODULE)throw Error("Set isolated DRASHX_PGLITE_MODULE");
const {PGlite}=await import(process.env.DRASHX_PGLITE_MODULE),db=new PGlite();
let fixture,next,browser,serial=Promise.resolve();
function anon(sql,args=[]){const task=serial.then(async()=>{await db.exec("begin; set local role anon");try{const r=await db.query(sql,args);await db.exec("commit");return r.rows;}catch(err){await db.exec("rollback");throw err;}});serial=task.catch(()=>{});return task;}
const storageKey="drashx-reader-prefs";
try{
 await db.exec(await readFile("supabase/tests/auth_stub.sql","utf8"));await db.exec("create role supabase_auth_admin nologin; alter default privileges in schema public grant execute on functions to anon,authenticated,service_role;");
 for(const f of(await readdir("supabase/migrations")).filter(x=>x.endsWith(".sql")).sort())await db.exec(await readFile("supabase/migrations/"+f,"utf8"));
 for(const [slug,title,lang,order] of [["qa-arabic","Synthetic Arabic work","ar",749990],["qa-hebrew","Synthetic Hebrew work","he",749991]]){
  const work=(await db.query("insert into public.works(slug,title,language_code,direction,license,source_url,attribution,sort_order) values($1,$2,$3,'rtl','public-domain','https://example.invalid','Synthetic attribution',$4) returning id",[slug,title,lang,order])).rows[0].id;
  const leaf=(await db.query("insert into public.sections(work_id,kind,slug,title,sort_order) values($1,'chapter','one','Test section',1) returning id",[work])).rows[0].id;
  await db.query("insert into public.section_texts(section_id,language_code,direction,body) values($1,$2,'rtl',$3)",[leaf,lang,lang==="ar"?"نص تجريبي":"טקסט בדיקה"]);
  if(lang==="he")await db.query("insert into public.section_texts(section_id,language_code,direction,body) values($1,'en','ltr','Synthetic translation')",[leaf]);
  await db.query("insert into public.sections(work_id,kind,slug,title,sort_order) values($1,'chapter','empty','Empty section',2)",[work]);
 }
 fixture=createServer(async(req,res)=>{
  const url=new URL(req.url,"http://localhost"),name=url.pathname.split("/").at(-1),eq=key=>url.searchParams.get(key)?.replace(/^eq\./,"");
  const send=(body,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(body))body=body[0]??null;return res.writeHead(status,{"content-type":"application/json"}).end(JSON.stringify(body));};
  try{
   if(url.pathname==="/auth/v1/user")return send({message:"No user"},401);
   if(["read_section_path","section_work_language_availability","section_translation_capability"].includes(name)){
    let raw="";for await(const chunk of req)raw+=chunk;const args=JSON.parse(raw||"{}");
    if(name==="read_section_path")return send((await anon("select public.read_section_path($1,$2) result",[args.p_work_id,args.p_slugs]))[0].result);
    if(name==="section_work_language_availability")return send(await anon("select * from public.section_work_language_availability($1)",[args.p_work_ids]));
    return send(false);
   }
   if(name==="works"){
    if(eq("slug"))return send(await anon("select id,slug,title,language_code,license,attribution from public.works where slug=$1",[eq("slug")]));
    return send(await anon("select id,slug,title,language_code from public.works w where exists(select 1 from public.sections s where s.work_id=w.id and s.parent_id is null)"));
   }
   if(name==="sections")return send(await anon("select id,slug,title,kind from public.sections where work_id=$1 and parent_id is not distinct from $2::bigint order by sort_order,id limit 41",[eq("work_id"),url.searchParams.get("parent_id")==="is.null"?null:eq("parent_id")]));
   if(name==="section_texts")return send(await anon("select language_code,direction,body from public.section_texts where section_id=$1 order by language_code",[eq("section_id")]));
   return send([]);
  }catch(err){console.error("fixture",name,err.message);return send({message:"Synthetic failure"},500);}
 });
 fixture.listen(Number(process.env.DRASHX_TEST_API_PORT||0),"127.0.0.1");await once(fixture,"listening");
 const port=Number(process.env.DRASHX_TEST_PORT||4399),base="http://127.0.0.1:"+port;
 next=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+fixture.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},stdio:"inherit"});
 for(let i=0;i<100;i++){try{if((await fetch(base+"/read/sections")).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const [width,scheme] of [[320,"dark"],[390,"light"],[768,"dark"],[1280,"light"]]){
  const page=await browser.newPage({viewport:{width,height:850},hasTouch:width<768,colorScheme:scheme,reducedMotion:"reduce"});
  await page.addInitScript(key=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({show:"translation",layout:"side",theme:"system",fontStep:1,originalFontStep:2}));},storageKey);
  const open=async()=>{assert.equal(await page.getByRole("button",{name:"Page options",exact:true}).count(),0);await page.getByRole("button",{name:"Reader options",exact:true}).click();const panel=page.getByRole("dialog",{name:"Reader options",exact:true});await panel.waitFor();return panel;};
  const original=page.locator('[data-section-text-role="original"]');
  await page.goto(base+"/read/sections/qa-arabic/one");await page.getByRole("heading",{name:"Test section",exact:true}).waitFor();
  assert.equal(await original.innerText(),"نص تجريبي");
  assert.equal(await original.evaluate(el=>getComputedStyle(el).fontSize),"24.75px");
  const options=await open();
  assert.equal(await options.getByRole("group",{name:"Languages",exact:true}).count(),0);
  assert.equal(await options.getByRole("group",{name:"Layout",exact:true}).count(),0);
  assert.equal(await options.getByRole("slider",{name:"Translation size",exact:true}).count(),0);
  assert.equal(await options.getByRole("slider",{name:"Original size",exact:true}).count(),0);
  const slider=options.getByRole("slider",{name:"Text size",exact:true});await slider.focus();await page.keyboard.press("ArrowRight");
  assert.equal(await original.evaluate(el=>getComputedStyle(el).fontSize),"27.5px");
  assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).fontStep,storageKey),1);
  await page.keyboard.press("Escape");await options.waitFor({state:"hidden"});
  await page.goto(base+"/read/sections/qa-hebrew/one");await page.getByText("Synthetic translation",{exact:true}).waitFor();
  const both=await open();assert(await both.getByRole("slider",{name:"Original size",exact:true}).isVisible());const translation=both.getByRole("slider",{name:"Translation size",exact:true});assert(await translation.isVisible());await translation.focus();await page.keyboard.press("ArrowRight");
  assert.equal(await page.locator('[data-section-text-role="translation"]').evaluate(el=>getComputedStyle(el).fontSize),"18px");
  assert.equal(await original.evaluate(el=>getComputedStyle(el).fontSize),"27.5px");
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.keyboard.press("Escape");await both.waitFor({state:"hidden"});
  await page.goto(base+"/read/sections/qa-arabic/empty");await page.getByRole("heading",{name:"Empty section",exact:true}).waitFor();
  assert.equal(await page.getByRole("button",{name:"Reader options",exact:true}).count(),0);
  await page.goto(base+"/read/genesis/1");await page.getByRole("heading",{name:"Genesis 1",exact:true,level:1}).waitFor();const chapter=await open();assert(await chapter.getByRole("group",{name:"Languages",exact:true}).isVisible());
  // #26: the sliders follow the languages on the page, and each one changes what it names.
  const sizes=()=>page.evaluate(()=>{const px=selector=>{const el=[...document.querySelectorAll(selector)].find(el=>el.checkVisibility());return el?parseFloat(getComputedStyle(el).fontSize):null;};return {hebrew:px('main [lang="he"][dir="rtl"]'),english:px('main [data-reader-translation], main [lang="en"]')};});
  const only=async(...labels)=>{assert.equal(await chapter.getByRole("slider").count(),labels.length);for(const name of labels)assert(await chapter.getByRole("slider",{name,exact:true}).isVisible(),name);};
  const step=async(name,key)=>{await chapter.getByRole("slider",{name,exact:true}).focus();await page.keyboard.press(key);await page.waitForTimeout(100);return sizes();};
  const separate=chapter.getByRole("switch",{name:"Different translation size",exact:true});
  const choose=async name=>{const button=chapter.getByRole("group",{name:"Languages",exact:true}).getByRole("button",{name,exact:true});await (width<768?button.tap():button.click());await page.waitForTimeout(150);};
  const focused=await page.evaluate(()=>document.activeElement?.tagName);assert.notEqual(focused,"BUTTON","Close is not highlighted first");
  await choose("Both");await only("Original size","Translation size");const start=await sizes();
  await choose("English");await only("Text size");assert.equal(await separate.count(),0);
  assert((await step("Text size","ArrowRight")).english>start.english,"the English slider changes English");
  if(process.env.DRASHX_SHOTS)await page.screenshot({path:`${process.env.DRASHX_SHOTS}/size-english-${width}.png`});
  await choose("Hebrew");await only("Text size");assert.equal((await sizes()).hebrew,start.hebrew,"Hebrew kept its own size");
  assert((await step("Text size","ArrowLeft")).hebrew<start.hebrew,"the Hebrew slider changes Hebrew");
  await choose("Both");await only("Original size","Translation size");const separateLabel=chapter.getByText("Different translation size",{exact:true});await (width<768?separateLabel.tap():separateLabel.click());await only("Text size");const linked=await sizes();
  const grown=await step("Text size","ArrowRight");assert(grown.hebrew>linked.hebrew&&grown.english>linked.english,"one slider changes both");
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.keyboard.press("Escape");await chapter.waitFor({state:"hidden"});await page.reload();
  await page.getByRole("heading",{name:"Genesis 1",exact:true,level:1}).waitFor();
  for(let i=0;i<25;i++){const actual=await sizes();if(actual.hebrew===grown.hebrew&&actual.english===grown.english)break;await page.waitForTimeout(100);}
  assert.deepEqual(await sizes(),grown,"linked sizes survive reload");
  if(process.env.DRASHX_SHOTS)await page.screenshot({path:`${process.env.DRASHX_SHOTS}/size-both-${width}.png`});
  await page.close();console.log("PASS section original-only / bilingual sizes, role-aware scales, empty section and canonical reader",width);
 }
}finally{await browser?.close();if(next&&next.exitCode===null){next.kill();await once(next,"exit").catch(()=>{});}fixture?.closeAllConnections();fixture?.close();await db.close();}

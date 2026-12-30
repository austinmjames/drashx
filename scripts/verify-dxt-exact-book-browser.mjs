// Actual locally imported, owner-provided DXT edition. No hosted connections.
import assert from "node:assert/strict";
import { readFileSync,readdirSync } from "node:fs";
import { createServer } from "node:http";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";
const sqlFile=process.env.DRASHX_DXT_LOCAL_SQL,mod=process.env.DRASHX_PGLITE_MODULE;
if(!sqlFile||!mod)throw Error("Set local release SQL and isolated PGlite module");
const slug=process.env.DRASHX_DXT_LOCAL_WORK??"didache";
const expected={didache:{units:100,notes:85,chapterUnits:6,category:"didache",title:"Didache",osis:"Didache",attribution:/Original witness: James Tauber/},
  "articles-of-faith":{units:13,notes:5,chapterUnits:13,category:"pearl-of-great-price",title:"Articles of Faith",osis:"AofF",attribution:/Original witness: Joseph Smith/}}[slug];
if(!expected)throw Error("Unsupported local test work");
const {PGlite}=await import(mod), db=new PGlite();
let app,api,browser;
try{
  await db.exec(readFileSync("supabase/tests/auth_stub.sql","utf8"));
  for(const f of readdirSync("supabase/migrations").filter(x=>x.endsWith(".sql")).sort())await db.exec(readFileSync("supabase/migrations/"+f,"utf8"));
  await db.exec(readFileSync(sqlFile,"utf8"));
  const one=async(sql,params)=> (await db.query(sql,params)).rows[0];
  const edition=(await one("select e.id,e.edition_slug,e.edition_title,e.license,e.attribution,e.source_url,w.slug from scripture_edition_collections e join works w on w.id=e.work_id where w.slug=$1",[slug])).id;
  const meta=await one("select e.edition_slug,e.edition_title,e.license,e.attribution,e.source_url,jsonb_build_object('slug',w.slug) work from scripture_edition_collections e join works w on w.id=e.work_id where e.id=$1",[edition]);
  assert.equal((await one("select count(*)::int n from scripture_edition_units where edition_id=$1",[edition])).n,expected.units);
  assert.equal((await one("select count(*)::int n from scripture_edition_footnotes where edition_id=$1",[edition])).n,expected.notes);
  const chapter=await one("select source_chapter_key,label,heading from scripture_edition_chapters where edition_id=$1 and chapter_number=1",[edition]);
  const rows=(await db.query("select source_unit_key,unit_number,source_ref,body,alignment_state,variant_note from scripture_edition_units where edition_id=$1 and source_chapter_key=$2 order by unit_number",[edition,chapter.source_chapter_key])).rows;
  const units=[];
  for(const row of rows){
    const anchors=(await db.query("select a.ordinal,jsonb_build_object('osis_id',v.osis_id,'original_text',v.original_text,'omitted_in_base',v.omitted_in_base) verse from scripture_edition_unit_anchors a join verses v on v.id=a.verse_id where a.edition_id=$1 and a.source_unit_key=$2 order by a.ordinal",[edition,row.source_unit_key])).rows;
    const notes=(await db.query("select source_note_key,ordinal,label,title,anchor,supplied_note_id,note_type,body,sources from scripture_edition_footnotes where edition_id=$1 and source_unit_key=$2 order by ordinal",[edition,row.source_unit_key])).rows;
    units.push({...row,anchors,notes});
  }
  assert.equal(units.length,expected.chapterUnits);const noted=units.find(u=>u.notes.length&&u.anchors.length);assert(noted);
  const payload={...chapter,edition:meta,headingAnchors:[],units};
  api=createServer((req,res)=>{
    const u=new URL(req.url,"http://127.0.0.1:4567");
    res.setHeader("Content-Type","application/json");
    if(u.pathname==="/rest/v1/scripture_edition_chapters"){
      const valid=u.searchParams.get("source_book_key")==="eq."+slug&&u.searchParams.get("chapter_number")==="eq.1"&&u.searchParams.get("edition.work.slug")==="eq."+slug;
      if(u.searchParams.get("select")?.includes("units:"))return res.end(JSON.stringify(valid&&u.searchParams.get("edition.edition_slug")==="eq.dxt-2026"?payload:null));
      return res.end(JSON.stringify(valid?[{source_chapter_key:chapter.source_chapter_key,edition:meta}]:[]));
    }
    return res.end("[]");
  });
  api.listen(4567,"127.0.0.1");await once(api,"listening");
  const base="http://127.0.0.1:4568";
  app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p","4568"],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_SCRIPTURE_EDITIONS_ENABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:4567",NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},stdio:"inherit"});
  let ready=false;for(let i=0;i<80&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(2500)})).ok;}catch{}if(!ready)await sleep(150);}assert(ready);
  browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
  for(const width of [320,390,768,1280]){
    const page=await browser.newPage({viewport:{width,height:850},hasTouch:width<768,isMobile:width<768,reducedMotion:"reduce"});
    console.log("Testing width",width);page.setDefaultTimeout(12000);const errors=[];page.on("pageerror",e=>errors.push(e.message));await page.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
    await page.goto(base+"/browse/"+expected.category);await page.getByRole("heading",{name:slug==="didache"?expected.title:"Pearl of Great Price",exact:true}).first().waitFor();
    assert(await page.getByRole("link",{name:new RegExp(expected.title)}).count()>0);
    await page.goto(base+"/read/"+slug+"/1?resume=0");await page.locator('[id="'+expected.osis+'.1.1"]').waitFor();
    const menu=page.getByRole("button",{name:"Page options",exact:true});if(await menu.isVisible())await menu.click();
    await page.getByRole("button",{name:"Reader options",exact:true}).click();
    const pane=page.getByRole("dialog",{name:"Reader options",exact:true});
    await pane.getByRole("combobox",{name:"Translation edition"}).click();
    await pane.getByRole("option",{name:"DrashX Translation (DXT 2026) · with notes",exact:true}).click();
    await page.waitForURL("**/read/"+slug+"/1/edition/dxt-2026");
    const source=page.locator("[data-source-edition=dxt-2026]");await source.getByText(noted.body,{exact:true}).first().waitFor();
    await source.getByText(noted.anchors[0].verse.original_text,{exact:true}).first().waitFor();
    await source.getByText("Footnotes ("+noted.notes.length+")",{exact:true}).first().click();
    await source.getByText(noted.notes[0].body,{exact:true}).waitFor();
    await source.getByText(expected.attribution).waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
    assert.deepEqual(errors,[]);
    await page.close();console.log(width,slug,"catalog, canonical reader, source-edition choice, historical witness, DXT notes and attribution PASS");
  }
}finally{await browser?.close();if(app?.exitCode===null){app.kill();await once(app,"exit").catch(()=>{})}api?.close();await db.close()}

// Real existing recursive catalog SQL with nine synthetic levels and sibling
// pages. No corpus import or live database access.
import assert from "node:assert/strict";
import {readFile,readdir} from "node:fs/promises";
import {createServer} from "node:http";
import {once} from "node:events";
import {spawn} from "node:child_process";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
if(!process.env.DRASHX_PGLITE_MODULE)throw Error("Set isolated DRASHX_PGLITE_MODULE");
const {PGlite}=await import(process.env.DRASHX_PGLITE_MODULE),db=new PGlite();
let fixture,next,browser;let serial=Promise.resolve();
function anon(sql,args=[]){const task=serial.then(async()=>{await db.exec("begin; set local role anon");try{const r=await db.query(sql,args);await db.exec("commit");return r.rows;}catch(err){await db.exec("rollback");throw err;}});serial=task.catch(()=>{});return task;}
const slugs=["order","tractate","folio","side","unit","unit","discussion","subsection","line"];
const titles=["Order","Tractate","Folio","Side","First unit","Second unit","Discussion","Subsection","Ninth level"];
try{
 await db.exec(await readFile("supabase/tests/auth_stub.sql","utf8"));await db.exec("create role supabase_auth_admin nologin; alter default privileges in schema public grant execute on functions to anon,authenticated,service_role;");
 for(const f of (await readdir("supabase/migrations")).filter(x=>x.endsWith(".sql")).sort())await db.exec(await readFile("supabase/migrations/"+f,"utf8"));
 const work=(await db.query("insert into public.works(slug,title,language_code,direction,license,source_url,attribution,sort_order) values('qa-deep-work','Synthetic deep work','he','rtl','public-domain','https://example.invalid','Synthetic attribution',749999) returning id")).rows[0].id;
 let parent=null,levelEight;
 for(let i=0;i<slugs.length;i++){
  parent=(await db.query("insert into public.sections(work_id,parent_id,kind,slug,title,sort_order) values($1,$2,'chapter',$3,$4,1) returning id",[work,parent,slugs[i],titles[i]])).rows[0].id;
  if(i===7)levelEight=parent;
 }
 await db.query("insert into public.section_texts(section_id,language_code,direction,body) values($1,'he','rtl','טקסט בדיקה'),($1,'en','ltr','Exact ninth-level test passage')",[parent]);
 for(let i=2;i<=41;i++)await db.query("insert into public.sections(work_id,parent_id,kind,slug,title,sort_order) values($1,$2,'chapter',$3,$4,$5)",[work,levelEight,"extra-"+i,"Sibling "+i,i]);
 const other=(await db.query("insert into public.sections(work_id,kind,slug,title,sort_order) values($1,'chapter','other','Other branch',2) returning id",[work])).rows[0].id;
 const wrong=(await db.query("insert into public.sections(work_id,parent_id,kind,slug,title,sort_order) values($1,$2,'chapter','line','Wrong branch line',1) returning id",[work,other])).rows[0].id;
 await db.query("insert into public.section_texts(section_id,language_code,direction,body) values($1,'en','ltr','Wrong branch passage')",[wrong]);
 fixture=createServer(async(req,res)=>{
  const url=new URL(req.url,"http://localhost"),name=url.pathname.split("/").at(-1),eq=key=>url.searchParams.get(key)?.replace(/^eq\./,"");
  const send=(body,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(body))body=body[0]??null;return res.writeHead(status,{"content-type":"application/json"}).end(JSON.stringify(body));};
  try{
   if(url.pathname==="/auth/v1/user")return send({message:"No user"},401);
   if(name==="read_section_path"||name==="section_work_language_availability"||name==="section_translation_capability"){
    let raw="";for await(const chunk of req)raw+=chunk;const args=JSON.parse(raw);
    if(name==="read_section_path")return send((await anon("select public.read_section_path($1,$2) result",[args.p_work_id,args.p_slugs]))[0].result);
    if(name==="section_work_language_availability")return send(await anon("select * from public.section_work_language_availability($1)",[args.p_work_ids]));
    return send(false);
   }
   if(name==="works"){
    if(eq("slug"))return send(await anon("select id,slug,title,language_code,license,attribution from public.works where slug=$1",[eq("slug")]));
    return send(await anon("select id,slug,title,language_code from public.works w where exists(select 1 from public.sections s where s.work_id=w.id and s.parent_id is null)"));
   }
   if(name==="sections"){
    const offset=Number(url.searchParams.get("offset")||0),limit=Number(url.searchParams.get("limit")||41);
    return send(await anon("select id,slug,title,kind from public.sections where work_id=$1 and parent_id is not distinct from $2::bigint order by sort_order,id offset $3 limit $4",[eq("work_id"),url.searchParams.get("parent_id")==="is.null"?null:eq("parent_id"),offset,limit]));
   }
   if(name==="section_texts")return send(await anon("select language_code,direction,body from public.section_texts where section_id=$1 order by language_code",[eq("section_id")]));
   return send([]);
  }catch(err){console.error("fixture",name,err.message);return send({message:"Synthetic failure"},500);}
 });
 fixture.listen(Number(process.env.DRASHX_TEST_API_PORT||0),"127.0.0.1");await once(fixture,"listening");
 const port=Number(process.env.DRASHX_TEST_PORT||4399),base="http://127.0.0.1:"+port,root=base+"/read/sections/qa-deep-work",deep=root+"/"+slugs.join("/");
 next=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+fixture.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},stdio:"inherit"});
 for(let i=0;i<100;i++){try{if((await fetch(base+"/read/sections")).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const [width,scheme] of [[320,"dark"],[390,"light"],[768,"dark"],[1280,"light"]]){
  const page=await browser.newPage({viewport:{width,height:850},isMobile:width<768,hasTouch:width<768,colorScheme:scheme});
  await page.goto(deep);
  await page.getByRole("heading",{name:"Ninth level",exact:true}).waitFor();
  const breadcrumbs=page.getByRole("navigation",{name:"Breadcrumbs"});
  assert.equal(await breadcrumbs.locator("li").count(),11);
  assert.equal(await breadcrumbs.locator('[aria-current="page"]').innerText(),"Ninth level");
  assert(await page.locator('section[lang="he"][dir="rtl"]').getByText("טקסט בדיקה").isVisible());
  assert(await page.getByText("Exact ninth-level test passage",{exact:true}).isVisible());
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await breadcrumbs.getByRole("link",{name:"Subsection",exact:true}).click();
  await page.getByRole("heading",{name:"Subsection",exact:true}).waitFor();
  await page.getByRole("link",{name:"Next sections",exact:true}).click();
  await page.getByRole("link",{name:"Sibling 41",exact:true}).waitFor();
  assert.equal(await page.getByRole("link",{name:"Ninth level",exact:true}).count(),0);
  await page.getByRole("link",{name:"Previous sections",exact:true}).click();
  await page.getByRole("link",{name:"Ninth level",exact:true}).click();
  await page.getByText("Exact ninth-level test passage",{exact:true}).waitFor();
  console.log(width+"px "+scheme+": nine levels, full breadcrumbs, RTL, sibling paging and return PASS");
  await page.close();
 }
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await page.goto(root+"/other/line");await page.getByText("Wrong branch passage",{exact:true}).waitFor();
 await page.goto(root+"/order/line");await page.getByText("Page not found",{exact:true}).waitFor();
 await page.goto(base+"/read/genesis/1?resume=0");await page.getByRole("heading",{name:"Genesis 1",exact:true,level:1}).waitFor();
 assert(await page.locator('[id="Gen.1.1"]').isVisible());
 assert.equal(await page.getByText("Exact ninth-level test passage",{exact:true}).count(),0);
 console.log("Exact parent chain rejects cross-branch path; normal Genesis verse reader unaffected PASS");
}finally{await browser?.close();if(next&&next.exitCode===null){next.kill();await once(next,"exit").catch(()=>{});}fixture?.closeAllConnections();fixture?.close();await db.close();}

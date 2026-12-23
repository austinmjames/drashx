// Actual reader on disposable synthetic original-English corpus.
// Optional checked 1920 source candidate stays disposable; no hosted database access.
import assert from "node:assert/strict";
import {readFile,readdir} from "node:fs/promises";
import {createServer} from "node:http";
import {once} from "node:events";
import {spawn} from "node:child_process";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
if(!process.env.DRASHX_PGLITE_MODULE)throw Error("Set isolated DRASHX_PGLITE_MODULE");
const {PGlite}=await import(process.env.DRASHX_PGLITE_MODULE),db=new PGlite();
const real=process.env.DRASHX_BOM_1920_BUNDLE?JSON.parse(await readFile(process.env.DRASHX_BOM_1920_BUNDLE,"utf8")):null;
let fixture,next,browser;let serial=Promise.resolve();
function anon(sql,args=[]){const task=serial.then(async()=>{await db.exec("begin; set local role anon");try{const r=await db.query(sql,args);await db.exec("commit");return r.rows;}catch(err){await db.exec("rollback");throw err;}});serial=task.catch(()=>{});return task;}
try{
 await db.exec(await readFile("supabase/tests/auth_stub.sql","utf8"));await db.exec("create role supabase_auth_admin nologin; alter default privileges in schema public grant execute on functions to anon,authenticated,service_role;");
 for(const f of (await readdir("supabase/migrations")).filter(x=>x.endsWith(".sql")).sort())await db.exec(await readFile("supabase/migrations/"+f,"utf8"));
 if(!process.env.DRASHX_LDS_FIXTURE_SQL)throw Error("Set offline synthetic SQL path");
 const sql=await readFile(process.env.DRASHX_LDS_FIXTURE_SQL,"utf8");assert(sql.includes("qa-lds-historical-fixture")&&!sql.includes("book-of-mormon-1830"));await db.exec(sql);
 assert.equal((await db.query("select count(*)::int n from public.sections s join public.works w on w.id=s.work_id where w.slug='qa-lds-historical-fixture'")).rows[0].n,5);
 assert.equal((await db.query("select count(*)::int n from public.works where slug in ('book-of-mormon-1830','doctrine-and-covenants-1921')")).rows[0].n,0);
 if(real){
  assert.equal(real.slug,"book-of-mormon-1920");const realSQL=await readFile(process.env.DRASHX_BOM_1920_SQL,"utf8");await db.exec(realSQL);
  const rows=(await db.query("select b.slug book,c.slug chapter,t.language_code,t.direction,t.body from public.works w join public.sections b on b.work_id=w.id and b.parent_id is null join public.sections c on c.parent_id=b.id join public.section_texts t on t.section_id=c.id where w.slug='book-of-mormon-1920' order by b.sort_order,c.sort_order")).rows;
  assert.equal(rows.length,239);let i=0,count=0;
  for(const b of real.books)for(const c of b.chapters){const r=rows[i++];assert.equal(r.book,b.slug);assert.equal(r.chapter,"chapter-"+c.number);assert.equal(r.language_code,"en");assert.equal(r.direction,"ltr");assert.equal(r.body,c.verses.map(v=>v.number+" "+v.text).join("\n\n"));count+=c.verses.length;}assert.equal(count,6604);
  await assert.rejects(db.exec(realSQL));await db.exec("rollback"); // duplicate slug never overwrites
  console.log("1920 native schema: exact 15 books / 239 chapters / 6604 passages and duplicate import denied PASS");
 }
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
 const port=Number(process.env.DRASHX_TEST_PORT||4399),base="http://127.0.0.1:"+port,root=base+"/read/sections/qa-lds-historical-fixture";
 next=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+fixture.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},stdio:"inherit"});
 for(let i=0;i<100;i++){try{if((await fetch(base+"/read/sections")).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
 browser=await chromium.launch(process.env.DRASHX_LDS_CHROMIUM?{executablePath:process.env.DRASHX_LDS_CHROMIUM,args:["--no-sandbox","--disable-gpu","--disable-dev-shm-usage"]}:{executablePath:await bundled.executablePath(),args:bundled.args});
 for(const [width,scheme] of [[320,"dark"],[390,"light"],[768,"dark"],[1280,"light"]]){
  const page=await browser.newPage({viewport:{width,height:850},isMobile:width<768,hasTouch:width<768,colorScheme:scheme});
  await page.goto(base+"/read/sections");await page.getByRole("link",{name:/Synthetic historical corpus fixture/}).click();await page.getByRole("link",{name:"First sample book",exact:true}).click();await page.getByRole("link",{name:"Chapter 1",exact:true}).click();
  const article=page.getByRole("article",{name:"Section text"});await article.waitFor();assert.equal(await article.locator('section[lang="en"][dir="ltr"]').count(),1);assert.equal(await article.locator('[data-section-text-role="original"]').innerText(),"1 Synthetic English original sentence.\n\n2 Synthetic follow-up sentence.");assert.equal(await article.locator('[data-section-text-role="translation"]').count(),0);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.goto(root+"/second-book/chapter-1");await page.getByText("1 Synthetic distinct book.",{exact:true}).waitFor();
  if(real){
   await page.goto(base+"/read/sections");await page.getByRole("link",{name:/Book of Mormon · 1920 edition/}).click();await page.getByRole("link",{name:"1 Nephi",exact:true}).click();await page.getByRole("link",{name:"Chapter 1",exact:true}).click();
   const reading=page.getByRole("article",{name:"Section text"});await reading.waitFor();assert.equal(await reading.locator('[data-section-text-role="translation"]').count(),0);assert.equal(await reading.locator('[data-section-text-role="original"]').innerText(),real.books[0].chapters[0].verses.map(v=>v.number+" "+v.text).join("\n\n").trim());
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await page.goto(base+"/read/sections/book-of-mormon-1920/alma/chapter-32");const alma=page.getByRole("article",{name:"Section text"});await alma.waitFor();assert.equal(await alma.locator('[data-section-text-role="original"]').innerText(),real.books.find(b=>b.slug==="alma").chapters[31].verses.map(v=>v.number+" "+v.text).join("\n\n").trim());assert.equal(await alma.locator('[data-section-text-role="translation"]').count(),0);
   await page.goto(base+"/read/sections/book-of-mormon-1920/moroni/chapter-10");await page.getByRole("article",{name:"Section text"}).waitFor();
   await page.getByText(/BYU OpenScripture transcription/).first().waitFor();
   console.log(width+"px "+scheme+": 1920 historical reader, original-only, exact verse numbering/attribution PASS");
  }
  await page.goto(base+"/read/sections/book-of-mormon-1830");await page.getByText("Page not found",{exact:true}).waitFor();
  await page.goto(base+"/read/sections/doctrine-and-covenants-1921");await page.getByText("Page not found",{exact:true}).waitFor();
  console.log(width+"px "+scheme+": synthetic original-English chapter/labels and held corpus absent PASS");await page.close();
 }
 await db.exec("begin;set local role anon");try{await assert.rejects(db.exec("insert into public.sections(work_id,parent_id,kind,slug,title,sort_order) select id,null,'book','forged','Forged',9 from public.works where slug='qa-lds-historical-fixture'"));}finally{await db.exec("rollback");}
 console.log("Catalog anonymous write denied; no hosted corpus installed PASS");
}finally{await browser?.close();if(next&&next.exitCode===null){next.kill();await once(next,"exit").catch(()=>{});}fixture?.closeAllConnections();fixture?.close();await db.close();}

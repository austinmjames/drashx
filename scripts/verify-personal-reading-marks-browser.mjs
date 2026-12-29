// Isolated synthetic PGlite + loopback PostgREST shim. No hosted calls.
import assert from "node:assert/strict";
import {readFile,readdir} from "node:fs/promises";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
if(!process.env.DRASHX_PGLITE_MODULE)throw Error("Provide isolated PGlite module");
const {PGlite}=await import(process.env.DRASHX_PGLITE_MODULE),db=new PGlite();
await db.exec(await readFile("supabase/tests/auth_stub.sql","utf8"));
for(const file of (await readdir("supabase/migrations")).filter(f=>f.endsWith(".sql")).sort())await db.exec(await readFile("supabase/migrations/"+file,"utf8"));
await db.exec("update private.personal_reading_mark_controls set enabled=true where singleton");
const A="18010000-0000-4000-8000-000000000001",B="18010000-0000-4000-8000-000000000002";
const users=new Map([A,B].map((id,i)=>[id,{id,email:`synthetic-${i}@example.invalid`,aud:"authenticated",role:"authenticated",app_metadata:{},user_metadata:{}}]));
await db.query("insert into auth.users(id) values($1),($2)",[A,B]);
await db.exec(`
 insert into public.chapters(book_id,number) select id,1 from public.books where slug='genesis' on conflict do nothing;
 insert into public.verses(chapter_id,number,osis_id,original_text) select c.id,n,b.osis_code||'.1.'||n,'Synthetic anchor' from public.chapters c join public.books b on b.id=c.book_id cross join generate_series(1,31)n where b.slug='genesis' and c.number=1 on conflict do nothing;
`);
const encode=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
function session(id){const user=users.get(id),expires_at=Math.floor(Date.now()/1000)+3600;return "base64-"+encode({access_token:[encode({alg:"HS256"}),encode({sub:id,exp:expires_at}),"fixture"].join("."),expires_at,refresh_token:"fixture",user});}
function who(req){try{const id=JSON.parse(Buffer.from((req.headers.authorization||"").split(".")[1],"base64url")).sub;return users.has(id)?id:null;}catch{return null;}}
let chain=Promise.resolve(),fail=false;
function asActor(id,sql,params=[]){
 const work=async()=>{await db.exec("begin;set local role "+(id?"authenticated":"anon"));try{await db.query("select set_config('request.jwt.claim.sub',$1,true)",[id??""]);const r=await db.query(sql,params);await db.exec("commit");return r.rows;}catch(e){await db.exec("rollback");throw e;}};
 const result=chain.then(work);chain=result.catch(()=>{});return result;
}
const eq=(q,k)=>q.get(k)?.startsWith("eq.")?q.get(k).slice(3):null;
const ids=(q,k)=>q.get(k)?.match(/^in\.\((\d+(?:,\d+)*)\)$/)?.[1].split(",").map(Number)??[];
const fields="id,kind,chapter_id,start_verse_id,end_verse_id,edition_slug,layer,source_digest,start_offset,end_offset,color,created_at";
const insertable=["chapter_id","start_verse_id","end_verse_id","kind","edition_slug","layer","source_digest","start_offset","end_offset","color"];
const legacy=documentBySlug("privacy"),privacy={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(s=>s.heading==="Cookies and analytics"?{...s,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:s)};
const legalFixture=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(privacy),requires_acceptance:true}];
const api=createServer(async(req,res)=>{
 const url=new URL(req.url,"http://127.0.0.1"),name=url.pathname.split("/").at(-1),q=url.searchParams,id=who(req);
 const send=(value,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(value))value=value[0]??null;res.writeHead(status,{"Content-Type":"application/json"}).end(JSON.stringify(value));};
 const body=async()=>{const parts=[];for await(const chunk of req)parts.push(chunk);return parts.length?JSON.parse(Buffer.concat(parts)):{};};
 try{
  if(name==="personal_reading_marks_available")return send((await asActor(id,"select public.personal_reading_marks_available() enabled"))[0].enabled);
  if(name==="user")return id?send(users.get(id)):send({message:"Sign in required"},401);
  if(name==="legal_documents")return send(legalFixture);
  if(name==="legal_acceptances")return send(id?["terms","privacy","acceptable-use"].map(slug=>({slug,version:slug==="privacy"?notice.version:"2026-12-14.2"})):[]);
  if(name==="profiles")return send(id?[{id,full_name:"Synthetic reader",details_prompted_at:"2026-01-01"}]:[]);
  if(name==="books"&&eq(q,"slug"))return send(await asActor(id,"select id from public.books where slug=$1",[eq(q,"slug")]));
  if(name==="chapters"&&eq(q,"book_id")&&eq(q,"number"))return send(await asActor(id,"select id from public.chapters where book_id=$1 and number=$2",[Number(eq(q,"book_id")),Number(eq(q,"number"))]));
  if(name==="chapters"&&ids(q,"id").length)return send(await asActor(id,"select c.id,c.number,json_build_object('slug',b.slug) books from public.chapters c join public.books b on b.id=c.book_id where c.id=any($1::bigint[])",[ids(q,"id")]));
  if(name==="verses"&&eq(q,"chapter_id"))return send(await asActor(id,"select id,osis_id from public.verses where chapter_id=$1",[Number(eq(q,"chapter_id"))]));
  if(name==="verses"&&ids(q,"id").length)return send(await asActor(id,"select id,chapter_id,osis_id,number,suffix from public.verses where id=any($1::bigint[])",[ids(q,"id")]));
  if(name==="personal_reading_marks"){
    if(fail)return send({code:"XX000",message:"Synthetic failure"},500);
    if(req.method==="POST"){const p=await body();assert(Object.keys(p).every(k=>insertable.includes(k)));const keys=Object.keys(p);return send(await asActor(id,`insert into public.personal_reading_marks(${keys.join(",")}) values(${keys.map((_,i)=>"$"+(i+1)).join(",")}) returning ${fields}`,keys.map(k=>p[k])),201);}
    if(req.method==="PATCH"){const p=await body();assert.deepEqual(Object.keys(p),["color"]);return send(await asActor(id,"update public.personal_reading_marks set color=$1 where id=$2 and user_id=$3 and kind='highlight' returning id,color",[p.color,eq(q,"id"),eq(q,"user_id")]));}
    if(req.method==="DELETE")return send(await asActor(id,"delete from public.personal_reading_marks where id=$1 and user_id=$2 returning id",[eq(q,"id"),eq(q,"user_id")]));
    if(eq(q,"chapter_id"))return send(await asActor(id,`select ${fields} from public.personal_reading_marks where user_id=$1 and chapter_id=$2 limit 2001`,[eq(q,"user_id"),Number(eq(q,"chapter_id"))]));
    return send(await asActor(id,`select ${fields} from public.personal_reading_marks where user_id=$1 order by created_at desc,id asc limit $2 offset $3`,[eq(q,"user_id"),Number(q.get("limit")??31),Number(q.get("offset")??0)]));
  }
  return send([]);
 }catch(e){console.error("fixture",name,e.code,e.message?.slice(0,200));return send({code:e.code??"XX000",message:"Fixture database error"},e.code==="42501"?403:400);}
});
const apiPort=Number(process.env.DRASHX_FIXTURE_API_PORT??4873),appPort=String(process.env.DRASHX_TEST_PORT??4874);
api.listen(apiPort,"127.0.0.1");await once(api,"listening");const base=`http://127.0.0.1:${appPort}`;
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",appPort],{env:{...process.env,DRASHX_PERSONAL_READING_MARKS_ENABLED:"1",NEXT_TELEMETRY_DISABLED:"1",NEXT_PUBLIC_SUPABASE_URL:`http://127.0.0.1:${apiPort}`,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},stdio:"inherit"});
let browser;
try{
 let ready=false;for(let i=0;i<80&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(3000)})).ok;}catch{await sleep(200);}}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const width of [320,390,768,1280]){
  const c=await browser.newContext({viewport:{width,height:850},hasTouch:width<768,colorScheme:width===390?"dark":"light",serviceWorkers:"block"});await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());await c.addCookies([{name:"sb-127-auth-token",value:session(A),url:base}]);
  const page=await c.newPage();page.setDefaultTimeout(25000);await page.goto(base+"/read/genesis/1");
  const first=page.locator('[id="Gen.1.1"]');try{await first.getByRole("button",{name:/Save passage/}).click();}catch(e){console.log("PAGE",page.url(),(await page.locator("body").innerText()).slice(0,1200));console.log("ACTIONS",await page.locator("button").evaluateAll(els=>els.map(e=>e.getAttribute("aria-label")).filter(Boolean).slice(0,20)));throw e;}const modal=page.getByRole("dialog");await modal.getByRole("combobox",{name:"Through verse"}).selectOption("Gen.1.2");await modal.getByRole("button",{name:"Save bookmark"}).click();await modal.getByText("Saved privately.",{exact:true}).waitFor();
  await modal.getByRole("button",{name:"Translation",exact:true}).click();await modal.getByRole("button",{name:"Highlight whole verse"}).click();await modal.getByText("Yellow translation highlight",{exact:true}).waitFor();await modal.getByRole("button",{name:"Close saved passage"}).click();
  await first.locator('mark[data-personal-highlight="yellow"]').first().waitFor();
  await first.getByRole("button",{name:/Save passage/}).click();await modal.getByText("Yellow translation highlight",{exact:true}).waitFor();const saved=modal.getByRole("region",{name:"Saved marks"});await saved.getByRole("button",{name:"Green",exact:true}).click();await modal.getByText("Green translation highlight",{exact:true}).waitFor();
  await modal.getByRole("button",{name:"Original",exact:true}).click();const selected=modal.locator("textarea");await selected.focus();await selected.evaluate(el=>{el.setSelectionRange(0,el.value.indexOf(" "));el.dispatchEvent(new PointerEvent("pointerup",{bubbles:true}));});assert(await selected.evaluate(el=>el.selectionEnd>el.selectionStart));await modal.getByRole("button",{name:"Highlight selected text"}).click();await modal.getByText("Yellow original highlight",{exact:true}).waitFor();await modal.getByRole("button",{name:"Close saved passage"}).click();
  await first.locator('button[data-word-study] mark').first().waitFor();
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  const response=await page.evaluate(async()=>{const r=await fetch("/api/account/reading-marks?book=genesis&chapter=1");return {status:r.status,cache:r.headers.get("cache-control"),data:await r.json()};});assert.equal(response.status,200);assert.match(response.cache,/no-store/);assert.equal(response.data.marks.length,3);const foreignId=response.data.marks[0].id;
  await page.goto(base+"/research/resources");await page.getByRole("link",{name:/Saved passages/}).click();await page.getByRole("heading",{name:"Saved passages"}).waitFor();await page.getByText("Bookmark",{exact:true}).waitFor();assert.equal(await page.getByRole("button",{name:/Remove Genesis/}).count(),3);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await c.addCookies([{name:"sb-127-auth-token",value:session(B),url:base}]);await page.reload();await page.getByText(/No saved passages/).waitFor();const denied=await page.evaluate(async id=>{const r=await fetch("/api/account/reading-marks",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({id})});return r.status;},foreignId);assert.equal(denied,404);
  await c.addCookies([{name:"sb-127-auth-token",value:session(A),url:base}]);await page.reload();await page.getByText("Bookmark",{exact:true}).waitFor();
  // Persisted owner marks, then remove from saved list, explicit foreign denial.
  for(let n=3;n>0;n--){await page.getByRole("button",{name:/Remove Genesis/}).first().click();await page.waitForFunction(n=>document.querySelectorAll('button[aria-label^="Remove Genesis"]').length===n,n-1);}
  if(width===1280){
   await page.goto(base+"/read/genesis/1");
   const wrong=await page.evaluate(async()=>{const r=await fetch("/api/account/reading-marks",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({kind:"highlight",book:"genesis",chapter:1,start:"Gen.1.1",end:"Gen.1.1",edition:"standard",layer:"translation",startOffset:0,endOffset:1,sourceDigest:"a".repeat(64),color:"yellow"})});return r.status;});assert.equal(wrong,409);
   const cross=await page.evaluate(async()=>{const r=await fetch("/api/account/reading-marks",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({kind:"bookmark",book:"genesis",chapter:1,start:"Gen.1.1",end:"Gen.2.1"})});return r.status;});assert.equal(cross,400);
   const anchor=(await db.query("select id,chapter_id from public.verses where osis_id='Gen.1.1'")).rows[0];
   await asActor(A,"insert into public.personal_reading_marks(chapter_id,start_verse_id,end_verse_id,kind,edition_slug,layer,source_digest,start_offset,end_offset,color) values($1,$2,$2,'highlight','standard','translation',$3,0,1,'yellow')",[anchor.chapter_id,anchor.id,"a".repeat(64)]);
   await page.reload();const first=page.locator('[id="Gen.1.1"]');await first.getByRole("button",{name:/Save passage/}).click();const m=page.getByRole("dialog");await m.getByText("Source changed; highlight hidden.",{exact:true}).waitFor();assert.equal(await first.locator("mark[data-personal-highlight]").count(),0);
   fail=true;await m.getByRole("button",{name:"Remove saved mark"}).click();await m.getByRole("alert").waitFor();fail=false;await m.getByRole("button",{name:"Remove saved mark"}).click();await m.getByText("Removed.",{exact:true}).waitFor();assert.equal((await db.query("select id from public.personal_reading_marks")).rows.length,0);
   await m.getByRole("button",{name:"Close saved passage"}).click();
   const cookie="sb-127-auth-token="+session(A);const origin=await fetch(base+"/api/account/reading-marks",{method:"POST",headers:{cookie,"Content-Type":"application/json","Origin":"https://example.invalid"},body:"{}"});assert.equal(origin.status,403);
   console.log("PASS stale source hidden, rejected stale/cross-chapter requests, failure retry, cross-origin denial, cleanup");
  }
  await c.close();console.log("PASS width",width,"private bookmark range, original and translated highlights, recolor, list, ownership isolation and removal");
 }
 const guest=await browser.newPage();await guest.goto(base+"/read/genesis/1");assert.equal(await guest.getByRole("button",{name:/Save passage/}).count(),0);assert.equal((await fetch(base+"/api/account/reading-marks?page=1")).status,401);await guest.close();
 console.log("PASS guest denial");
 await db.exec("update private.personal_reading_mark_controls set enabled=false where singleton");
 const disabled=await browser.newContext();await disabled.addCookies([{name:"sb-127-auth-token",value:session(A),url:base}]);const p=await disabled.newPage();await p.goto(base+"/read/genesis/1");await p.locator('[id="Gen.1.1"]').waitFor();assert.equal(await p.getByRole("button",{name:/Save passage/}).count(),0);const disabledResponse=await p.evaluate(async()=>{const r=await fetch("/api/account/reading-marks?page=1");return r.status;});assert.equal(disabledResponse,404);await disabled.close();console.log("PASS database gate disables API and public reader UI even while deployment flag is on");
}finally{await browser?.close();app.kill();api.close();await db.close();}

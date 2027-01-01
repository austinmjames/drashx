// Exact optimized app backed by isolated full-migration PGlite. No hosted login,
// email or payment provider, no real user data. All fixture state disappears.
import assert from "node:assert/strict";
import {readFile,readdir} from "node:fs/promises";
import {createServer,request as httpRequest} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import {chromium} from "playwright-core";
import {readFileSync,mkdirSync} from "node:fs";
import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
if(!process.env.DRASHX_PGLITE_MODULE)throw Error("Set DRASHX_PGLITE_MODULE");
const {PGlite}=await import(process.env.DRASHX_PGLITE_MODULE),db=new PGlite();
await db.exec(await readFile("supabase/tests/auth_stub.sql","utf8"));
for(const f of (await readdir("supabase/migrations")).filter(f=>f.endsWith(".sql")).sort())await db.exec(await readFile("supabase/migrations/"+f,"utf8"));
await db.exec("alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz,add column if not exists banned_until timestamptz,add column if not exists raw_app_meta_data jsonb default '{}'");
const id=n=>"27510000-0000-4000-8000-"+String(n).padStart(12,"0"),owner=id(1),reader=id(2),outsider=id(3);
const users=new Map([owner,reader,outsider].map((id,i)=>[id,{id,email:`photo-notes-browser-${i}@example.invalid`,aud:"authenticated",role:"authenticated",app_metadata:{},user_metadata:{}}]));
for(const [id,u] of users)await db.query("insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())",[id,u.email]);
await db.exec("insert into public.legal_acceptances(user_id,slug,version) select u.id,d.slug,d.version from auth.users u cross join(select distinct on(slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d");
await db.exec(`insert into public.projects(slug,title,owner_id) values('photo-fixture','Photo fixture','${owner}');
 insert into public.project_members(project_id,user_id,role) select id,'${reader}','viewer' from public.projects where slug='photo-fixture';
 insert into public.works(slug,title,language_code,direction,license,source_url,attribution,sort_order) values('tanakh','Hebrew Bible','he','rtl','public-domain','https://example.com','Test',1),('nt','New Testament','grc','ltr','public-domain','https://example.com','Test',2) on conflict do nothing;
 insert into public.translations(slug,title,language_code,license,source_url,attribution) values('jps-1917','JPS','en','public-domain','https://example.com','Test'),('web','WEB','en','public-domain','https://example.com','Test') on conflict do nothing;
 insert into public.books(work_id,slug,title,abbreviation,osis_code,sort_order) select id,'genesis','Genesis','Gen','Gen',1 from public.works where slug='tanakh' on conflict do nothing;
 insert into public.books(work_id,slug,title,abbreviation,osis_code,sort_order) select id,'john','John','John','John',43 from public.works where slug='nt' on conflict do nothing;
 insert into public.chapters(book_id,number) select id,1 from public.books where osis_code in ('Gen','John') on conflict do nothing;
 insert into public.verses(chapter_id,number,osis_id,original_text) select c.id,n,b.osis_code||'.1.'||n,case b.osis_code when 'Gen' then 'בְּרֵאשִׁ֖ית '||n else 'Ἐν ἀρχῇ '||n end from public.chapters c join public.books b on b.id=c.book_id,generate_series(1,5) n where b.osis_code in ('Gen','John') and c.number=1 on conflict do nothing;
 insert into public.verse_translations(verse_id,translation_id,body) select v.id,t.id,'English '||v.osis_id from public.verses v join public.translations t on t.slug=case when v.osis_id like 'Gen%' then 'jps-1917' else 'web' end where v.osis_id ~ '^(Gen|John)\\.1\\.' on conflict do nothing;
 update private.project_import_controls set preview_enabled=true,commit_enabled=true;`);
const project=Number((await db.query("select id from public.projects where slug='photo-fixture'")).rows[0].id);
const pro=on=>db.query("update auth.users set raw_app_meta_data=$2 where id=$1",[owner,JSON.stringify(on?{drashx_pro_for_owned_projects:true}:{})]);
const enc=x=>Buffer.from(JSON.stringify(x)).toString("base64url");
const session=id=>{const expires_at=Math.floor(Date.now()/1000)+3600;return "base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:id,exp:expires_at}),"fixture"].join("."),expires_at,refresh_token:"fixture",user:users.get(id)});};
const who=req=>{try{const id=JSON.parse(Buffer.from((req.headers.authorization||"").split(".")[1],"base64url")).sub;return users.has(id)?id:null;}catch{return null;}};
function asActor(id,sql,params=[],write=false){
 const work=async()=>{await db.exec("begin;set local role "+(id?"authenticated":"anon"));try{
  await db.query("select set_config('request.jwt.claim.sub',$1,true)",[id??""]);const q=await db.query(sql,params);
  await db.exec(write?"commit":"rollback");return q.rows[0]?.data??null;
 }catch(e){await db.exec("rollback");throw e;}};
 const result=chain.then(work);chain=result.catch(()=>{});return result;
}
const legacy=documentBySlug("privacy"),privacy={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(s=>s.heading==="Cookies and analytics"?{...s,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:s)};
const legal=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(privacy),requires_acceptance:true}];
const rpcs={project_import_pro:["p_project"],project_import_commit_available:["p_project","p_kind"],project_import_preview_available:["p_project"],project_import_catalog:["p_project","p_kind","p_chapters"],project_import_snapshot:["p_project","p_kind","p_verses","p_sources"],project_import_receipt:["p_project","p_request","p_hash","p_kind","p_numbering"],project_import_recent_receipt:["p_project"],project_import_commit:["p_project","p_request","p_hash","p_kind","p_numbering","p_rows"],project_import_undo:["p_project","p_batch"]};
const writes=new Set(["project_import_commit","project_import_undo"]);let chain=Promise.resolve(),lose=false,hidePassage=false;const calls={},sent=[];
const api=createServer(async(req,res)=>{
 const actor=who(req),url=new URL(req.url,"http://127.0.0.1"),name=url.pathname.split("/").at(-1);
 const send=(v,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(v))v=v[0]??null;res.writeHead(status,{"Content-Type":"application/json"}).end(JSON.stringify(v));};
 try{
  const parts=[];for await(const chunk of req)parts.push(chunk);const p=parts.length?JSON.parse(Buffer.concat(parts)):{};
  if(name==="user")return actor?send(users.get(actor)):send({message:"Sign in required"},401);
  if(name==="profiles")return send(actor?[{id:actor,full_name:"Synthetic notes fixture",details_prompted_at:"2026-01-01"}]:[]);
  if(name==="legal_documents")return send(legal);
  if(name==="legal_acceptances")return send(actor?["terms","privacy","acceptable-use"].map(slug=>({slug,version:slug==="privacy"?notice.version:"2026-12-14.2"})):[]);
  if(name==="projects"||name==="project_members"){const rows=await asActor(actor,`select coalesce(jsonb_agg(to_jsonb(t)),'[]') data from public.${name} t`+(name==="project_members"?" where user_id=auth.uid()":""));return send(rows);}
  if(name==="verses"){if(hidePassage)return send([]);const ids=url.searchParams.get("id").match(/\d+/g).map(Number);return send(await asActor(actor,"select jsonb_agg(jsonb_build_object('id',v.id,'original_text',v.original_text,'verse_translations',(select jsonb_agg(jsonb_build_object('body',t.body)) from public.verse_translations t where t.verse_id=v.id))) data from public.verses v where v.id=any($1)",[ids]));}
  if(rpcs[name]){calls[name]=(calls[name]??0)+1;sent.push(JSON.stringify(p));
   const data=await asActor(actor,`select to_jsonb(public.${name}(${rpcs[name].map((key,i)=>`${key}=>$${i+1}`).join(",")})) data`,rpcs[name].map(key=>["p_chapters","p_rows"].includes(key)?JSON.stringify(p[key]):p[key]),writes.has(name));
   if(lose&&writes.has(name)){lose=false;return send({code:"XX000",message:"Reply lost"},500);}return send(data);}
  return send([]);
 }catch(e){return send({code:e.code??"XX000",message:"Fixture database error"},e.code==="42501"?403:400);}
});
api.listen(4567,"127.0.0.1");await once(api,"listening");
const port="4568",base="http://127.0.0.1:"+port,app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",port],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",DRASHX_PHOTO_NOTES_ENABLED:"1",DRASHX_PROJECT_IMPORT_PREVIEW_ENABLED:"1",DRASHX_PROJECT_IMPORT_COMMIT_ENABLED:"1",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:4567",NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},stdio:"inherit"});
const shots=process.env.DRASHX_SHOTS;if(shots)mkdirSync(shots,{recursive:true});
const axe=readFileSync("node_modules/axe-core/axe.min.js","utf8"),saved=async()=>(await db.query("select v.osis_id place,e.osis_id until,c.body,c.kind from public.commentaries c join public.verses v on v.id=c.verse_id left join public.verses e on e.id=c.end_verse_id where c.project_id=$1 order by v.osis_id,c.id",[project])).rows;
const hebrew="בְּרֵאשִׁ֖ית",markup='<img src=x onerror="window.hacked=1"> and =1+1, "quoted"';
const paste=["```markdown",`- Genesis 1:1 — ${hebrew} ${markup}`,"- John 1:1-3 — λόγος note","- [unanchored] — SECRET loose note","- Genesis 1:9 — Missing verse","- Genesis 1:2 — A word is [unclear]","# Genesis 1:4","- Under a heading","```"].join("\n");
let browser;
try{
 let ready=false;for(let i=0;i<80&&!ready;i++){try{ready=(await fetch(base+"/pricing")).ok;}catch{}await sleep(100);}assert(ready);
 browser=await chromium.launch({executablePath:process.env.DRASHX_CHROMIUM_PATH??await bundled.executablePath(),args:[...bundled.args.filter(a=>!/^--(?:in-process-gpu|use-gl=|use-angle=|enable-unsafe-swiftshader)/.test(a)),"--disable-gpu","--disable-software-rasterizer"]});
 const widths=process.argv.slice(2).map(Number),path="/projects/photo-fixture/import/notes";
 for(const width of widths.length?widths:[320,390,768,1280]){
  await db.query("delete from public.commentaries where project_id=$1",[project]);await pro(false);
  const context=async actor=>{const c=await browser.newContext({viewport:{width,height:900},hasTouch:width<768,colorScheme:width===390||width===1280?"dark":"light",serviceWorkers:"block",permissions:["clipboard-read","clipboard-write"]});await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());if(actor)await c.addCookies([{name:"sb-127-auth-token",value:session(actor),url:base}]);const page=await c.newPage();page.setDefaultTimeout(8000);return page;};
  const p=await context(owner),main=p.locator("main:visible"),errors=[];p.on("pageerror",error=>errors.push(String(error)));
  const check=async name=>{assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+" fits");await p.evaluate(axe);const bad=await p.evaluate(()=>axe.run("main",{runOnly:["wcag2a","wcag2aa"]}).then(r=>r.violations.map(v=>v.id+": "+v.nodes.map(n=>n.target.join(" ")).join(", "))));assert.deepEqual(bad,[],name);if(shots)await p.screenshot({path:`${shots}/notes-${name}-${width}.png`,fullPage:true});};
  for(const actor of [reader,outsider]){const other=await context(actor);await other.goto(base+path);await other.getByRole("heading",{name:"Page not found"}).waitFor();
   assert((await other.evaluate(async path=>(await fetch(path+"/passages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify([{book:"Gen",chapter:1,verse:1}])})).status,path))>=400,"no verse lookup");await other.context().close();}
  assert.equal((await p.goto(base+path)).status(),200);await main.getByRole("link",{name:"See Pro"}).waitFor();assert.equal(await main.getByLabel("Your notes").count(),0);
  const requestPassages=body=>p.evaluate(async ({path,body})=>{const r=await fetch(path+"/passages",{method:"POST",headers:{"Content-Type":"application/json"},body});return {status:r.status,cache:r.headers.get("cache-control")};},{path,body:JSON.stringify(body)});
  assert.equal((await requestPassages([{book:"Gen",chapter:1,verse:1}])).status,403,"Free cannot bypass the Pro page");
  await pro(true);assert.equal((await p.goto(base+"/projects/photo-fixture/import")).status(),200);await main.getByRole("link",{name:"Handwritten notes"}).click();await p.waitForURL("**"+path);
  await main.getByRole("button",{name:"Copy prompt"}).click();assert.match(await p.evaluate(()=>navigator.clipboard.readText()),/^Transcribe only my handwritten/);
  await main.getByLabel("Your notes").fill(paste);await check("paste");const before=sent.length,first=calls.project_import_commit??0;
  const catalogBefore=calls.project_import_catalog??0;
  assert.deepEqual(await requestPassages({oversize:"x".repeat(120001)}),{status:413,cache:"private, no-store"});
  const chunked=await new Promise((resolve,reject)=>{const req=httpRequest(base+path+"/passages",{method:"POST",headers:{"Content-Type":"application/json","Transfer-Encoding":"chunked",Cookie:"sb-127-auth-token="+session(owner),}},res=>{res.resume();res.on("end",()=>resolve(res.statusCode));});req.on("error",reject);req.write("[");req.write(" ".repeat(60000));req.write(" ".repeat(60000));req.end("]");});
  assert.equal(chunked,413,"chunked byte limit also rejects without Content-Length");
  assert.equal(calls.project_import_catalog??0,catalogBefore,"Oversize does not reach catalog");
  hidePassage=true;await main.getByRole("button",{name:"Check notes"}).click();await main.getByText("The verses could not be loaded. Your text is still here. Try again.").waitFor();
  assert.equal(await main.getByLabel("Your notes").inputValue(),paste);assert.equal((await saved()).length,0);assert.equal(await main.getByRole("checkbox").count(),0);hidePassage=false;
  await main.getByRole("button",{name:"Check notes"}).click();await main.getByRole("heading",{name:"Check your notes before adding them"}).waitFor();
  assert(!sent.slice(before).some(body=>/SECRET|heading|λόγος/.test(body)),"only references are looked up");
  const card=n=>main.getByRole("group",{name:"Note "+n,exact:true}),tick=n=>card(n).getByRole("checkbox"),add=main.getByRole("button",{name:/^Add/});
  assert.equal(await main.locator("ol > li").count(),6);assert(await add.isDisabled());for(const n of [1,2,3,4,5,6])assert(!await tick(n).isChecked(),"nothing is ticked for you");
  if(shots)await p.screenshot({path:`${shots}/notes-first-${width}.png`,fullPage:true});await card(1).getByText("English Gen.1.1",{exact:true}).waitFor();await card(2).getByText("English John.1.3",{exact:true}).waitFor();assert.equal(await card(1).locator("[lang=he]").count(),1);assert.equal(await card(2).locator("[lang=grc]").count(),3);
  assert.equal(await main.locator("img").count(),0,"plain text");for(const n of [3,4,5])assert(await tick(n).isDisabled());
  await card(3).getByText("Add the verse this note is about.").waitFor();await card(4).getByText("This verse is not in the Hebrew Bible or New Testament here.").waitFor();await card(5).getByText("Replace the marked words that could not be read.").waitFor();await card(6).getByText("The verse was taken from the line above. Check that it belongs here.").waitFor();await check("review");
  // Correct them by hand.
  assert.equal(await card(3).getByRole("textbox",{name:"Note"}).inputValue(),"SECRET loose note");await card(3).getByRole("textbox",{name:"Verse"}).fill("John 1:5");await card(3).getByRole("textbox",{name:"Verse"}).press("Enter");await card(3).getByText("English John.1.5",{exact:true}).waitFor();assert(!await tick(3).isChecked());
  await card(5).getByRole("textbox",{name:"Note"}).fill("A clear word");for(const n of [1,2,3,5,6])await tick(n).check();
  await card(1).getByRole("textbox",{name:"Verse"}).fill("Genesis 1:3");assert(!await tick(1).isChecked(),"a changed verse is checked again");await card(1).getByRole("textbox",{name:"Note"}).focus();await card(1).getByText("English Gen.1.3",{exact:true}).waitFor();await tick(1).check();
  // The reply is lost after the save. The second press asks about the first and adds nothing twice.
  lose=true;await main.getByRole("button",{name:"Add 5 notes"}).click();await main.getByRole("alert").filter({hasText:"They are still here"}).or(main.getByText("5 notes added")).first().waitFor();
  if(await main.getByRole("button",{name:"Add 5 notes"}).count())await main.getByRole("button",{name:"Add 5 notes"}).click();
  await main.getByText(/5 notes added to|already in this project/).waitFor();const rows=await saved();assert.equal(rows.length,5,"saved once");
  assert.deepEqual(rows.map(row=>[row.place,row.until]),[["Gen.1.2",null],["Gen.1.3",null],["Gen.1.4",null],["John.1.1","John.1.3"],["John.1.5",null]]);assert.equal(rows[1].body,`${hebrew} ${markup}`,"exact text");assert.equal((calls.project_import_commit??0)-first,1,"one save");
  await check("done");
  if(await main.getByRole("button",{name:"Undo"}).count()){await main.getByRole("button",{name:"Undo"}).click();await p.getByText("Notes removed from the project.").first().waitFor();assert.equal((await saved()).length,0);}else throw Error("Undo is missing");
  assert.equal(await p.evaluate(()=>window.hacked),undefined);assert.deepEqual(errors,[]);await p.context().close();
  console.log(width,"access, Pro, prompt, references only, review, corrections, one exact save after a lost reply and undo PASS");
 }
}finally{await browser?.close();app.kill();api.closeAllConnections();api.close();await db.close();}

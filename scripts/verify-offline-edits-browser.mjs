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
const id=n=>"27290000-0000-4000-8000-"+String(n).padStart(12,"0"),owner=id(1),reader=id(2),outsider=id(3);
const users=new Map([owner,reader,outsider].map((id,i)=>[id,{id,email:`offline-edits-browser-${i}@example.invalid`,aud:"authenticated",role:"authenticated",app_metadata:{},user_metadata:{}}]));
for(const [id,u] of users)await db.query("insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())",[id,u.email]);
await db.exec("insert into public.legal_acceptances(user_id,slug,version) select u.id,d.slug,d.version from auth.users u cross join(select distinct on(slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d");
await db.exec(`insert into public.projects(slug,title,owner_id) values('offline-fixture','Offline fixture','${owner}');
 insert into public.project_members(project_id,user_id,role) select id,'${reader}','editor' from public.projects where slug='offline-fixture';
 insert into public.works(slug,title,language_code,direction,license,source_url,attribution,sort_order) values('tanakh','Hebrew Bible','he','rtl','public-domain','https://example.com','Test',1),('nt','New Testament','grc','ltr','public-domain','https://example.com','Test',2) on conflict do nothing;
 insert into public.translations(slug,title,language_code,license,source_url,attribution) values('jps-1917','JPS','en','public-domain','https://example.com','Test'),('web','WEB','en','public-domain','https://example.com','Test') on conflict do nothing;
 insert into public.books(work_id,slug,title,abbreviation,osis_code,sort_order) select id,'genesis','Genesis','Gen','Gen',1 from public.works where slug='tanakh' on conflict do nothing;
 insert into public.books(work_id,slug,title,abbreviation,osis_code,sort_order) select id,'john','John','John','John',43 from public.works where slug='nt' on conflict do nothing;
 insert into public.chapters(book_id,number) select id,1 from public.books where osis_code in ('Gen','John') on conflict do nothing;
 insert into public.verses(chapter_id,number,osis_id,original_text) select c.id,n,b.osis_code||'.1.'||n,case b.osis_code when 'Gen' then 'בְּרֵאשִׁ֖ית '||n else 'Ἐν ἀρχῇ '||n end from public.chapters c join public.books b on b.id=c.book_id,generate_series(1,5) n where b.osis_code in ('Gen','John') and c.number=1 on conflict do nothing;
 insert into public.verse_translations(verse_id,translation_id,body) select v.id,t.id,'English '||v.osis_id from public.verses v join public.translations t on t.slug=case when v.osis_id like 'Gen%' then 'jps-1917' else 'web' end where v.osis_id ~ '^(Gen|John)\\.1\\.' on conflict do nothing;
 update private.offline_edit_controls set enabled=true;update private.project_tool_controls set enabled=true;update private.named_translation_controls set enabled=true;
 insert into public.project_translation_settings(project_id,edition,locked_at) select id,'standard',now() from public.projects where slug='offline-fixture' on conflict(project_id) do update set edition='standard',locked_at=now();
 insert into public.project_verse_translations(project_id,verse_id,body,base_translation_id,updated_by,is_edited,base_edition) select p.id,v.id,'My translation',t.id,'${owner}',true,'standard' from public.projects p,public.verses v,public.translations t where p.slug='offline-fixture' and v.osis_id='Gen.1.1' and t.slug='jps-1917';
 insert into private.project_named_translation_editions(project_id,work_id,display_name,base_edition) select p.id,w.id,'Fixture translation','standard' from public.projects p,public.works w where p.slug='offline-fixture' and w.slug='tanakh';`);
const project=Number((await db.query("select id from public.projects where slug='offline-fixture'")).rows[0].id);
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
const verse=async osis=>Number((await db.query("select id from public.verses where osis_id=$1",[osis])).rows[0].id),V1=await verse("Gen.1.1");
let chain=Promise.resolve(),lose=false,block=false,holdRefresh=null,failRefresh=false;const applied=[],calls={};
const rpcs={project_tools_available:["p_project"],project_import_pro:["p_project"],named_project_translations_available:[],my_project_named_translations:["p_project","p_work"],offline_edit_snapshot:["p_project","p_kind","p_verse","p_entry","p_edition","p_draft"],offline_edit_snapshots:["p_project","p_targets"],apply_offline_edit:["p_project","p_operation","p_kind","p_verse","p_entry","p_edition","p_draft","p_base","p_payload"]};
const embeds={books:"to_jsonb(t)||jsonb_build_object('works',(select to_jsonb(w) from public.works w where w.id=t.work_id),'chapters',(select coalesce(jsonb_agg(jsonb_build_object('number',c.number)),'[]') from public.chapters c where c.book_id=t.id))",
 verses:"to_jsonb(t)||jsonb_build_object('verse_translations',(select coalesce(jsonb_agg(to_jsonb(x)),'[]') from public.verse_translations x where x.verse_id=t.id),'chapters',(select jsonb_build_object('number',c.number,'books',jsonb_build_object('title',b.title)) from public.chapters c join public.books b on b.id=c.book_id where c.id=t.chapter_id))"};
const tables=new Set(["projects","project_members","books","chapters","verses","translations","commentaries","project_verse_translations","project_translation_settings","project_books","project_verse_numbering"]);
const api=createServer(async(req,res)=>{
 const actor=who(req),url=new URL(req.url,"http://127.0.0.1"),name=url.pathname.split("/").at(-1);
 const send=(v,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(v))v=v[0]??null;res.writeHead(status,{"Content-Type":"application/json"}).end(JSON.stringify(v));};
 try{
  const parts=[];for await(const chunk of req)parts.push(chunk);const p=parts.length?JSON.parse(Buffer.concat(parts)):{};
  if(name==="user")return actor?send(users.get(actor)):send({message:"Sign in required"},401);
  if(name==="profiles")return send(actor?[{id:actor,full_name:"Synthetic offline fixture",details_prompted_at:"2026-01-01"}]:[]);
  if(name==="legal_documents")return send(legal);
  if(name==="legal_acceptances")return send(actor?["terms","privacy","acceptable-use"].map(slug=>({slug,version:slug==="privacy"?notice.version:"2026-12-14.2"})):[]);
  if(tables.has(name)){
   const params=[],where=[...url.searchParams].flatMap(([key,value])=>{const [,op,rest]=value.match(/^(eq|in)\.(.*)$/)??[];if(!op||!/^[a-z_]+$/.test(key))return [];params.push(op==="eq"?[rest]:rest.slice(1,-1).split(",").map(x=>x.replaceAll('"',"")));return [`t.${key}::text=any($${params.length})`];});
   return send(await asActor(actor,`select coalesce(jsonb_agg(${embeds[name]??"to_jsonb(t)"} order by ${name==="verses"||name==="chapters"?"t.number":"1"}),'[]') data from public.${name} t${where.length?" where "+where.join(" and "):""}`,params));
  }
  if(rpcs[name]){calls[name]=(calls[name]??0)+1;const write=name==="apply_offline_edit";
   if(name==="offline_edit_snapshots"&&holdRefresh){const pending=holdRefresh;holdRefresh=null;pending.entered();await pending.release;}
   if(name==="offline_edit_snapshots"&&failRefresh){failRefresh=false;return send({code:"XX000",message:"Synthetic refresh failure"},500);}

   const data=await asActor(actor,`select to_jsonb(public.${name}(${rpcs[name].map((key,i)=>`${key}=>$${i+1}`).join(",")})) data`,rpcs[name].map(key=>key==="p_targets"?JSON.stringify(p[key]):p[key]??null),write);
   if(write){applied.push(p.p_operation);if(lose){lose=false;return send({code:"XX000",message:"Reply lost"},500);}}return send(data);}
  return send([]);
 }catch(e){return send({code:e.code??"XX000",message:"Fixture database error"},e.code==="42501"?403:400);}
});
api.listen(4567,"127.0.0.1");await once(api,"listening");
const port="4568",base="http://127.0.0.1:"+port,app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",port],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",DRASHX_OFFLINE_EDITS_ENABLED:"1",DRASHX_NAMED_TRANSLATIONS_ENABLED:"1",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:4567",NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},stdio:"inherit"});
const shots=process.env.DRASHX_SHOTS;if(shots)mkdirSync(shots,{recursive:true});
const axe=readFileSync("node_modules/axe-core/axe.min.js","utf8"),phrase="synthetic device phrase";
const note=async(author,at,body,doc=null)=>Number((await db.query("insert into public.commentaries(project_id,verse_id,author_id,kind,title,body,body_doc,sort_order) values($1,$2,$3,'lemma',null,$4,$5,0) returning id",[project,at,author,body,doc])).rows[0].id);
const text=async entry=>(await db.query("select body from public.commentaries where id=$1",[entry])).rows[0]?.body,all=async()=>(await db.query("select id,body from public.commentaries where project_id=$1 order by id",[project])).rows;
let browser;
try{
 let ready=false;for(let i=0;i<80&&!ready;i++){try{ready=(await fetch(base+"/pricing")).ok;}catch{}await sleep(100);}assert(ready);
 browser=await chromium.launch({executablePath:process.env.DRASHX_CHROMIUM_PATH??await bundled.executablePath(),args:[...bundled.args.filter(a=>!/^--(?:in-process-gpu|use-gl=|use-angle=|enable-unsafe-swiftshader)/.test(a)),"--disable-gpu","--disable-software-rasterizer"]});
 const widths=process.argv.slice(2).map(Number),path="/projects/offline-fixture/tools/offline";
 for(const width of widths.length?widths:[320,390,768,1280]){
  await db.query("delete from public.commentaries where project_id=$1",[project]);await db.query("update public.project_verse_translations set body='My translation' where project_id=$1",[project]);await pro(false);applied.length=0;
  const mine=await note(owner,V1,"First words"),rich=await note(owner,V1,"Rich words",JSON.stringify({type:"doc",content:[{type:"paragraph",content:[{type:"text",text:"Rich words",marks:[{type:"bold"}]}]}]}));await note(reader,V1,"SOMEONE ELSE");
  const signIn=(c,actor)=>c.addCookies([{name:"sb-127-auth-token",value:session(actor),url:base}]);
  const open=async actor=>{const c=await browser.newContext({viewport:{width,height:900},hasTouch:width<768,colorScheme:width===390||width===1280?"dark":"light",serviceWorkers:"block",acceptDownloads:true});await c.route("**/*",r=>new URL(r.request().url()).origin!==base||block&&r.request().url().endsWith("/sync")?r.abort():r.continue());await signIn(c,actor);const page=await c.newPage();page.setDefaultTimeout(8000);return page;};
  const p=await open(owner),c=p.context(),main=p.locator("main:visible"),errors=[];p.on("pageerror",error=>errors.push(String(error)));
  const check=async name=>{assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+" fits");await p.evaluate(axe);const bad=await p.evaluate(()=>axe.run(document.querySelector("dialog[open]")??"main",{runOnly:["wcag2a","wcag2aa"]}).then(r=>r.violations.map(v=>v.id+": "+v.nodes.map(n=>n.target.join(" ")).join(", "))));assert.deepEqual(bad,[],name);if(shots)await p.screenshot({path:`${shots}/offline-${name}-${width}.png`,fullPage:!name.includes("dialog")});};
  // The isolated test network never reports itself online, so the browser event is sent by hand.
  const back=async()=>{await c.setOffline(false);await p.evaluate(()=>dispatchEvent(new Event("online")));};
  const status=words=>main.getByRole("status").filter({hasText:words}).waitFor(),button=name=>main.getByRole("button",{name,exact:true}),dialog=p.getByRole("dialog");
  const unlock=async()=>{await main.getByLabel("Device passphrase").fill(phrase);await button("Unlock").click();await button("Lock offline edits").waitFor();};
  const write=async(opener,words)=>{await opener.click();await dialog.getByRole("textbox",{name:"Text",exact:true}).fill(words);await dialog.getByRole("button",{name:"Save"}).click();await dialog.waitFor({state:"hidden"});};

  const other=await open(outsider);await other.goto(base+path);await other.getByRole("heading",{name:"Page not found"}).waitFor();await other.context().close();
  await p.goto(base+path);await main.getByRole("link",{name:"See Pro"}).waitFor();await pro(true);
  await p.goto(base+"/projects/offline-fixture/tools");await main.getByRole("link",{name:/^Offline edits/}).click();await p.waitForURL("**"+path);
  await main.getByLabel("Device passphrase").fill("too short");await main.getByLabel("Repeat the passphrase").fill("too short");await main.getByRole("checkbox").check();await button("Turn on for this device").click();await main.getByText("Use at least 15 characters.").waitFor();
  assert.equal(await p.evaluate(()=>indexedDB.databases().then(list=>list.filter(item=>item.name.includes("private")).length)),0,"nothing before opting in");
  await main.getByLabel("Device passphrase").fill(phrase);await main.getByLabel("Repeat the passphrase").fill(phrase);await check("start");await button("Turn on for this device").click();await status("Synced");
  const singleBefore=calls.offline_edit_snapshot??0,batchBefore=calls.offline_edit_snapshots??0;
  await button("Open chapter").click();await main.getByText("First words",{exact:true}).waitFor();await main.getByText("1 of your notes can only be changed online.").waitFor();assert.equal(await main.getByText(/SOMEONE ELSE|Rich words/).count(),0);
  assert.equal((calls.offline_edit_snapshot??0)-singleBefore,1,"one initial authorization probe");
  assert.equal((calls.offline_edit_snapshots??0)-batchBefore,1,"7 further targets in one RPC rather than 7");
  const beforeRequests=Object.values(calls).reduce((n,x)=>n+x,0);
  const oversized=await p.evaluate(async path=>{const r=await fetch(path+"/sync",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({oversized:"x".repeat(324001)})});return {status:r.status,cache:r.headers.get("cache-control")};},path);
  assert.deepEqual(oversized,{status:413,cache:"private, no-store"});
  const chunked=await new Promise((resolve,reject)=>{const req=httpRequest(base+path+"/sync",{method:"POST",headers:{"Content-Type":"application/json","Transfer-Encoding":"chunked",Cookie:"sb-127-auth-token="+session(owner)}},res=>{res.resume();res.on("end",()=>resolve(res.statusCode));});req.on("error",reject);req.write("[");req.write(" ".repeat(162000));req.write(" ".repeat(162000));req.end("]");});
  assert.equal(chunked,413);assert.equal(Object.values(calls).reduce((n,x)=>n+x,0),beforeRequests,"oversized requests never reach an RPC");

  // No connection: change a note, add one with a footnote, change a translation.
  await c.setOffline(true);await write(button("Edit note on Genesis 1:1"),"SECRET changed words");
  await button("Add note on Genesis 1:2").click();await dialog.getByRole("textbox",{name:"Text",exact:true}).fill("New note");await dialog.getByRole("button",{name:"Add footnote"}).click();await dialog.getByRole("button",{name:"Save"}).click();await dialog.getByText("Fill in or remove the empty footnote.").waitFor();
  await dialog.getByRole("textbox",{name:"Footnote 1"}).fill("SECRET footnote");await check("dialog-edit");await dialog.getByRole("button",{name:"Save"}).click();await dialog.waitFor({state:"hidden"});
  await write(button("Edit translation of Genesis 1:1"),"SECRET translation");await status("3 edits waiting");assert.equal(applied.length,0);await check("waiting");
  const kept=await p.evaluate(async()=>{const db=await new Promise(done=>{const r=indexedDB.open("drashx-private-edit-vault");r.onsuccess=()=>done(r.result);}),rows=await new Promise(done=>{const r=db.transaction("encrypted-vaults").objectStore("encrypted-vaults").getAll();r.onsuccess=()=>done(r.result);});db.close();return rows.map(row=>new TextDecoder().decode(row.ciphertext)+JSON.stringify(row)).join("")+JSON.stringify(localStorage)+JSON.stringify(sessionStorage)+(await caches.keys()).join();});
  for(const word of ["SECRET",owner,"First words",phrase])assert(!kept.includes(word),"not readable on the device: "+word);
  const [file]=await Promise.all([p.waitForEvent("download"),button("Download a copy of waiting edits").click()]);assert.match(readFileSync(await file.path(),"utf8"),/Genesis 1:1\nSECRET changed words[\s\S]*Genesis 1:2\nNew note\{1\}\n\{1\} SECRET footnote/);

  // The first reply is lost after it was saved. It is asked about again and nothing is added twice.
  lose=true;await back();await main.getByText("The last edit could not be confirmed.",{exact:false}).waitFor();await button("Sync now").click();await status("Synced");
  assert.equal(applied.length,4);assert.equal(new Set(applied).size,3);assert.equal(await text(mine),"SECRET changed words");assert.equal(await text(rich),"Rich words");
  const now=await all();assert.equal(now.length,4);assert.equal(now.at(-1).body,"New note{{fn:1}}");assert.equal((await db.query("select body from public.project_verse_translations where project_id=$1",[project])).rows[0].body,"SECRET translation");await main.getByText("New note{1}",{exact:false}).waitFor();

  // Changed in the project meanwhile: both versions are shown and the person chooses.
  await c.setOffline(true);await write(button("Edit note on Genesis 1:1"),"Mine from the train");await db.query("update public.commentaries set body='Changed at home',body_doc=null where id=$1",[mine]);await back();
  await button("Review").click();await dialog.getByText("Changed at home").waitFor();await dialog.getByText("Mine from the train").waitFor();assert.equal(await text(mine),"Changed at home","never overwritten alone");await check("dialog-review");
  await dialog.getByRole("button",{name:"Use mine"}).click();await status("Synced");assert.equal(await text(mine),"Mine from the train");
  assert.equal((await db.query("select count(*)::int n from private.project_revisions where project_id=$1 and entity_id=$2 and content->>'body'='Changed at home'",[project,mine])).rows[0].n,1,"earlier wording kept in history");

  // Access lost: everything waits. After it returns, the person checks and continues.
  await c.setOffline(true);await write(button("Edit note on Genesis 1:1"),"Without access");await pro(false);await back();await button("Review").click();await dialog.getByText("This cannot be added from here now.",{exact:false}).waitFor();assert.equal(await dialog.getByRole("button",{name:"Use mine"}).count(),0);
  await p.keyboard.press("Escape");await dialog.waitFor({state:"hidden"});assert.equal(await text(mine),"Mine from the train");await pro(true);await button("Review").click();let releaseRefresh,markRefreshEntered;const refreshEntered=new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error("The post-commit refresh did not begin")),8000);markRefreshEntered=()=>{clearTimeout(timeout);resolve();};});holdRefresh={release:new Promise(resolve=>{releaseRefresh=resolve;}),entered:markRefreshEntered};
  await dialog.getByRole("button",{name:"Use mine"}).click();
  await refreshEntered;await status("Refreshing chapter");
  assert(await button("Edit note on Genesis 1:1").isDisabled(),"stale CAS snapshot is disabled until refreshed");
  assert.equal(await text(mine),"Without access","save already reached DB");
  releaseRefresh();await status("Synced");
  await main.getByText("Without access",{exact:true}).waitFor();assert.equal(await text(mine),"Without access");

  // Closed and reopened with an edit waiting, a wrong passphrase, and a second tab.
  block=true;await write(button("Edit note on Genesis 1:1"),"Before restart");await status("1 edit waiting");await p.reload();await button("Unlock").waitFor();
  await main.getByLabel("Device passphrase").fill("a wrong device phrase");await button("Unlock").click();await main.getByText("That passphrase did not open",{exact:false}).waitFor();await check("unlock");await unlock();await status("1 edit waiting");
  const second=await c.newPage();second.setDefaultTimeout(8000);await second.goto(base+path);await second.getByLabel("Device passphrase").fill(phrase);await second.getByRole("button",{name:"Unlock"}).click();await second.getByText("1 edit waiting").waitFor();
  await second.getByRole("button",{name:/^Edit waiting change/}).click();await second.getByRole("dialog").getByRole("textbox",{name:"Text",exact:true}).fill("From the second tab");await second.getByRole("dialog").getByRole("button",{name:"Save"}).click();await second.getByRole("dialog").waitFor({state:"hidden"});
  // The first tab still shows the older words. Its own change is worked out on the newest copy.
  await write(main.getByRole("button",{name:/^Edit waiting change/}),"First tab again");await status("1 edit waiting");await second.close();block=false;await button("Sync now").click();await status("Synced");assert.equal(await text(mine),"First tab again");

  // A failed refresh after commit must never leave a stale chapter editable.
  await button("Open chapter").click();await button("Edit note on Genesis 1:1").waitFor();
  await c.setOffline(true);await write(button("Edit note on Genesis 1:1"),"Refresh failure fixture");failRefresh=true;await back();
  await status("Synced");await main.getByText("A saved edit’s chapter could not be refreshed.",{exact:false}).waitFor();
  assert.equal(await text(mine),"Refresh failure fixture");assert.equal(await button("Edit note on Genesis 1:1").count(),0);
  await button("Open chapter").click();await main.getByText("Refresh failure fixture",{exact:true}).waitFor();

  // Someone else signs in on this device: locked, not sent.
  await button("Edit note on Genesis 1:1").waitFor();await c.setOffline(true);await write(button("Edit note on Genesis 1:1"),"Not for the other account");const sent=applied.length;await signIn(c,reader);await back();
  await main.getByText("Another account is signed in",{exact:false}).waitFor();await button("Unlock").waitFor();assert.equal(applied.length,sent);assert.equal(await text(mine),"Refresh failure fixture");assert.equal(await main.getByText("Not for the other account").count(),0);
  await p.reload();await main.getByRole("link",{name:"See Pro"}).waitFor();assert.equal(await button("Unlock").count(),0,"nothing of the first account is offered");await signIn(c,owner);await p.reload();await button("Unlock").waitFor();

  // Forgotten passphrase: removed after a warning. The project is untouched.
  await button("Remove from this device").click();await dialog.getByText("Any edits still waiting will be deleted",{exact:false}).waitFor();await dialog.getByRole("button",{name:"Remove"}).click();await button("Turn on for this device").waitFor();assert.equal(await text(mine),"Refresh failure fixture");
  assert.deepEqual(await p.evaluate(()=>Object.keys(localStorage).filter(key=>key.includes("vault"))),[]);assert.deepEqual(errors,[]);await c.close();
  console.log(width,"opt-in, encryption, offline notes and translation, lost reply, conflict, lost access, restart, two tabs, account switch and removal PASS");
 }
}catch(error){for(const c of shots&&browser?browser.contexts():[])for(const page of c.pages())await page.screenshot({path:`${shots}/failed.png`,fullPage:true}).catch(()=>{});console.log(applied.length,"sent");throw error;}finally{await browser?.close();app.kill();api.closeAllConnections();api.close();await db.close();}

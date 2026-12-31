// Actual Resources-to-private-note workflow backed by a disposable PGlite database.
// Only synthetic accounts and research notes. No hosted credentials/network.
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
if(!process.env.DRASHX_PGLITE_MODULE)throw Error("Set DRASHX_PGLITE_MODULE to isolated test dependency");
const {PGlite}=await import(process.env.DRASHX_PGLITE_MODULE),db=new PGlite();
await db.exec(await readFile("supabase/tests/auth_stub.sql","utf8"));
for(const file of (await readdir("supabase/migrations")).filter(f=>f.endsWith(".sql")).sort())await db.exec(await readFile("supabase/migrations/"+file,"utf8"));
await db.exec("alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz,add column if not exists banned_until timestamptz");
const admin="81010000-0000-4000-8000-000000000001",member="81010000-0000-4000-8000-000000000002",pending="81010000-0000-4000-8000-000000000003";
const users=new Map([admin,member,pending].map((id,i)=>[id,{id,email:`demo-${i}@example.invalid`,aud:"authenticated",role:"authenticated",app_metadata:{},user_metadata:{}}]));
await db.query("insert into auth.users(id,email,created_at,email_confirmed_at) values($1,'admin@example.invalid',now()-interval '3 days',now()-interval '2 days'),($2,'viewer@example.invalid',now()-interval '1 day',now()-interval '1 day'),($3,'unconfirmed@example.invalid',now(),null)",[admin,member,pending]);
await db.query("insert into private.site_admins(user_id) values($1)",[admin]);
await db.query("insert into public.legal_acceptances(user_id,slug,version) select u.id,d.slug,d.version from auth.users u cross join (select distinct on(slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d");
const encode=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
function session(id){
 const user=users.get(id),expires_at=Math.floor(Date.now()/1000)+3600;
 return "base64-"+encode({access_token:[encode({alg:"HS256"}),encode({sub:id,exp:expires_at}),"fixture"].join("."),expires_at,refresh_token:"fixture",user});
}
function who(req){try{const id=JSON.parse(Buffer.from((req.headers.authorization||"").split(".")[1],"base64url")).sub;return users.has(id)?id:null;}catch{return null;}}
let chain=Promise.resolve(),authReads=0;
function asActor(id,sql,params=[]){
 const work=async()=>{await db.exec("begin;set local role authenticated");try{await db.query("select set_config('request.jwt.claim.sub',$1,true)",[id??""]);const r=await db.query(sql,params);await db.exec("commit");return r.rows[0]?.data??null;}catch(e){await db.exec("rollback");throw e;}};
 const result=chain.then(work);chain=result.catch(()=>{});return result;
}
const legacy=documentBySlug("privacy"),privacy={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(s=>s.heading==="Cookies and analytics"?{...s,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:s)};
const legalFixture=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(privacy),requires_acceptance:true}];
const api=createServer(async(req,res)=>{
 const name=new URL(req.url,"http://127.0.0.1").pathname.split("/").at(-1),id=who(req);
 const send=(value,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(value))value=value[0]??null;res.writeHead(status,{"Content-Type":"application/json"}).end(JSON.stringify(value));};
 const body=async()=>{const parts=[];for await(const chunk of req)parts.push(chunk);return parts.length?JSON.parse(Buffer.concat(parts)):{};};
 try{
  if(name==="user"){authReads++;return id?send(users.get(id)):send({message:"Sign in required"},401);}
  if(name==="profiles")return send(id?[{id,full_name:"Synthetic admin fixture",details_prompted_at:"2026-01-01"}]:[]);
  if(name==="legal_documents")return send(legalFixture);
  if(name==="legal_acceptances")return send(id?["terms","privacy","acceptable-use"].map(slug=>({slug,version:slug==="privacy"?notice.version:"2026-12-14.2"})):[]);
  if(name==="my_research_notes"){const p=await body();return send(await asActor(id,"select public.my_research_notes($1,$2::integer,$3::uuid,$4::boolean) data",[p.p_query,p.p_offset,p.p_notebook,p.p_unfiled]));}
  if(name==="my_research_notebooks")return send(await asActor(id,"select public.my_research_notebooks() data"));
  if(name==="save_my_research_notebook"){const p=await body();return send(await asActor(id,"select public.save_my_research_notebook($1::uuid,$2,$3) data",[p.p_id,p.p_title,p.p_description]));}
  if(name==="delete_my_research_notebook"){const p=await body();return send(await asActor(id,"select public.delete_my_research_notebook($1::uuid) data",[p.p_id]));}
  if(name==="my_research_notebook_note"){const p=await body();return send(await asActor(id,"select public.my_research_notebook_note($1::uuid) data",[p.p_id]));}
  if(name==="save_my_research_note"){const p=await body();return send(await asActor(id,"select public.save_my_research_note($1::uuid,$2::bigint,$3::uuid,$4,$5,$6,$7) data",[p.p_id,p.p_revision,p.p_notebook,p.p_title,p.p_reference,p.p_source,p.p_body]));}
  if(name==="delete_my_research_notebook_note"){const p=await body();return send(await asActor(id,"select public.delete_my_research_notebook_note($1::uuid,$2::bigint) data",[p.p_id,p.p_revision]));}
  return send([]);
 }catch(e){return send({code:e.code??"XX000",message:"Fixture database error"},e.code==="42501"?403:400);}
});
api.listen(Number(process.env.DRASHX_TEST_API_PORT)||4567,"127.0.0.1");await once(api,"listening");
const port=process.env.DRASHX_TEST_PORT??"4568",base="http://127.0.0.1:"+port;
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",port],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+api.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},stdio:"inherit"});
let browser;
try{
 let ready=false;for(let i=0;i<80&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(3000)})).ok;}catch{await sleep(200);}}assert(ready);
 // Public research cache responses cannot refresh a signed-in cookie, even if
 // a browser includes one. Check against the actual app with the fixture auth API.
 const started=authReads, response=await fetch(base+"/api/research/verse?book=genesis&chapter=1&verse=1",{headers:{cookie:"sb-127-auth-token="+session(member)}});
 assert.equal(response.status,200);assert.equal(authReads,started);assert.match(response.headers.get("cache-control")??"",/^public,/);assert.equal(response.headers.get("set-cookie"),null);
 const mapCatalog=await fetch(base+"/api/research/map-places",{headers:{cookie:"sb-127-auth-token="+session(member)}});
 assert.equal(mapCatalog.status,200);assert.equal(authReads,started,"public maps never refresh or write auth cookies");assert.match(mapCatalog.headers.get("cache-control")??"",/^public,/);assert.equal(mapCatalog.headers.get("set-cookie"),null);
 const publicMap=await mapCatalog.json();assert.deepEqual(Object.keys(publicMap).sort(),["places","regions"]);assert(publicMap.places.length>100&&publicMap.regions.length>0);
 const guestMap=await fetch(base+"/api/research/map-places");assert.equal(guestMap.status,200);assert.deepEqual(await guestMap.json(),publicMap,"signed and guest public catalog data is identical");assert.equal(authReads,started);assert.equal(guestMap.headers.get("set-cookie"),null);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const width of [320,390,768,1280].filter(w=>!process.env.DRASHX_TEST_WIDTH||Number(process.env.DRASHX_TEST_WIDTH)===w)){
  const c=await browser.newContext({viewport:{width,height:900},hasTouch:width<768,colorScheme:width===390?"dark":"light",serviceWorkers:"block",acceptDownloads:true});
  await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await c.addCookies([{name:"sb-127-auth-token",value:session(member),url:base}]);
  const page=await c.newPage();page.setDefaultTimeout(25000);
  await page.goto(base+"/research/resources");await page.getByRole("link",{name:/Private notebooks/}).click();
  await page.getByRole("heading",{name:"Private notebooks",exact:true}).waitFor();
  await page.getByText("Only you can access these notes in DrashX.",{exact:false}).waitFor();
  // A notebook is named and nothing else (AUS-300).
  const box="Historical research "+width,dialog=page.getByRole("dialog"),shelf=page.getByRole("list",{name:"Notebooks",exact:true}),choose=async(where,name)=>{await where.getByRole("combobox",{name:"Notebook",exact:true}).click();await page.getByRole("option",{name,exact:true}).click();};
  await page.getByRole("button",{name:"New notebook",exact:true}).click();assert.deepEqual(await dialog.locator("label").allInnerTexts(),["Name","Description (optional)"]);
  await dialog.getByLabel("Name",{exact:true}).fill("My notes");await dialog.getByRole("button",{name:"Create notebook"}).click();await dialog.getByText("You already have a notebook with this name.").waitFor();
  await dialog.getByLabel("Name",{exact:true}).fill(box);await page.keyboard.press("Enter");await shelf.getByRole("link",{name:new RegExp(box+".*0 notes")}).waitFor();
  if(process.env.DRASHX_SHOTS)await page.screenshot({path:`${process.env.DRASHX_SHOTS}/notebooks-${width}.png`});
  await page.getByRole("button",{name:"New note",exact:true}).click();
  const title="Private note "+width,body="בְּרֵאשִׁית Ἐν ἀρχῇ";
  await choose(page,box);
  await page.getByLabel("Title",{exact:true}).fill(title);
  const passages=page.getByLabel("Passages (optional)",{exact:true});await passages.fill("Job 1:1; Graetz, volume 6");await page.getByLabel("Source (optional)",{exact:true}).fill("Rashi on Job");
  await page.getByLabel("Research note",{exact:true}).fill(body);
  await page.getByRole("button",{name:"Cancel",exact:true}).click();
  await page.getByRole("dialog",{name:"Discard unsaved changes?"}).waitFor();
  await page.getByRole("dialog").getByRole("button",{name:"Cancel",exact:true}).click();
  try{assert.equal(await page.getByLabel("Research note",{exact:true}).inputValue(),body);}catch(e){console.error(await page.locator("main:visible").allInnerTexts(),page.url(),await page.locator("dialog").count());throw e;}
  await page.getByRole("button",{name:"Save note",exact:true}).click();await page.getByText("Not a passage: Graetz, volume 6. Put books and articles under Source.").waitFor();
  await passages.fill("Job 1:1");if(process.env.DRASHX_SHOTS)await page.screenshot({path:`${process.env.DRASHX_SHOTS}/note-form-${width}.png`,fullPage:true});
  await page.getByRole("button",{name:"Save note",exact:true}).click();
  const kept=page.getByRole("button",{name:new RegExp(title)});await kept.waitFor();for(const fact of ["Job 1:1","Rashi on Job",box])assert((await kept.innerText()).includes(fact),fact);
  // Rename it, move the note out and back, then delete a second notebook: its note stays.
  await shelf.getByRole("link",{name:new RegExp(box+".*1 note")}).click();await page.waitForURL(/in=/);await page.getByRole("heading",{name:box,exact:true}).waitFor();
  const inside=page.locator("main:visible"),row=inside.getByRole("button",{name:new RegExp(title)});await row.waitFor();
  await inside.getByRole("button",{name:"Rename notebook"}).click();await dialog.getByLabel("Name",{exact:true}).fill(box+" b");await dialog.getByRole("button",{name:"Save notebook"}).click();await inside.getByRole("heading",{name:box+" b",exact:true}).waitFor();
  if(process.env.DRASHX_SHOTS)await page.screenshot({path:`${process.env.DRASHX_SHOTS}/notebook-${width}.png`});
  await row.click();await choose(inside,"My notes");await inside.getByRole("button",{name:"Save note",exact:true}).click();await inside.getByText("No notes in this notebook.").waitFor();
  await inside.getByRole("button",{name:"New note",exact:true}).click();await inside.getByRole("combobox",{name:"Notebook",exact:true}).getByText(box+" b").waitFor();
  await inside.getByLabel("Title",{exact:true}).fill("Moved by deletion "+width);await inside.getByRole("button",{name:"New notebook",exact:true}).click();await dialog.getByLabel("Name",{exact:true}).fill("Made while writing "+width);await dialog.getByRole("button",{name:"Create notebook"}).click();
  await inside.getByRole("combobox",{name:"Notebook",exact:true}).getByText("Made while writing "+width).waitFor();await inside.getByRole("button",{name:"Save note",exact:true}).click();await inside.getByText("No notes in this notebook.").waitFor();
  await inside.getByRole("link",{name:"Back to Private notebooks"}).click();await page.waitForURL(url=>!url.search);await inside.getByRole("link",{name:new RegExp("Made while writing "+width+".*1 note")}).click();await inside.getByRole("heading",{name:"Made while writing "+width}).waitFor();
  await inside.getByRole("button",{name:"Delete notebook"}).click();await dialog.getByText("Its 1 note will move to My notes.").waitFor();await dialog.getByRole("button",{name:"Delete notebook"}).click();await page.waitForURL(url=>!url.search);
  await inside.getByRole("link",{name:/My notes.*2 notes/}).waitFor();assert.equal(await inside.getByRole("link",{name:/Made while writing/}).count(),0);
  await inside.getByRole("button",{name:new RegExp("Moved by deletion "+width)}).click();await inside.getByRole("button",{name:"Delete note",exact:true}).click();await dialog.getByRole("button",{name:"Delete note",exact:true}).click();
  await inside.getByRole("button",{name:new RegExp("Moved by deletion "+width)}).waitFor({state:"detached"});await inside.getByRole("button",{name:new RegExp(title)}).click();await choose(inside,box+" b");await inside.getByRole("button",{name:"Save note",exact:true}).click();await inside.getByRole("link",{name:new RegExp(box+" b.*1 note")}).waitFor();
  await page.getByRole("searchbox",{name:"Find a note"}).fill("no matching research");await page.getByRole("search",{name:"Private notebooks"}).getByRole("button",{name:"Search",exact:true}).click();await page.getByText(/No matching notes/).waitFor();
  await page.getByRole("searchbox",{name:"Find a note"}).fill("Ἐν ἀρχῇ");await page.getByRole("search",{name:"Private notebooks"}).getByRole("button",{name:"Search",exact:true}).click();
  await page.getByRole("button",{name:new RegExp(title)}).click();
  await page.getByLabel("Research note",{exact:true}).waitFor();
  assert.equal(await page.getByLabel("Research note",{exact:true}).inputValue(),body);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  const [dl]=await Promise.all([page.waitForEvent("download"),page.getByRole("button",{name:"Download a text copy of this note"}).click()]);
  assert.equal(dl.suggestedFilename(),"drashx-private-note.txt");
  assert((await readFile(await dl.path(),"utf8")).includes(body));
  if(width===1280){
   await page.getByRole("button",{name:"Cancel",exact:true}).click();await page.getByRole("searchbox",{name:"Find a note"}).fill("");await page.getByRole("search",{name:"Private notebooks"}).getByRole("button",{name:"Search",exact:true}).click();await page.getByRole("button",{name:new RegExp(title)}).click();await page.getByLabel("Research note",{exact:true}).waitFor();
   const other=await c.newPage();await other.goto(base+"/account/notebooks");await other.getByRole("button",{name:new RegExp(title)}).click();
   await other.getByLabel("Research note",{exact:true}).fill("Latest other tab");await other.getByRole("button",{name:"Save note",exact:true}).click();await other.getByRole("button",{name:new RegExp(title)}).waitFor();await other.close();
   await page.getByLabel("Research note",{exact:true}).fill("Older tab draft");await page.getByRole("button",{name:"Save note",exact:true}).click();
   await page.getByText(/Your changes were not saved/).waitFor();assert.equal(await page.getByLabel("Research note",{exact:true}).inputValue(),"Older tab draft");
   await page.getByRole("button",{name:"Cancel",exact:true}).click();await page.getByRole("button",{name:"Discard changes",exact:true}).click();
   await page.getByRole("button",{name:new RegExp(title)}).click();assert.equal(await page.getByLabel("Research note",{exact:true}).inputValue(),"Latest other tab");
  }
  // The same notebook beside the text (AUS-296).
  {
   const phone=width<768,reader=await c.newPage();reader.setDefaultTimeout(20000);const faults=[];reader.on("pageerror",e=>faults.push(e.message));
   const verse=n=>reader.locator(`[id="Job.1.${n}-commentary-trigger"]`),tab=name=>reader.getByRole("tab",{name,exact:true}),panel=reader.getByRole("tabpanel",{name:"Notes"}),leave=async()=>{if(phone)await reader.getByRole("button",{name:"Back to reader"}).click();};
   await reader.goto(base+"/read/job/1");await verse(1).click();await tab("Notes").click();
   const mine=panel.getByRole("region",{name:"This verse"}).getByRole("button",{name:new RegExp(title)});await mine.waitFor();
   if(process.env.DRASHX_SHOTS)await reader.screenshot({path:`${process.env.DRASHX_SHOTS}/notes-list-${width}.png`});
   await leave();await verse(2).click();await panel.getByText("No notes on this verse.").waitFor();await panel.getByRole("region",{name:"This chapter"}).getByRole("button",{name:new RegExp(title)}).waitFor();
   await panel.getByRole("button",{name:"New note"}).click();const words=panel.getByLabel("Research note",{exact:true});assert(await words.evaluate(el=>el===document.activeElement));await panel.getByRole("combobox",{name:"Notebook",exact:true}).getByText(box+" b").waitFor();await words.fill("Draft beside the text\nMore");
   if(process.env.DRASHX_SHOTS)await reader.screenshot({path:`${process.env.DRASHX_SHOTS}/notes-draft-${width}.png`});
   assert(await reader.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert((await reader.getByRole("tab").evaluateAll(all=>all.map(el=>{const box=el.getBoundingClientRect();return Math.min(box.width,box.height);}))).every(size=>size>=44));
   // The timeline over the text leaves the note open beside it (AUS-298). Job 1 has no event of its own, so one is lent to it.
   await reader.route("**/api/research/verse?*",route=>route.fulfill({json:{entities:[],passages:[],events:[{id:"timeline:samaria",title:"Fall of Samaria",date:"c. 722–721 BCE",basis:"",text:"Lent",here:true,dated:true,sources:[]}]}}));
   // Tab, verse, panel and chapter changes keep it.
   await tab("Research").click();await tab("Commentary").click();await tab("Notes").click();assert.equal(await words.inputValue(),"Draft beside the text\nMore");
   await tab("Research").click();await reader.locator("summary",{hasText:"Fall of Samaria"}).click();await reader.getByRole("button",{name:"Show Fall of Samaria on the timeline"}).click();const timeline=reader.getByRole("region",{name:"Timeline view"});await timeline.locator("li[aria-current=true]").waitFor();await tab("Notes").click();assert.equal(await words.inputValue(),"Draft beside the text\nMore");
   if(phone)assert.equal(await timeline.count(),0);else{assert(await timeline.isVisible());const dock=await reader.getByRole("region",{name:"Verse",exact:true}).boundingBox();assert(dock.y+dock.height<=(await words.boundingBox()).y,"the verse stands over the note");await words.press("End");if(process.env.DRASHX_SHOTS)await reader.screenshot({path:`${process.env.DRASHX_SHOTS}/notes-timeline-${width}.png`});await reader.getByRole("button",{name:"Back to the text"}).click();await timeline.waitFor({state:"detached"});assert.equal(await tab("Research").getAttribute("aria-selected"),"true","the tab from before");await tab("Notes").click();assert.equal(await words.inputValue(),"Draft beside the text\nMore");}
   await leave();await verse(3).click();assert.equal(await words.inputValue(),"Draft beside the text\nMore");await panel.getByRole("heading",{name:"Job 1:2"}).waitFor();
   if(!phone){await reader.getByRole("button",{name:/(Collapse|Hide|Close).*notes/i}).click();await panel.waitFor({state:"hidden"});await reader.getByRole("button",{name:/(Expand|Show|Open).*notes/i}).click();assert.equal(await words.inputValue(),"Draft beside the text\nMore");}
   await leave();await reader.evaluate(()=>{const link=document.querySelector('a[rel=next][href*="/read/job/2"]');link?.click();});
   if(await reader.waitForURL(/job\/2/,{timeout:8000}).then(()=>true,()=>false)){await reader.locator('[id="Job.2.1-commentary-trigger"]').click();assert.equal(await words.inputValue(),"Draft beside the text\nMore");}else throw Error("no next chapter link");
   await panel.getByRole("button",{name:"Save note"}).click();await panel.getByRole("button",{name:"New note"}).waitFor();
   await leave();await reader.goto(base+"/read/job/1");await verse(2).click();const saved=panel.getByRole("region",{name:"This verse"}).getByRole("button",{name:/^Draft beside the text/});await saved.click();assert.equal(await words.inputValue(),"Draft beside the text\nMore");
   await words.fill("Changed");await panel.getByRole("button",{name:"Cancel"}).click();await reader.getByRole("dialog",{name:"Discard unsaved changes?"}).getByRole("button",{name:"Discard changes"}).click();
   await saved.click();assert.equal(await words.inputValue(),"Draft beside the text\nMore");await panel.getByRole("button",{name:"Delete note"}).click();await reader.getByRole("dialog",{name:"Delete this private note?"}).getByRole("button",{name:"Delete note"}).click();await saved.waitFor({state:"detached"});
   if(width===1280){
    // Same-SPA account switch while a private note is open: neither account
    // may inherit the other's in-memory visit draft or stale async reply.
    await panel.getByRole("button",{name:"New note"}).click();await words.fill("Previous account private draft");
    await c.addCookies([{name:"sb-127-auth-token",value:session(admin),url:base}]);
    await reader.evaluate(()=>document.querySelector('a[rel=next][href*="/read/job/2"]')?.click());
    await reader.waitForURL(/job\/2/);await reader.locator('[id="Job.2.1-commentary-trigger"]').click();await tab("Notes").click();
    await panel.getByRole("button",{name:"New note"}).waitFor();assert.equal(await words.count(),0);assert.equal(await panel.getByText("Previous account private draft").count(),0);
    await c.addCookies([{name:"sb-127-auth-token",value:session(member),url:base}]);
    await reader.evaluate(()=>document.querySelector('a[rel=prev][href*="/read/job/1"]')?.click());
    await reader.waitForURL(/job\/1/);await verse(1).click();await tab("Notes").click();await panel.getByRole("button",{name:"New note"}).waitFor();assert.equal(await words.count(),0);
   }
   assert.deepEqual(faults,[]);await reader.close();
   const guest=await (await browser.newContext({viewport:{width,height:900},serviceWorkers:"block"})).newPage();await guest.goto(base+"/read/job/1");await guest.locator('[id="Job.1.1-commentary-trigger"]').click();await guest.getByRole("tab",{name:"Research",exact:true}).waitFor();assert.equal(await guest.getByRole("tab",{name:"Notes"}).count(),0);await guest.context().close();
  }
  // A different authenticated site admin cannot access this account's note.
  const c2=await browser.newContext({viewport:{width,height:900},serviceWorkers:"block"});
  await c2.addCookies([{name:"sb-127-auth-token",value:session(admin),url:base}]);
  assert((await c2.cookies(base)).some(cookie=>cookie.name==="sb-127-auth-token"),"admin fixture cookie installed");
  const p2=await c2.newPage();await p2.goto(base+"/account/notebooks");await p2.getByText(/No notes yet/).waitFor().catch(async e=>{console.error("Admin fixture page",p2.url(),await p2.locator("main:visible").allInnerTexts());throw e;});assert.equal(await p2.getByText(title,{exact:true}).count(),0);await c2.close();
  await page.getByRole("button",{name:"Delete note",exact:true}).click();await page.getByRole("dialog",{name:"Delete this private note?"}).waitFor();await page.getByRole("dialog").getByRole("button",{name:"Cancel",exact:true}).click();
  await page.getByRole("button",{name:"Delete note",exact:true}).click();await page.getByRole("dialog").getByRole("button",{name:"Delete note",exact:true}).click();
  await page.getByText(/No matching notes|No notes yet/).waitFor();
  await c.clearCookies();await page.goto(base+"/account/notebooks");await page.waitForURL(u=>u.pathname==="/login"&&u.searchParams.get("next")==="/account/notebooks");
  await c.close();console.log(width,"notebook Resources entry, create/reopen, Unicode, discard, download, delete, isolation/guest denial PASS");
 }
 // An older client may leave a citation in the passage field even after a
 // proper Source is saved. Keep both byte-for-byte while editing the body;
 // a newly introduced invalid reference is still refused.
 {
  const id="81010000-0000-4000-8000-000000000099";
  await asActor(member,"select public.save_my_research_note($1::uuid,0,null,'Legacy citation','Graetz, volume 6','Existing source','Old words') data",[id]);
  const c=await browser.newContext({viewport:{width:390,height:900},serviceWorkers:"block"});
  await c.addCookies([{name:"sb-127-auth-token",value:session(member),url:base}]);
  await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  const page=await c.newPage();await page.goto(base+"/account/notebooks");
  await page.getByRole("button",{name:/Legacy citation/}).click();
  await page.getByLabel("Research note",{exact:true}).fill("Revised words");
  await page.getByRole("button",{name:"Save note",exact:true}).click();
  await page.getByRole("button",{name:/Legacy citation/}).waitFor();
  const updated=await asActor(member,"select public.my_research_notebook_note($1::uuid) data",[id]);
  assert.deepEqual([updated.body,updated.reference,updated.source,updated.revision],["Revised words","Graetz, volume 6","Existing source",2]);
  await page.getByRole("button",{name:/Legacy citation/}).click();
  await page.getByLabel("Passages (optional)",{exact:true}).fill("Not a passage");
  await page.getByRole("button",{name:"Save note",exact:true}).click();
  await page.getByText(/Not a passage: Not a passage/).waitFor();
  assert.equal((await asActor(member,"select public.my_research_notebook_note($1::uuid) data",[id])).revision,2);
  await c.close();assert.equal(await asActor(member,"select public.delete_my_research_notebook_note($1::uuid,2) data",[id]),true);
  console.log("Legacy mixed citation preserved; new invalid passage rejected PASS");
 }
}finally{await browser?.close();app.kill("SIGTERM");await new Promise(r=>api.close(r));await db.close();}

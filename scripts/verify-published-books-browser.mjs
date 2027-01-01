// Exact optimized app backed by isolated full-migration PGlite. No hosted login,
// no store or affiliate request, no real user data. All fixture state disappears.
import assert from "node:assert/strict";
import {readFile,readdir,mkdtemp,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {defaultsForExport} from "../lib/project-export-options.ts";
import {createServer} from "node:http";
import {spawn,execFileSync} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import {readFileSync,mkdirSync} from "node:fs";
import bundled from "@sparticuz/chromium";
import {chromium} from "playwright-core";
import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
if(!process.env.DRASHX_PGLITE_MODULE)throw Error("Set DRASHX_PGLITE_MODULE");
const {PGlite}=await import(process.env.DRASHX_PGLITE_MODULE),db=new PGlite();
await db.exec(await readFile("supabase/tests/auth_stub.sql","utf8"));
for(const f of (await readdir("supabase/migrations")).filter(f=>f.endsWith(".sql")).sort())await db.exec(await readFile("supabase/migrations/"+f,"utf8"));
await db.exec("alter table auth.users add column if not exists email text,add column if not exists email_confirmed_at timestamptz,add column if not exists banned_until timestamptz");
const id=n=>"28420000-0000-4000-8000-"+String(n).padStart(12,"0"),admin=id(1),owner=id(2),member=id(3);
const users=new Map([admin,owner,member].map((id,i)=>[id,{id,email:`book-browser-${i}@example.invalid`,aud:"authenticated",role:"authenticated",app_metadata:{},user_metadata:{}}]));
for(const [id,u] of users)await db.query("insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())",[id,u.email]);
await db.exec("insert into public.legal_acceptances(user_id,slug,version) select u.id,d.slug,d.version from auth.users u cross join(select distinct on(slug) slug,version from public.legal_documents where requires_acceptance order by slug,published_at desc,version desc)d");
await db.query("insert into private.site_admins(user_id) values($1)",[admin]);
for(let i=1;i<=4;i++)await db.query("insert into public.projects(slug,title,description,owner_id) values($1,$2,'Fixture only',$3)",[`book-${i}`,`Fixture study ${i}`,owner]);
await db.exec("update private.project_publication_controls set enabled=true");
const projects=(await db.query("select id,slug,title,created_at,updated_at from public.projects order by id")).rows,main=projects[0];
await db.query("insert into public.project_members(project_id,user_id,role,access_level) values($1,$2,'viewer','admin')",[main.id,member]);
const publish=async(project,on)=>on?db.query("insert into private.project_publications(project_id,published,revision,title,about,consented_by,consented_at) values($1,true,1,$2,'A short study.',$3,now()) on conflict(project_id) do update set published=true,consented_by=$3,consented_at=now()",[project.id,project.title,owner]):db.query("update private.project_publications set published=false,consented_by=null,consented_at=null where project_id=$1",[project.id]);
const publicId=async project=>(await db.query("select public_id from private.project_publications where project_id=$1",[project.id])).rows[0].public_id;
const enc=x=>Buffer.from(JSON.stringify(x)).toString("base64url");
const session=id=>{const expires_at=Math.floor(Date.now()/1000)+3600;return "base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:id,exp:expires_at}),"fixture"].join("."),expires_at,refresh_token:"fixture",user:users.get(id)});};
const who=req=>{try{const id=JSON.parse(Buffer.from((req.headers.authorization||"").split(".")[1],"base64url")).sub;return users.has(id)?id:null;}catch{return null;}};
let chain=Promise.resolve(),lose=false;const calls={};
function asActor(actor,sql,params=[],write=false){
 const work=async()=>{await db.exec("begin;set local role "+(actor?"authenticated":"anon"));try{
  await db.query("select set_config('request.jwt.claim.sub',$1,true)",[actor??""]);const q=await db.query(sql,params);
  await db.exec(write?"commit":"rollback");return q.rows[0]?.data??null;
 }catch(e){await db.exec("rollback");throw e;}};
 const result=chain.then(work);chain=result.catch(()=>{});return result;
}
const legacy=documentBySlug("privacy"),privacy={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(s=>s.heading==="Cookies and analytics"?{...s,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:s)};
const legal=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(privacy),requires_acceptance:true}];
const evidence={product:true,title_author:true,owner_authority:true,project_match:true,same_work:true,note:"Synthetic independent review fixture."};
const rpcs={my_admin_access:["",[]],my_published_book:["$1",["p_project"]],read_public_project_book:["$1",["p_public_id"]],list_public_published_books:["",[]],read_published_project:["$1",["p_public_id"]],
 set_my_published_book:["$1,$2,$3,$4,$5,$6,$7,$8",["p_project","p_revision","p_opt_in","p_url","p_title","p_author","p_blurb","p_showcase"],true],
 admin_published_books:["$1,$2",["p_state","p_after"]],admin_review_published_book:["$1,$2,$3,$4,$5,$6",["p_project","p_revision","p_decision","p_work_key","p_evidence","p_reason"],true]};
const api=createServer(async(req,res)=>{
 const actor=who(req),url=new URL(req.url,"http://127.0.0.1"),name=url.pathname.split("/").at(-1);
 const send=(v,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(v))v=v[0]??null;res.writeHead(status,{"Content-Type":"application/json"}).end(JSON.stringify(v));};
 try{
  const parts=[];for await(const chunk of req)parts.push(chunk);const p=parts.length?JSON.parse(Buffer.concat(parts)):{};
  if(name==="user")return actor?send(users.get(actor)):send({message:"Sign in required"},401);
  if(name==="profiles")return send(actor?[{id:actor,full_name:"Synthetic book fixture",details_prompted_at:"2026-01-01"}]:[]);
  if(name==="legal_documents")return send(legal);
  if(name==="legal_acceptances")return send(actor?["terms","privacy","acceptable-use"].map(slug=>({slug,version:slug==="privacy"?notice.version:"2026-12-14.2"})):[]);
  if(name==="projects")return send(actor?projects.filter(one=>!url.searchParams.get("slug")||url.searchParams.get("slug")==="eq."+one.slug).map(one=>({...one,owner_id:owner})):[]);
  if(name==="project_books")return send([{book_id:1}]);
  if(name==="books")return send([{id:1,slug:"genesis",work_id:1,osis_code:"Gen",title:"Genesis",sort_order:1,works:{title:"Hebrew Bible",language_code:"he",sort_order:1},chapters:[{number:1}]}]);
  if(name==="project_progress")return send({commentaries:1,unresolvedReplies:0,articleCount:0,originalWordCount:2,books:[{id:1,slug:"genesis",title:"Genesis",work:"tanakh",chapter:1,total:31,covered:1,translated:1,hasArticles:false}]});
  if(name==="project_credit_candidates")return send({enabled:false});
  if(name==="chapters")return send([{id:1,number:1,book_id:1}]);
  if(name==="verses")return send([{id:1,number:1,suffix:"",osis_id:"Gen.1.1",original_text:"בראשית",verse_translations:[{translation_id:1,body:"Synthetic verse"}]}]);
  if(name==="work_base_translations")return send([{work_id:1,translation_id:1}]);
  if(name==="project_verse_translations")return send([{verse_id:1,body:"DXEXPORTBODY284",is_edited:true}]);
  if(name==="commentaries")return send([{id:22,verse_id:1,title:"Synthetic note",kind:"note",lemma:null,body:"DXMANUSCRIPT284",sort_order:0,author_id:owner,commentary_footnotes:[]}]);
  if(name==="project_members")return send(actor===owner||actor===member?[{role:actor===owner?"owner":"viewer",access_level:actor===owner?null:"admin",user_id:actor,project_id:main.id,project_admin:true}]:[]);
  const rpc=rpcs[name];
  if(rpc){calls[name]=(calls[name]??0)+1;const data=await asActor(actor,`select public.${name}(${rpc[0]}) data`,rpc[1].map(key=>key==="p_evidence"&&p[key]?JSON.stringify(p[key]):p[key]??null),rpc[2]);
   if(lose&&rpc[2]){lose=false;return send({code:"XX000",message:"Reply lost"},500);}
   return send(data);}
  return send([]);
 }catch(e){return send({code:e.code??"XX000",message:"Fixture database error"},e.code==="42501"?403:400);}
});
api.listen(4567,"127.0.0.1");await once(api,"listening");
const start=(port,flag)=>spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",port],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",DRASHX_PUBLISHED_BOOKS_ENABLED:flag,NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:4567",NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},stdio:"inherit"});
const base="http://127.0.0.1:4568",pausedBase="http://127.0.0.1:4569",apps=[start("4568","1"),start("4569","0")];
const shots=process.env.DRASHX_SHOTS;if(shots)mkdirSync(shots,{recursive:true});
const axe=readFileSync("node_modules/axe-core/axe.min.js","utf8");
const listing=async()=>(await db.query("select * from private.published_book_listings where project_id=$1",[main.id])).rows[0];
const amazon=n=>`https://www.amazon.com/dp/B0ABC1234${n}`;
let browser;
try{
 for(const at of [base,pausedBase]){let ready=false;for(let i=0;i<80&&!ready;i++){try{ready=(await fetch(at+"/pricing")).ok;}catch{}await sleep(100);}assert(ready);}
 browser=await chromium.launch({executablePath:process.env.DRASHX_CHROMIUM_PATH??await bundled.executablePath(),args:[...bundled.args.filter(a=>!/^--(?:in-process-gpu|use-gl=|use-angle=|enable-unsafe-swiftshader)/.test(a)),"--disable-gpu","--disable-software-rasterizer"]});
 const widths=process.argv.slice(2).map(Number);
 for(const width of widths.length?widths:[320,390,768,1280]){
  await db.exec("delete from private.published_book_listings;delete from private.project_publications;update private.published_book_controls set project_links_enabled=false,showcase_enabled=false");
  const errors=[];
  const context=async(actor,at=base)=>{const c=await browser.newContext({viewport:{width,height:900},hasTouch:width<1024,isMobile:width<768,colorScheme:width===390||width===1280?"dark":"light"});
   if(actor)await c.addCookies([{name:"sb-127-auth-token",value:session(actor),url:at}]);const p=await c.newPage();p.on("pageerror",e=>errors.push(e.message));return p;};
  const mine=await context(owner),visitor=await context(null),reviewer=await context(admin),other=await context(member),paused=await context(owner,pausedBase);
  const open=async(p,path)=>{const r=await p.goto(path.startsWith("http")?path:base+path);await p.locator("main:visible").last().waitFor();await p.waitForTimeout(500);return r;};
  const gone=async(p,path)=>{await open(p,path);await p.getByRole("heading",{name:"Page not found"}).waitFor();};
  const check=async(p,name)=>{
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth),name+" overflow at "+width);
   await p.evaluate(axe);const bad=await p.evaluate(async()=>(await axe.run(document.querySelector("main:not([hidden])"),{runOnly:["wcag2a","wcag2aa","wcag21aa"]})).violations.map(v=>v.id+" "+v.nodes[0].html));assert.deepEqual(bad,[],name+" at "+width);
   if(width<1024){const small=await p.evaluate(()=>[...document.querySelectorAll("main button,main a,main input:not([type=checkbox])")].filter(e=>e.checkVisibility()&&!e.closest("p")).map(e=>({t:e.outerHTML.slice(0,90),h:e.getBoundingClientRect().height,w:e.getBoundingClientRect().width})).filter(b=>b.h<43.5||b.w<43.5));assert.deepEqual(small,[],name+" targets at "+width);}
   if(shots)await p.screenshot({path:`${shots}/${name}-${width}.png`,fullPage:true});
  };
  const prepareReview=async(p,title)=>{const approve=p.getByRole("button",{name:`Approve ${title}`});assert(await approve.isDisabled(),"must attest review");
   for(const label of ["The live product is a book","The title and credited author match","The project owner has authority to list it","The book is associated with this project","The same work key is used across editions"])await p.getByRole("checkbox",{name:label}).check();
   assert(await approve.isDisabled(),"must provide private evidence");await p.getByRole("textbox",{name:"Review evidence"}).fill(evidence.note);assert(await approve.isEnabled());};
  const toast=(p,text)=>p.locator("[data-action-toast]",{hasText:text}).first().waitFor();
  const ours="/projects/book-1/published-book",field=name=>mine.locator("main:visible").getByRole("textbox",{name,exact:true});
  const confirm=async(p,name)=>{const dialog=p.getByRole("dialog");await dialog.waitFor();const text=await dialog.innerText();await dialog.getByRole("button",{name}).click();return text;};

  // Everything off: no owner page, no public page, no footer link.
  await gone(mine,ours);await gone(visitor,"/published");await open(visitor,"/pricing");assert.equal(await visitor.getByRole("link",{name:"Published books"}).count(),0);
  await db.exec("update private.published_book_controls set project_links_enabled=true,showcase_enabled=true");
  // No public project page yet.
  await open(mine,ours);await mine.getByText("needs a public page").waitFor();assert.equal(await field("Title").count(),0);await check(mine,"private");
  for(const project of projects)await publish(project,true);
  // A project administrator is not the owner.
  await gone(other,ours);await open(other,"/projects/book-1?tab=settings");await other.getByRole("heading",{name:"Settings",exact:true}).first().waitFor({state:"attached"});assert.equal(await other.getByRole("link",{name:"Published book"}).count(),0);
  // Both ways in: the owner's project settings and the admin tabs.
  await open(mine,"/projects/book-1?tab=settings");await mine.getByRole("link",{name:"Published book"}).click();await mine.waitForURL("**"+ours);
  await open(reviewer,"/admin");await reviewer.getByRole("navigation",{name:"Admin sections"}).getByRole("link",{name:"Books"}).waitFor();assert(await reviewer.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth),"admin tabs overflow at "+width);if(shots)await reviewer.screenshot({path:`${shots}/admin-${width}.png`});
  // The link is cleaned before anyone agrees to it.
  await open(mine,ours);const send=mine.getByRole("button",{name:"Send for review"});assert(await send.isDisabled());
  await field("Amazon link").fill("https://amzn.to/abc");await field("Author name").fill("A. Fixture");await mine.getByText("Short links and other stores do not work").waitFor();assert(await send.isDisabled());
  await field("Amazon link").fill("https://amazon.com/Some-Book/dp/b0abc12341/?tag=someone-20&ref=x");await mine.getByText("Readers will open "+amazon(1)).waitFor();
  assert.equal(await field("Title").inputValue(),"Fixture study 1");await field("Description (optional)").fill("First line\nsecond line");
  const both=mine.getByRole("checkbox",{name:"Also show it on the Published books page"});assert.equal(await both.isChecked(),false,"never chosen for the owner");
  await check(mine,"form");
  // Cancelling sends nothing.
  await send.click();await confirm(mine,"Cancel");await mine.waitForTimeout(200);assert.equal(await listing(),undefined);
  await both.check();await send.click();const said=await confirm(mine,"Send for review");assert(said.includes(amazon(1))&&said.includes("Published books page"),said);
  await toast(mine,"Book sent for review.");await mine.getByText("In review",{exact:true}).waitFor();await check(mine,"in-review");
  let row=await listing();assert.equal(row.url,amazon(1));assert.equal(row.blurb,"First line second line");assert.equal(row.showcase_requested,true);assert.equal(row.reviewed_at,null);
  // Nobody sees it before the review.
  const page=`/published-projects/${await publicId(main)}`;await open(visitor,page);assert.equal(await visitor.getByText("Get the book on Amazon").count(),0);
  // Only a site administrator can review, and only the exact revision.
  await gone(mine,"/admin/published-books");await open(reviewer,"/admin/published-books");
  const key=reviewer.getByRole("textbox",{name:"Work key"});assert.equal(await key.inputValue(),"fixture-study-1-a-fixture");await check(reviewer,"review");
  await db.query("update private.published_book_listings set revision=2 where project_id=$1",[main.id]);
  await prepareReview(reviewer,"Fixture study 1");await reviewer.getByRole("button",{name:"Approve Fixture study 1"}).click();await reviewer.getByText("This book changed",{exact:false}).waitFor();assert.equal((await listing()).reviewed_at,null);
  await open(reviewer,"/admin/published-books");await prepareReview(reviewer,"Fixture study 1");await reviewer.getByRole("button",{name:"Approve Fixture study 1"}).click();await toast(reviewer,"Book approved.");await reviewer.getByText("No books to review.").waitFor();
  assert.equal((await listing()).work_key,"fixture-study-1-a-fixture");assert.deepEqual((await listing()).review_evidence,evidence);assert.equal((await listing()).review_actor,admin);
  // Public card: one direct, untagged link and no claims about price, stock or earnings.
  await open(visitor,page);const buy=visitor.getByRole("link",{name:/Get the book on Amazon/});assert.equal(await buy.getAttribute("href"),amazon(1));assert.match(await buy.getAttribute("rel"),/noopener noreferrer nofollow/);
  assert.doesNotMatch(await visitor.locator("main:visible").innerText(),/affiliate|commission|\$|in stock|Synthetic independent review fixture/i);await check(visitor,"public-project");
  if(process.env.DRASHX_PUBLISHED_BOOK_EXPORT_QA==="1"&&width===(widths.length?widths[0]:320)){
   // A real approved listing exists in the same isolated database. The exact
   // production route must output printable content only, even with flags on.
   const beforeExports=Object.fromEntries(Object.entries(calls).filter(([k])=>/published_book/.test(k)));
   const exportOpts={...defaultsForExport("Synthetic export", [1]),range:"chapters",book:1,start:1,end:1,bookNaming:"neutral",front:false,back:false,verseLayout:"stacked",commentaryColumns:1};
   const path=base+"/projects/book-1/export/pdf",folder=await mkdtemp(join(tmpdir(),"dx284-export-"));
   try{
    for(const [intent,ext] of [["docx","docx"],["epub","epub"],["preview","pdf"]]){
     const response=await mine.context().request.post(path,{data:{intent,options:exportOpts},timeout:60000});
     const bytes=await response.body();assert.equal(response.status(),200,intent+" "+bytes.toString("utf8").slice(0,400));
     const file=join(folder,"fixture."+ext);await writeFile(file,bytes);
     const content=ext==="pdf"?execFileSync("pdftotext",[file,"-"]).toString("utf8"):execFileSync("unzip",["-p",file],{maxBuffer:10*1024*1024}).toString("utf8");
     assert.match(content,/DXMANUSCRIPT284/,intent+" real manuscript marker");
     assert.doesNotMatch(content,/amazon\.com|B0ABC12341|someone-20|First line second line|Synthetic independent review fixture|28420000-0000-4000-8000-000000000001/i,intent+" listing/affiliate/review marker");
     assert.match(response.headers()["cache-control"],/no-store/);
     console.log(`Actual ${ext.toUpperCase()} export: ${bytes.length} bytes, manuscript marker present; listing URL, tag and internal review markers absent.`);
    }
    assert.deepEqual(Object.fromEntries(Object.entries(calls).filter(([k])=>/published_book/.test(k))),beforeExports,"export made no listing RPCs");
   }finally{await rm(folder,{recursive:true,force:true});}
  }
  // One book is not a list. Three different works are.
  await gone(visitor,"/published");
  for(const [i,project] of projects.slice(1,3).entries())await db.query("insert into private.published_book_listings(project_id,configured_owner,url,title,author_name,blurb,showcase_requested,consented_at,reviewed_at,work_key,review_actor,review_evidence) values($1,$2,$3,$4,$5,'',true,now(),now(),$6,$7,$8::jsonb)",[project.id,owner,amazon(i+2),i?"ספר לדוגמה":"A second fixture book with a rather long title that has to wrap","B. Fixture","work-"+(i+2),admin,JSON.stringify(evidence)]);
  const listed=await open(visitor,"/published");await visitor.getByRole("heading",{name:"Fixture study 1"}).waitFor();assert.equal(await visitor.getByRole("link",{name:/Get the book on Amazon/}).count(),3);
  assert.match(listed.headers()["x-robots-tag"],/noindex/);assert.match(listed.headers()["cache-control"],/no-store/);assert.match(await visitor.locator('meta[name="robots"]').first().getAttribute("content"),/noindex/);await check(visitor,"published");
  await open(visitor,"/pricing");await visitor.getByRole("contentinfo").getByRole("link",{name:"Published books"}).click();await visitor.waitForURL("**/published");
  assert(!(await (await fetch(base+"/sitemap-pages.xml")).text()).includes("/published<"));
  // A save from an old tab is refused, keeps what was typed, and needs a second decision.
  await open(mine,ours);await mine.getByText("Public",{exact:true}).waitFor();await mine.getByRole("button",{name:"Edit book"}).click();await field("Title").fill("My new title");
  await db.query("update private.published_book_listings set revision=revision+1,title='Saved elsewhere' where project_id=$1",[main.id]);
  await send.click();await confirm(mine,"Send for review");await mine.getByText("This book changed since you opened the page",{exact:false}).waitFor();await mine.getByRole("heading",{name:"Saved elsewhere"}).waitFor();
  assert.equal(await field("Title").inputValue(),"My new title");assert(await send.evaluate(e=>document.activeElement===e),"focus stays on the button after a refused save");assert.equal((await listing()).title,"Saved elsewhere");await check(mine,"changed");
  // The reply is lost after the save: it still counts once, and says so.
  lose=true;const before=calls.set_my_published_book;await send.click();await confirm(mine,"Send for review");await mine.getByRole("heading",{name:"My new title"}).waitFor();await mine.getByText("In review",{exact:true}).waitFor();
  assert.equal(calls.set_my_published_book,before+1);assert.equal(await mine.getByText("That did not work",{exact:false}).count(),0);
  // A changed book is off every public page until it is reviewed again.
  await open(visitor,page);assert.equal(await buy.count(),0);await gone(visitor,"/published");
  // Approve again, then take the approval back.
  await open(reviewer,"/admin/published-books");await prepareReview(reviewer,"My new title");await reviewer.getByRole("button",{name:"Approve My new title"}).click();await toast(reviewer,"Book approved.");await open(visitor,"/published");
  await open(reviewer,"/admin/published-books?show=public");await reviewer.getByRole("button",{name:"Take back approval of My new title"}).click();await toast(reviewer,"Back in review.");await gone(visitor,"/published");
  // A decline is private to the owner and reviewer; the owner can resend unchanged details.
  await open(reviewer,"/admin/published-books");await reviewer.getByRole("textbox",{name:"Reason for declining"}).fill("Please confirm the credited author.");
  await reviewer.getByRole("button",{name:"Decline My new title"}).click();await toast(reviewer,"Feedback saved for the owner.");
  await open(mine,ours);await mine.getByText("Changes requested",{exact:true}).waitFor();await mine.getByText("Review feedback: Please confirm the credited author.").waitFor();await check(mine,"declined");
  await open(visitor,page);assert.doesNotMatch(await visitor.locator("main:visible").innerText(),/Please confirm the credited author/);
  await mine.getByRole("button",{name:"Edit book"}).click();assert(await send.isEnabled());await send.click();await confirm(mine,"Send for review");await mine.getByText("In review",{exact:true}).waitFor();
  assert.equal((await listing()).declined_reason,null);assert.equal((await listing()).review_evidence,null);
  // Switched off: nothing is public, nothing can be added, and the owner can still remove the book.
  await gone(paused,pausedBase+"/published");await open(paused,pausedBase+ours);await paused.getByText("Paused, not shown").waitFor();assert.equal(await paused.getByRole("button",{name:"Edit book"}).count(),0);assert.equal(await paused.getByRole("textbox").count(),0);await check(paused,"paused");
  await paused.getByRole("button",{name:"Remove book"}).click();await confirm(paused,"Remove book");await paused.getByRole("heading",{name:"Page not found"}).waitFor();
  row=await listing();for(const name of ["url","title","author_name","blurb","consented_at","work_key","review_evidence","review_actor","declined_at","declined_reason"])assert.equal(row[name],null,name);
  assert.deepEqual(errors,[]);
  for(const p of [mine,visitor,reviewer,other,paused])await p.context().close();
  console.log(`Published books at ${width}: consent, clean link, exact review, gated card and list, stale save, lost reply, paused removal and accessibility PASS`);
 }
}finally{await browser?.close();for(const app of apps)app.kill();api.close();await db.close();}
process.exit(0);

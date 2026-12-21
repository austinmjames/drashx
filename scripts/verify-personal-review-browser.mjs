// Actual optimized Next application + real isolated PGlite PostgreSQL SQL/RLS
// via a minimal loopback PostgREST-shaped fixture. No hosted API or real users.
// DRASHX_PGLITE_MODULE must point to a separately installed development-only
// @electric-sql/pglite module, not a production dependency.
import assert from "node:assert/strict";
import {selectMenuValue} from "./select-menu-test-helper.mjs";
import {createHash} from "node:crypto";
import {readFile,readdir} from "node:fs/promises";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
if(!process.env.DRASHX_PGLITE_MODULE)throw new Error("Set DRASHX_PGLITE_MODULE to isolated development-only PGlite");
const {PGlite}=await import(process.env.DRASHX_PGLITE_MODULE);
const db=new PGlite();
const ids=["10000000-0000-4000-8000-000000000001","10000000-0000-4000-8000-000000000002","10000000-0000-4000-8000-000000000003"];
const [owner,recipient,viewer]=ids;
const names=["Fixture Owner","Fixture Recipient","Fixture Viewer"];
const users=new Map(ids.map((id,i)=>[id,{id,email:`fixture-${i}@example.test`,aud:"authenticated",role:"authenticated",created_at:"2026-01-01",app_metadata:{},user_metadata:{}}]));
const enc=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
function session(id){const exp=Math.floor(Date.now()/1000)+3600;return "base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:id,exp}),"fixture"].join("."),refresh_token:"fixture",expires_at:exp,user:users.get(id)});}
const legacy=documentBySlug("privacy");
const privacy={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
await db.exec(await readFile("supabase/tests/auth_stub.sql","utf8"));
for(const file of (await readdir("supabase/migrations")).filter(x=>x.endsWith(".sql")).sort())await db.exec(await readFile("supabase/migrations/"+file,"utf8"));
await db.query("insert into public.legal_documents(slug,version,published_at,title,body,requires_acceptance) values('privacy',$1,$2,$3,$4,true)",[privacy.version,privacy.publishedAt,privacy.title,documentBody(privacy)]);
for(let i=0;i<ids.length;i++){
 await db.query("insert into auth.users(id) values($1)",[ids[i]]);
 await db.query("insert into public.profiles(id,full_name,details_prompted_at) values($1,$2,now()) on conflict(id) do update set full_name=excluded.full_name,details_prompted_at=now()",[ids[i],names[i]]);
 await db.query("insert into public.legal_acceptances(user_id,slug,version) select $1,slug,version from public.legal_documents where requires_acceptance",[ids[i]]);
}
// Actual isolated PostgreSQL rows, API adapter executes with the same authenticated role/RLS.
const q=async(sql,args=[]) => (await db.query(sql,args)).rows;
const first=async(sql,args=[]) => (await q(sql,args))[0];
const book=await first("select id,work_id from public.books where slug='genesis'");
const chapter=await first("insert into public.chapters(book_id,number) values($1,1) returning id",[book.id]);
const verse=await first("insert into public.verses(chapter_id,number,osis_id,original_text) values($1,1,'Gen.1.1','בראשית') returning id",[chapter.id]);
const translation=await first("select id from public.translations where slug='jps-1917'");
await q("insert into public.verse_translations(verse_id,translation_id,body) values($1,$2,'In the beginning God created.')",[verse.id,translation.id]);
const project=await first("insert into public.projects(slug,title,owner_id) values('review-fixture','Review fixture',$1) returning id",[owner]);
await q("insert into public.project_members(project_id,user_id,role,access_level) values($1,$2,'viewer','reply_only'),($1,$3,'viewer','read_only')",[project.id,recipient,viewer]);
const commentary=await first("insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,title,body) values($1,$2,$3,0,'note','Fixture commentary','A private commentary.') returning id",[project.id,verse.id,owner]);
const otherProject=await first("insert into public.projects(slug,title,owner_id) values('unshared-fixture','Unshared fixture',$1) returning id",[owner]);
await q("insert into public.project_badges(project_id,shape,fill,symbol,ink,letter) values($1,'book','teal','letter','forest','R'),($2,'paper','gold','star','navy',null)",[project.id,otherProject.id]);
const otherNote=await first("insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,title,body) values($1,$2,$3,0,'note','Unshared note','This is separate.') returning id",[otherProject.id,verse.id,owner]);
let queue=Promise.resolve(),oldSchema=false;
const serial=fn=>{const job=queue.then(fn);queue=job.catch(()=>{});return job;};
async function actor(id,fn){await db.exec("begin");try{await db.exec(id?"set local role authenticated":"set local role anon");await db.query("select set_config('request.jwt.claim.sub',$1,true)",[id??""]);const result=await fn();await db.exec("commit");return result;}catch(error){await db.exec("rollback");throw error;}}
const rows=q;
const eq=(url,key)=>url.searchParams.get(key)?.startsWith("eq.")?url.searchParams.get(key).slice(3):null;
const api=createServer(async(req,res)=>{
 const url=new URL(req.url,"http://localhost"),name=url.pathname.split("/").at(-1);
 let id;try{id=JSON.parse(Buffer.from(req.headers.authorization.split(".")[1],"base64url")).sub;if(!users.has(id))id=null;}catch{}
 const send=(data,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(data))data=data[0]??null;res.writeHead(status,{"Content-Type":"application/json"}).end(JSON.stringify(data));};
 try{
  if(name==="user")return id?send(users.get(id)):send({message:"Not signed in"},401);
  if(oldSchema&&["personal_review_summary","personal_review_page","open_personal_review_reply","review_mention_candidates"].includes(name))return send({code:"PGRST202",message:"function unavailable"},404);
  if(oldSchema&&name==="commentaries"&&url.searchParams.get("select")?.includes("mention_targets"))return send({code:"42703",message:"mention column unavailable"},400);
  const chunks=[];for await(const chunk of req)chunks.push(chunk);const info=chunks.length?JSON.parse(Buffer.concat(chunks)):{};
  const response=await serial(()=>actor(id,async()=>{
    if(name==="legal_documents")return rows("select slug,version,published_at,title,body,requires_acceptance from public.legal_documents where slug='privacy' order by published_at desc,version desc limit 2");
    if(name==="legal_acceptances")return rows("select slug,version from public.legal_acceptances where ($1::text is null or slug=$1) and ($2::text is null or version=$2)",[eq(url,"slug"),eq(url,"version")]);
    if(name==="project_badges")return rows("select * from public.project_badges");
    if(name==="profiles")return rows("select id,full_name,details_prompted_at,religion,reader_prefs from public.profiles where id=$1",[id??null]);
    if(name==="projects")return rows("select id,slug,title,description,owner_id,created_at,updated_at from public.projects where ($1::text is null or slug=$1) order by updated_at desc",[eq(url,"slug")]);
    if(name==="project_members")return rows("select project_id,user_id,role,access_level,permissions from public.project_members where ($1::bigint is null or project_id=$1) and ($2::uuid is null or user_id=$2)",[eq(url,"project_id"),eq(url,"user_id")]);
    if(name==="personal_review_summary")return rows("select * from public.personal_review_summary($1)",[info.p_project??null]);
    if(name==="personal_review_page")return rows("select * from public.personal_review_page($1,$2,$3,$4,$5)",[info.p_mode,info.p_project??null,info.p_before??null,info.p_before_id??null,info.p_limit]);
    if(name==="open_personal_review_reply")return rows("select * from public.open_personal_review_reply($1)",[info.p_reply]);
    if(name==="review_mention_candidates")return rows("select * from public.review_mention_candidates($1)",[info.p_project]);
    if(name==="studio_member_icons")return rows("select * from public.studio_member_icons($1)",[info.p_project]);
    if(name==="books")return rows("select b.*,jsonb_build_object('title',w.title,'language_code',w.language_code,'sort_order',w.sort_order) works,jsonb_build_array(jsonb_build_object('number',1)) chapters from public.books b join public.works w on w.id=b.work_id where b.slug='genesis'");
    if(name==="chapters")return rows("select id,book_id,number from public.chapters where book_id=$1",[book.id]);
    if(name==="verses")return rows("select v.*,coalesce((select jsonb_agg(jsonb_build_object('body',t.body,'translation_id',t.translation_id)) from public.verse_translations t where t.verse_id=v.id),'[]') verse_translations from public.verses v where v.chapter_id=$1",[chapter.id]);
    if(name==="work_base_translations")return rows("select * from public.work_base_translations where work_id=$1",[book.work_id]);
    if(name==="translations")return rows("select * from public.translations where id=$1",[translation.id]);
    if(name==="commentaries")return rows("select c.*, '[]'::jsonb commentary_footnotes,coalesce((select jsonb_agg(to_jsonb(d) order by d.id) from public.project_commentary_discussions d where d.commentary_id=c.id),'[]') project_commentary_discussions from public.commentaries c where ($1::bigint is null or c.project_id=$1) and ($2::bigint is null or c.id=$2)",[eq(url,"project_id"),eq(url,"id")]);
    if(name==="project_commentary_discussions"){
      if(req.method==="POST"){const item=Array.isArray(info)?info[0]:info;return rows("insert into public.project_commentary_discussions(commentary_id,author_id,body,mention_targets) values($1,$2,$3,$4::jsonb) returning id",[item.commentary_id,item.author_id,item.body,JSON.stringify(item.mention_targets??[])]);}
      if(req.method==="PATCH"&&Object.hasOwn(info,"resolved_at"))return rows("update public.project_commentary_discussions set resolved_at=$1 where id=$2 returning id",[info.resolved_at,eq(url,"id")]);
      if(req.method==="PATCH"&&Object.hasOwn(info,"body"))return rows("update public.project_commentary_discussions set body=$1,mention_targets=$2::jsonb where id=$3 returning id",[info.body,JSON.stringify(info.mention_targets??[]),eq(url,"id")]);
      if(req.method==="DELETE")return rows("delete from public.project_commentary_discussions where id=$1 returning id",[eq(url,"id")]);
      return rows("select * from public.project_commentary_discussions where ($1::bigint is null or id=$1) and ($2::bigint is null or commentary_id=$2)",[eq(url,"id"),eq(url,"commentary_id")]);
    }
    if(name==="accept_my_invites")return 0;
    if(name==="project_progress")return {books:[],covered:0,commentary:0};
    return [];
  }));return send(response);
 }catch(error){console.error("Fixture API",name,error.code,error.message);return send({code:error.code??"XX000",message:error.message},error.code==="42501"?403:400);}
});
const port="4568",base="http://127.0.0.1:"+port;api.listen(4567,"127.0.0.1");await once(api,"listening");
const app=spawn(process.execPath,["node_modules/next/dist/bin/next",process.env.DRASHX_TEST_START??"start","-H","127.0.0.1","-p",port],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:4567",NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},stdio:["ignore","inherit","inherit"]});
let browser;
try{
 let ready=false;for(let i=0;i<60&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(3000)})).ok;}catch{await sleep(200);}}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 const make=async(id,width)=>{const ctx=await browser.newContext({viewport:{width,height:860},isMobile:width<768,hasTouch:width<768});await ctx.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());if(id)await ctx.addCookies([{name:"sb-127-auth-token",value:session(id),url:base}]);return ctx;};
 for(const width of process.env.DRASHX_REVIEW_WIDTH?[Number(process.env.DRASHX_REVIEW_WIDTH)]:[390,1280]){
  const author=await make(owner,width),collaborator=await make(recipient,width),tagged=await make(viewer,width);const ap=await author.newPage(),cp=await collaborator.newPage(),tp=await tagged.newPage();const errors=[];for(const p of [ap,cp,tp]){p.setDefaultTimeout(15000);p.on("pageerror",e=>errors.push(e.message));}
  const targetLabels=await serial(()=>actor(recipient,()=>rows("select * from public.review_mention_candidates($1)",[project.id])));const ownerLabel=targetLabels.find(x=>x.user_id===owner).label;const viewerLabel=targetLabels.find(x=>x.user_id===viewer).label;
  await cp.goto(base+"/projects/review-fixture/commentary/genesis/1?v=1");const verseButton=cp.getByRole("button",{name:/Open commentary for .*1:1/}).first();await verseButton.waitFor();await verseButton.click();
  const pane=width<768?cp.getByRole("dialog",{name:"Commentary"}):cp.getByRole("complementary",{name:"Commentary panel"});await pane.waitFor();
  await pane.getByRole("heading",{name:"Fixture commentary",exact:true}).waitFor();const thread=pane.locator("details[data-commentary-thread]").first();await thread.locator("summary").click();
  const reply=thread.getByRole("textbox",{name:"Write a reply"});await reply.fill("@");const picker=thread.getByRole("listbox",{name:"Mention project member"});await picker.waitFor();await picker.getByRole("option",{name:ownerLabel,exact:true}).click();await reply.press("End");await reply.press("@");await picker.getByRole("option",{name:viewerLabel,exact:true}).click();await reply.press("End");await reply.type("Please review fixture "+width);await thread.getByRole("button",{name:"Post reply",exact:true}).click();
  let saved;for(let attempt=0;attempt<30&&!saved;attempt++){saved=await serial(()=>first("select id,mention_targets,body from public.project_commentary_discussions where body like $1 order by id desc limit 1",["%Please review fixture "+width+"%"]));if(!saved)await sleep(300);}if(!saved){console.log("SAVE DIAGNOSTIC",await cp.locator("body").innerText(),await q("select id,body,mention_targets from public.project_commentary_discussions"));}assert(saved,"actual reply saved");assert.deepEqual(saved.mention_targets.map(x=>x.user_id).sort(),[owner,viewer].sort());await thread.locator(`[data-commentary-reply="${saved.id}"]`).waitFor();
  await ap.goto(base+"/review");await ap.getByRole("heading",{name:"Review",exact:true}).waitFor();await ap.getByRole("navigation",{name:"Footer",exact:true}).waitFor({state:"hidden"});const reviewNav=ap.getByRole("navigation",{name:"Workspace navigation"}).filter({visible:true});await reviewNav.getByRole("link",{name:/^Review/}).waitFor();assert(await ap.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if(width<1280){const names=await reviewNav.locator("a,button").evaluateAll(els=>els.map(e=>e.textContent.trim().replace(/^Review\d+$/,"Review")));assert.equal(names.length,4);assert(await reviewNav.locator("a,button").evaluateAll(els=>els.every(e=>e.getBoundingClientRect().width>=44&&e.getBoundingClientRect().height>=44)));}const row=ap.getByRole("button",{name:new RegExp("Please review fixture "+width)});await row.waitFor();if(process.env.DRASHX_REVIEW_SHOTS)await ap.screenshot({path:process.env.DRASHX_REVIEW_SHOTS+`/review-${width}.png`});
  await selectMenuValue(ap.getByRole("combobox",{name:"Review project"}),"unshared-fixture");await ap.getByText("All caught up.",{exact:true}).waitFor();assert.equal(await row.count(),0);await selectMenuValue(ap.getByRole("combobox",{name:"Review project"}),"review-fixture");await row.waitFor();await row.click();await ap.waitForURL(url=>url.searchParams.get("reply")===String(saved.id)&&url.pathname.endsWith("/genesis/1"));
  const authorPane=width<768?ap.getByRole("dialog",{name:"Commentary"}):ap.getByRole("complementary",{name:"Commentary panel"});const target=authorPane.locator(`[data-commentary-reply="${saved.id}"]`);await target.waitFor();assert(await target.isVisible());
  await ap.waitForFunction(id=>document.activeElement?.getAttribute("data-commentary-reply")===String(id),saved.id);
  if(width>=768)await target.hover();await target.getByRole("button",{name:"Resolve reply"}).click();await target.getByRole("button",{name:"Reopen reply"}).waitFor();await authorPane.getByRole("link",{name:"Return to review queue"}).click();await ap.waitForURL(url=>url.pathname==="/review");assert.equal(await ap.getByRole("button",{name:new RegExp("Please review fixture "+width)}).count(),0);
  await ap.getByRole("link",{name:/Mentions/}).click();await ap.getByRole("button",{name:new RegExp("Please review fixture "+width)}).waitFor();
  await tp.goto(base+"/review?mode=mentions");await tp.getByRole("button",{name:new RegExp("Please review fixture "+width)}).click();await tp.waitForURL(url=>url.searchParams.get("reply")===String(saved.id));const taggedPane=width<768?tp.getByRole("dialog",{name:"Commentary"}):tp.getByRole("complementary",{name:"Commentary panel"});const taggedReply=taggedPane.locator(`[data-commentary-reply="${saved.id}"]`);await taggedReply.waitFor();assert.equal(await taggedReply.getByRole("button",{name:/Resolve reply|Reopen reply/}).count(),0);if(width<768){const identity=taggedPane.locator("[data-studio-project-context]");await identity.locator('button[aria-haspopup="dialog"] [data-project-badge][data-badge-fill="teal"][data-badge-ink="forest"]').waitFor();assert.equal(await identity.locator("span").filter({hasText:"Review fixture"}).count()>0,true);}else await tp.locator('[data-project-context]:visible button[aria-haspopup="dialog"] [data-badge-fill="teal"]').waitFor();
  const counts=await serial(()=>actor(viewer,()=>first("select * from public.personal_review_summary()")));assert.equal(Number(counts.unresolved),0);assert.equal(Number(counts.unread),0);
  const ownReply=thread.locator(`[data-commentary-reply="${saved.id}"]`);if(width>=768)await ownReply.hover();await ownReply.getByRole("button",{name:"Reply options",exact:true}).click();await cp.getByRole("button",{name:"Edit reply",exact:true}).click();const editor=ownReply.getByRole("textbox",{name:"Reply text"});await editor.fill(ownerLabel+" revised fixture "+width);await ownReply.getByRole("button",{name:"Save reply",exact:true}).click();await ownReply.getByText("revised fixture "+width,{exact:false}).first().waitFor();
  let updated;for(let attempt=0;attempt<30;attempt++){updated=await serial(()=>first("select body,mention_targets from public.project_commentary_discussions where id=$1",[saved.id]));if(updated.body.includes("revised fixture"))break;await sleep(300);}assert(updated.body.includes("revised fixture"));assert.deepEqual(updated.mention_targets.map(x=>x.user_id),[owner]);await tp.goto(base+"/review?mode=mentions");await tp.getByText("No replies have mentioned you yet.",{exact:true}).waitFor();
  assert.deepEqual(errors,[]);await author.close();await collaborator.close();await tagged.close();console.log(width,"selected account mentions, personal queue, exact reply focus/return, resolution and tagged viewer permission PASS");
 }
 await serial(()=>db.query("delete from public.project_members where project_id=$1 and user_id=$2",[project.id,viewer]));const removed=await make(viewer,390);const rp=await removed.newPage();await rp.goto(base+"/review?mode=mentions");await rp.getByText("No replies have mentioned you yet.",{exact:true}).waitFor();assert.equal(await rp.getByText("Unshared fixture",{exact:false}).count(),0);await removed.close();
 oldSchema=true;const legacyContext=await make(owner,320);const lp=await legacyContext.newPage();await lp.goto(base+"/review");await lp.getByText("Review is temporarily unavailable. Try again shortly.",{exact:true}).waitFor();assert.equal(await lp.getByRole("navigation",{name:"Workspace navigation"}).getByRole("link",{name:/^Review/}).count(),0);await lp.goto(base+"/projects/review-fixture/commentary/genesis/1?v=1");await lp.getByRole("button",{name:/Open commentary for .*1:1/}).first().click();await lp.getByRole("dialog",{name:"Commentary"}).getByRole("heading",{name:"Fixture commentary",exact:true}).waitFor();await legacyContext.close();oldSchema=false;console.log("Legacy schema: existing commentary remains accessible and Review absent PASS");
 const guest=await make(null,390);const gp=await guest.newPage();await gp.goto(base+"/review");await gp.waitForURL(/\/login\?next=/);await guest.close();console.log("Revoked member and signed-out queue access PASS");
}finally{await browser?.close();app.kill();api.close();await db.close();}

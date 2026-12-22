// Actual optimized Next application + real isolated PGlite PostgreSQL SQL/RLS
// via a minimal loopback PostgREST-shaped fixture. No hosted API or real users.
// DRASHX_PGLITE_MODULE must point to a separately installed development-only
// @electric-sql/pglite module, not a production dependency.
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
const articleMentionLegacyFixture=process.env.DRASHX_ARTICLE_MENTION_LEGACY_FIXTURE==="1";
const articleMentionGateOffFixture=process.env.DRASHX_ARTICLE_MENTION_GATE_OFF_FIXTURE==="1";
const blockFixture=process.env.DRASHX_BLOCK_FIXTURE==="1";
const blockGateOffFixture=process.env.DRASHX_BLOCK_GATE_OFF_FIXTURE==="1";
const followFixture=process.env.DRASHX_FOLLOW_FIXTURE==="1";
const followGateOffFixture=process.env.DRASHX_FOLLOW_GATE_OFF_FIXTURE==="1";
const filterFixture=process.env.DRASHX_REVIEW_FILTER_FIXTURE==="1";
const filterGateOffFixture=process.env.DRASHX_REVIEW_FILTER_GATE_OFF_FIXTURE==="1";
const migrationFiles=(await readdir("supabase/migrations")).filter(x=>x.endsWith(".sql")&&(!articleMentionLegacyFixture||(!x.endsWith("_article_reply_mentions.sql")&&!x.endsWith("_private_user_blocks.sql")&&!x.endsWith("_private_follow_graph.sql")&&!x.endsWith("_review_notification_filters.sql")))).sort();
for(const file of migrationFiles)await db.exec(await readFile("supabase/migrations/"+file,"utf8"));
const nestedFixture=process.env.DRASHX_NESTED_REPLY_FIXTURE==="1";
const articleThreadFixture=process.env.DRASHX_ARTICLE_THREAD_FIXTURE==="1";
const activityFixture=process.env.DRASHX_REVIEW_ACTIVITY_FIXTURE==="1";
const articleMentionFixture=process.env.DRASHX_ARTICLE_MENTION_FIXTURE==="1";
const articleMentionPackaged=migrationFiles.some(x=>x.endsWith("_article_reply_mentions.sql"));
const blockPackaged=migrationFiles.some(x=>x.endsWith("_private_user_blocks.sql"));
const followPackaged=migrationFiles.some(x=>x.endsWith("_private_follow_graph.sql"));
const filterPackaged=migrationFiles.some(x=>x.endsWith("_review_notification_filters.sql"));
const gateDisabledFixture=process.env.DRASHX_REPLY_GATE_DISABLED_FIXTURE==="1";
const packaged=migrationFiles.some(x=>x.endsWith("_nested_reply_activity.sql"));
if(packaged){
  if(nestedFixture||articleThreadFixture||activityFixture||articleMentionFixture||articleMentionLegacyFixture||articleMentionGateOffFixture||blockFixture||blockGateOffFixture||filterFixture||filterGateOffFixture)await db.exec("update private.reply_thread_controls set enabled=true");
  if(articleMentionPackaged&&(articleMentionFixture||blockFixture))await db.exec("update private.reply_thread_controls set article_mentions_enabled=true");
  if(blockPackaged&&(blockFixture||followFixture||followGateOffFixture))await db.exec("update private.user_block_controls set enabled=true");
  if(followPackaged&&followFixture)await db.exec("update private.user_follow_controls set enabled=true");
  if(filterPackaged&&filterFixture)await db.exec("update private.review_filter_controls set enabled=true");
}else{
  if(articleThreadFixture||activityFixture)await db.exec(await readFile("supabase/review/article-reply-thread-prototype.sql","utf8"));
  if(nestedFixture||activityFixture)await db.exec(await readFile("supabase/review/commentary-reply-thread-prototype.sql","utf8"));
  if(activityFixture)await db.exec(await readFile("supabase/review/direct-reply-activity-prototype.sql","utf8"));
}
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
const paginationOnly=process.env.DRASHX_REVIEW_PAGINATION_ONLY==="1";
if(paginationOnly){
  for(let i=0;i<23;i++)await q("insert into public.project_commentary_discussions(commentary_id,author_id,body,created_at) values($1,$2,$3,$4)",[commentary.id,recipient,"Fixture page reply "+String(i+1).padStart(2,"0")+" "+("A longer snippet for review. ".repeat(16)),"2026-12-20T12:00:00Z"]);
}
const coverageOnly=process.env.DRASHX_COVERAGE_ONLY==="1";
if(coverageOnly){
 const source=JSON.parse(await readFile("data/texts/tanakh/genesis.json","utf8")).verses.filter(v=>v.chapter===1);
 await q("update public.verses set original_text=$1 where id=$2",[source[0].original,verse.id]);
 await q("update public.verse_translations set body=$1 where verse_id=$2",[source[0].translation,verse.id]);
 const idsByNumber=new Map([[1,verse.id]]);
 for(const v of source.slice(1)){
  const row=await first("insert into public.verses(chapter_id,number,osis_id,original_text) values($1,$2,$3,$4) returning id",[chapter.id,v.number,v.osisId,v.original]);
  idsByNumber.set(v.number,row.id);
  await q("insert into public.verse_translations(verse_id,translation_id,body) values($1,$2,$3)",[row.id,translation.id,v.translation]);
 }
 for(const number of [2,4])await q("insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,title,body) values($1,$2,$3,0,'note','Coverage note','A saved note.')",[project.id,idsByNumber.get(number),owner]);
 for(const number of [2,3])await q("insert into public.project_verse_translations(project_id,verse_id,body,base_translation_id,updated_by,is_edited,base_edition) values($1,$2,$3,$4,$5,true,'standard')",[project.id,idsByNumber.get(number),source[number-1].translation,translation.id,owner]);
}
await first("insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,title,body) values($1,$2,$3,0,'note','Unshared note','This is separate.') returning id",[otherProject.id,verse.id,owner]);
let queue=Promise.resolve(),oldSchema=false,oldThreadSchema=false;
let reviewBadgeTestCount=null;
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
  if(["review_filter_capability","review_filtered_page","review_filtered_authors","open_review_filtered_reply"].includes(name)&&!filterPackaged)return send({code:"PGRST202",message:"function unavailable"},404);
  if(["profile_follow_state","set_profile_follow","my_follow_management_available","my_follow_counts","my_following_profiles","unfollow_my_profile_user"].includes(name)&&!followPackaged)return send({code:"PGRST202",message:"function unavailable"},404);
  if(["profile_block_state","set_profile_block","block_management_available","my_blocked_profiles","unblock_my_profile_user","project_reply_members"].includes(name)&&!blockPackaged)return send({code:"PGRST202",message:"function unavailable"},404);
  if(name==="article_mention_capability"&&!articleMentionPackaged)return send({code:"PGRST202",message:"function unavailable"},404);
  if(!activityFixture&&!packaged&&(name.startsWith("review_activity_")||name==="open_review_activity"))return send({code:"PGRST202",message:"function unavailable"},404);
  if(oldSchema&&["personal_review_summary","personal_review_page","open_personal_review_reply","review_mention_candidates","personal_review_project_attention","open_project_review_reply"].includes(name))return send({code:"PGRST202",message:"function unavailable"},404);
  if(oldThreadSchema&&name==="chapter_intro_notes"&&url.searchParams.get("select")?.includes("thread_root_id"))return send({code:"42703",message:"article thread column unavailable"},400);
  if(oldThreadSchema&&name==="commentaries"&&url.searchParams.get("select")?.includes("reply_to_id"))return send({code:"42703",message:"thread column unavailable"},400);
  if(oldSchema&&name==="commentaries"&&url.searchParams.get("select")?.includes("mention_targets"))return send({code:"42703",message:"mention column unavailable"},400);
  const chunks=[];for await(const chunk of req)chunks.push(chunk);const info=chunks.length?JSON.parse(Buffer.concat(chunks)):{};
  const response=await serial(()=>actor(id,async()=>{
    if(name==="legal_documents")return rows("select slug,version,published_at,title,body,requires_acceptance from public.legal_documents where slug='privacy' order by published_at desc,version desc limit 2");
    if(name==="legal_acceptances")return rows("select slug,version from public.legal_acceptances where ($1::text is null or slug=$1) and ($2::text is null or version=$2)",[eq(url,"slug"),eq(url,"version")]);
    if(name==="project_badges")return rows("select * from public.project_badges");
    if(name==="public_profile_drafts")return rows("select * from public.public_profile_drafts where ($1::uuid is null or user_id=$1)",[eq(url,"user_id")]);
    if(name==="read_public_profile")return (await first("select public.read_public_profile($1) data",[info.p_handle])).data;
    if(name==="profile_follow_state")return (await first("select public.profile_follow_state($1) data",[info.p_handle])).data;
    if(name==="set_profile_follow")return (await first("select public.set_profile_follow($1,$2) data",[info.p_handle,info.p_following])).data;
    if(name==="my_follow_management_available")return (await first("select public.my_follow_management_available() data")).data;
    if(name==="my_follow_counts")return rows("select * from public.my_follow_counts()");
    if(name==="my_following_profiles")return rows("select * from public.my_following_profiles()");
    if(name==="unfollow_my_profile_user")return (await first("select public.unfollow_my_profile_user($1) data",[info.p_user])).data;
    if(name==="profile_block_state")return (await first("select public.profile_block_state($1) data",[info.p_handle])).data;
    if(name==="set_profile_block")return (await first("select public.set_profile_block($1,$2) data",[info.p_handle,info.p_blocked])).data;
    if(name==="block_management_available")return (await first("select public.block_management_available() data")).data;
    if(name==="my_blocked_profiles")return rows("select * from public.my_blocked_profiles()");
    if(name==="unblock_my_profile_user")return (await first("select public.unblock_my_profile_user($1) data",[info.p_user])).data;
    if(name==="project_reply_members")return rows("select * from public.project_reply_members($1,$2::uuid[])",[info.p_project,info.p_targets??null]);
    if(name==="profiles"){
      if(req.method==="POST"){const item=Array.isArray(info)?info[0]:info;if(!id||item.id!==id)throw new Error("Wrong fixture profile");await q("update public.profiles set reader_prefs=$1::jsonb where id=$2",[JSON.stringify(item.reader_prefs),id]);return [];}
      return rows("select id,full_name,details_prompted_at,religion,reader_prefs from public.profiles where id=$1",[id??null]);
    }
    if(name==="projects")return rows("select id,slug,title,description,owner_id,created_at,updated_at from public.projects where ($1::text is null or slug=$1) order by updated_at desc",[eq(url,"slug")]);
    if(name==="project_members")return rows("select project_id,user_id,role,access_level,permissions from public.project_members where ($1::bigint is null or project_id=$1) and ($2::uuid is null or user_id=$2)",[eq(url,"project_id"),eq(url,"user_id")]);
    if(name==="article_mention_capability")return (await first("select public.article_mention_capability() enabled")).enabled;
    if(name==="review_filter_capability")return (await first("select public.review_filter_capability() enabled")).enabled;
    if(name==="review_filtered_page")return rows("select * from public.review_filtered_page($1,$2,$3,$4,$5,$6,$7,$8)",[info.p_mode,info.p_status,info.p_project,info.p_author??null,info.p_before??null,info.p_before_kind??null,info.p_before_id??null,info.p_limit]);
    if(name==="review_filtered_authors")return rows("select * from public.review_filtered_authors($1,$2)",[info.p_mode,info.p_project]);
    if(name==="open_review_filtered_reply")return rows("select * from public.open_review_filtered_reply($1,$2,$3,$4,$5,$6)",[info.p_mode,info.p_status,info.p_project,info.p_author??null,info.p_kind,info.p_reply]);
    if(name==="reply_thread_capability")return packaged?(await first("select public.reply_thread_capability() enabled")).enabled:!!(nestedFixture||articleThreadFixture||activityFixture||articleMentionFixture||articleMentionLegacyFixture||articleMentionGateOffFixture);
    if(name.startsWith("review_activity_")||name==="open_review_activity"){
      if(name==="review_activity_project_attention")return rows("select * from public.review_activity_project_attention()");
      if(name==="review_activity_summary")return rows("select * from public.review_activity_summary($1)",[info.p_project]);
      if(name==="review_activity_page")return rows("select * from public.review_activity_page($1,$2,$3,$4,$5,$6)",[info.p_mode,info.p_project,info.p_before,info.p_before_kind,info.p_before_id,info.p_limit]);
      if(name==="open_review_activity")return rows("select * from public.open_review_activity($1,$2,$3)",[info.p_kind,info.p_reply,info.p_project]);
    }
    if(name==="personal_review_project_attention"&&reviewBadgeTestCount!==null)return [{project_id:project.id,unresolved:reviewBadgeTestCount,mentions:0,unread:0,attention:reviewBadgeTestCount}];
    if(name==="personal_review_project_attention")return rows("select * from public.personal_review_project_attention()");
    if(name==="open_project_review_reply")return rows("select * from public.open_project_review_reply($1,$2)",[info.p_reply,info.p_project]);
    if(name==="personal_review_summary"&&reviewBadgeTestCount!==null)return [{unresolved:reviewBadgeTestCount,mentions:0,unread:0,attention:reviewBadgeTestCount}];
    if(name==="personal_review_summary")return rows("select * from public.personal_review_summary($1)",[info.p_project??null]);
    if(name==="personal_review_page")return rows("select * from public.personal_review_page($1,$2,$3,$4,$5)",[info.p_mode,info.p_project??null,info.p_before??null,info.p_before_id??null,info.p_limit]);
    if(name==="open_personal_review_reply")return rows("select * from public.open_personal_review_reply($1)",[info.p_reply]);
    if(name==="review_mention_candidates")return rows("select * from public.review_mention_candidates($1)",[info.p_project]);
    if(name==="studio_member_icons")return rows("select * from public.studio_member_icons($1)",[info.p_project]);
    if(name==="books")return rows("select b.*,jsonb_build_object('title',w.title,'language_code',w.language_code,'sort_order',w.sort_order) works,jsonb_build_array(jsonb_build_object('number',1)) chapters from public.books b join public.works w on w.id=b.work_id where b.slug='genesis'");
    if(name==="chapters")return rows("select id,book_id,number from public.chapters where book_id=$1",[book.id]);
    if(name==="verses")return rows("select v.*,coalesce((select jsonb_agg(jsonb_build_object('body',t.body,'translation_id',t.translation_id)) from public.verse_translations t where t.verse_id=v.id),'[]') verse_translations from public.verses v where v.chapter_id=$1 and ($2::bigint is null or v.id=$2) and ($3::integer is null or v.number=$3)",[chapter.id,eq(url,"id"),eq(url,"number")]);
    if(name==="work_base_translations")return rows("select * from public.work_base_translations where work_id=$1",[book.work_id]);
    if(name==="translations")return rows("select * from public.translations where id=$1",[translation.id]);
    if(name==="project_verse_translations")return rows("select verse_id,body,is_edited from public.project_verse_translations where project_id=$1",[eq(url,"project_id")]);
    if(name==="project_translation_settings")return rows("select edition,locked_at from public.project_translation_settings where project_id=$1",[eq(url,"project_id")]);
    if(name==="studio_save_translation_exact"){await q("select public.studio_save_translation_exact($1,$2,$3,$4,$5,$6::jsonb,$7)",[info.p_project,info.p_book,info.p_chapter,info.p_verse,info.p_body,JSON.stringify(info.p_notes),info.p_edition]);return null;}
    if(name==="studio_insert_commentary")return (await first("select public.studio_insert_commentary($1,$2,$3,$4,$5,$6::jsonb,$7,$8::jsonb,$9,$10) as id",[info.p_project,info.p_verse,info.p_style,info.p_title,info.p_body,JSON.stringify(info.p_document),info.p_end,JSON.stringify(info.p_notes),info.p_previous,info.p_next])).id;
    if(name==="commentaries"&&req.method==="DELETE")return rows("delete from public.commentaries where id=$1 and project_id=$2 and verse_id=$3 returning id",[eq(url,"id"),eq(url,"project_id"),eq(url,"verse_id")]);
    if(name==="chapter_intro_articles")return rows("select a.*,case when ch.id is null then null else jsonb_build_object('number',ch.number,'book_id',ch.book_id) end chapters,case when s.id is null then null else jsonb_build_object('title',s.title,'range_start',s.range_start,'kind',s.kind) end sections from public.chapter_intro_articles a left join public.chapters ch on ch.id=a.chapter_id left join public.sections s on s.id=a.section_id where ($1::bigint is null or a.project_id=$1) and ($2::bigint is null or a.id=$2)",[eq(url,"project_id"),eq(url,"id")]);
    if(name==="chapter_intro_notes"){
      if(req.method==="POST"){const item=Array.isArray(info)?info[0]:info;if(articleMentionPackaged)return rows("insert into public.chapter_intro_notes(article_id,parent_id,quote,body,mention_targets) values($1,$2,$3,$4,$5::jsonb) returning id",[item.article_id,item.parent_id??null,item.quote??null,item.body,JSON.stringify(item.mention_targets??[])]);return rows("insert into public.chapter_intro_notes(article_id,parent_id,quote,body) values($1,$2,$3,$4) returning id",[item.article_id,item.parent_id??null,item.quote??null,item.body]);}
      return rows("select * from public.chapter_intro_notes where ($1::bigint is null or article_id=$1) and ($2::bigint is null or id=$2) and ($3::boolean is not true or parent_id is null)",[eq(url,"article_id"),eq(url,"id"),url.searchParams.get("parent_id")==="is.null"]);
    }
    if(name==="commentaries")return rows("select c.*, '[]'::jsonb commentary_footnotes,coalesce((select jsonb_agg(to_jsonb(d) order by d.id) from public.project_commentary_discussions d where d.commentary_id=c.id),'[]') project_commentary_discussions from public.commentaries c where ($1::bigint is null or c.project_id=$1) and ($2::bigint is null or c.id=$2)",[eq(url,"project_id"),eq(url,"id")]);
    if(name==="project_commentary_discussions"){
      if(req.method==="POST"){const item=Array.isArray(info)?info[0]:info;if(packaged||nestedFixture||activityFixture)return rows("insert into public.project_commentary_discussions(commentary_id,author_id,body,mention_targets,reply_to_id) values($1,$2,$3,$4::jsonb,$5) returning id",[item.commentary_id,item.author_id,item.body,JSON.stringify(item.mention_targets??[]),item.reply_to_id??null]);return rows("insert into public.project_commentary_discussions(commentary_id,author_id,body,mention_targets) values($1,$2,$3,$4::jsonb) returning id",[item.commentary_id,item.author_id,item.body,JSON.stringify(item.mention_targets??[])]);}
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
const app=spawn(process.execPath,["node_modules/next/dist/bin/next",process.env.DRASHX_TEST_START??"start","-H","127.0.0.1","-p",port],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_NESTED_REPLIES_ENABLED:nestedFixture||articleThreadFixture||activityFixture||articleMentionFixture||articleMentionLegacyFixture||articleMentionGateOffFixture||blockFixture||blockGateOffFixture||filterFixture||filterGateOffFixture||gateDisabledFixture?"1":"0",DRASHX_PUBLIC_METRICS_ENABLED:"0",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:4567",NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},stdio:["ignore","inherit","inherit"]});
let browser;
try{
 let ready=false;for(let i=0;i<60&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(3000)})).ok;}catch{await sleep(200);}}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 const make=async(id,width)=>{const ctx=await browser.newContext({viewport:{width,height:860},isMobile:width<768,hasTouch:width<768});await ctx.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());if(id)await ctx.addCookies([{name:"sb-127-auth-token",value:session(id),url:base}]);return ctx;};
 if(filterFixture||filterGateOffFixture){
  await q("update public.project_members set access_level='reply_only' where project_id=$1 and user_id=$2",[project.id,viewer]);
  const labels=await actor(owner,()=>q("select * from public.review_mention_candidates($1)",[project.id]));
  const viewerLabel=labels.find(x=>x.user_id===viewer).label,recipientLabel=labels.find(x=>x.user_id===recipient).label;
  const ids=[];
  for(let i=0;i<24;i++){
    const author=i<12?viewer:recipient;
    const row=await actor(author,()=>first("insert into public.project_commentary_discussions(commentary_id,author_id,body) values($1,$2,$3) returning id",[commentary.id,author,"Filter fixture "+i]));
    ids.push(row.id);await q("update public.project_commentary_discussions set created_at=$1 where id=$2",[i<12?"2026-12-20T10:00:00Z":"2026-12-20T11:00:00Z",row.id]);
  }
  await actor(owner,()=>q("update public.project_commentary_discussions set resolved_at=now() where id=any($1::bigint[])",[[ids[0],ids[1],ids[12]]]));
  const root=await actor(owner,()=>first("insert into public.project_commentary_discussions(commentary_id,author_id,body) values($1,$2,'Direct filter target') returning id",[commentary.id,owner]));
  const direct=await actor(recipient,()=>first("insert into public.project_commentary_discussions(commentary_id,author_id,body,reply_to_id) values($1,$2,'New direct commentary',$3) returning id",[commentary.id,recipient,root.id]));
  const article=await first("insert into public.chapter_intro_articles(project_id,scope,chapter_id,title,body) values($1,'chapter',$2,'Filter article','Fixture text') returning id",[project.id,chapter.id]);
  const articleRoot=await actor(owner,()=>first("insert into public.chapter_intro_notes(article_id,body) values($1,'Article root') returning id",[article.id]));
  const articleReply=await actor(viewer,()=>first("insert into public.chapter_intro_notes(article_id,parent_id,body) values($1,$2,'Direct article') returning id",[article.id,articleRoot.id]));
  for(const [width,scheme] of (filterGateOffFixture?[[390,"light"]]:[[320,"dark"],[390,"light"],[1280,"dark"]])){
   const c=await make(owner,width),p=await c.newPage();p.setDefaultTimeout(18000);await p.emulateMedia({colorScheme:scheme});
   await p.goto(base+"/review?project=review-fixture"+(filterGateOffFixture?"&status=all&user="+viewer:""));
   const list=p.getByRole("list",{name:"Review items",exact:true});await list.waitFor();
   if(filterGateOffFixture){
    await p.waitForURL(url=>!url.searchParams.has("status")&&!url.searchParams.has("user"));
    assert.equal(await p.getByRole("combobox",{name:"Review collaborator"}).count(),0);assert.equal(await p.getByRole("navigation",{name:"Notification status"}).count(),0);
    assert.equal(await list.getByRole("listitem").count(),10);assert.equal(await list.getByText(/Filter fixture [0-9]$/).count(),0);
    await c.close();console.log("Filter gate off: legacy unfiltered first page and no dormant controls PASS");continue;
   }
   const picker=p.getByRole("combobox",{name:"Review collaborator"});await picker.waitFor();assert.equal(await p.getByRole("combobox",{name:"Review project"}).count(),0);
   await picker.click();await p.getByRole("option",{name:viewerLabel,exact:true}).click();await p.waitForURL(url=>url.searchParams.get("user")===viewer);
   await p.waitForFunction(()=>document.querySelectorAll('ul[aria-label="Review items"] > li').length===10);
   assert.equal(await list.getByText(new RegExp(recipientLabel)).count(),0);await list.getByText(new RegExp(viewerLabel)).first().waitFor();
   assert.equal(await p.getByRole("link",{name:"Next",exact:true}).count(),0);
   const statuses=p.getByRole("navigation",{name:"Notification status"});await statuses.getByRole("link",{name:"All",exact:true}).click();await p.waitForURL(url=>url.searchParams.get("status")==="all");
   await p.getByRole("link",{name:"Next",exact:true}).click();await p.waitForURL(url=>url.searchParams.has("beforeKind"));
   await p.waitForFunction(()=>document.querySelectorAll('ul[aria-label="Review items"] > li').length===2);
   assert.equal(await list.getByText("Resolved",{exact:true}).count(),2);
   const queryCursor=new URL(p.url()).search;const item=list.locator(`#review-reply-${ids[0]}`);await item.getByRole("button").click();await p.waitForURL(url=>url.searchParams.get("reply")===String(ids[0]));
   const pane=width<768?p.getByRole("dialog",{name:"Commentary"}):p.getByRole("complementary",{name:"Commentary panel"});
   await pane.locator(`[data-commentary-reply="${ids[0]}"]`).waitFor();await p.waitForFunction(id=>document.activeElement?.getAttribute("data-commentary-reply")===String(id),ids[0]);
   await pane.getByRole("link",{name:"Return to review queue",exact:true}).click();await p.waitForURL(url=>url.pathname==="/review"&&url.search===queryCursor&&url.hash===`#review-reply-${ids[0]}`);
   await list.locator(`#review-reply-${ids[0]}`).waitFor();
   await p.getByRole("navigation",{name:"Review filters",exact:true}).getByRole("link",{name:/Mentions & replies/}).click();await p.waitForURL(url=>url.searchParams.get("mode")==="activity"&&url.searchParams.get("user")===viewer&&!url.searchParams.has("beforeId"));
   await list.locator(`#review-article-reply-${articleReply.id}`).waitFor();assert.equal(await list.getByRole("listitem").count(),1);
   await statuses.getByRole("link",{name:"Unresolved",exact:true}).click();await p.waitForURL(url=>url.searchParams.get("status")==="unresolved");await p.getByText("No replies match these filters.",{exact:true}).waitFor();
   await picker.click();await p.getByRole("option",{name:"All people",exact:true}).click();await p.waitForURL(url=>!url.searchParams.has("user"));
   await list.locator(`#review-reply-${direct.id}`).waitFor();assert.equal(await list.getByRole("listitem").count(),1);
   await picker.click();await p.getByRole("option",{name:recipientLabel,exact:true}).click();await p.waitForURL(url=>url.searchParams.get("user")===recipient);
   const main=p.locator("[data-project-context]:visible").getByRole("button",{name:/Project menu, current:/});await main.click();
   const projects=p.getByRole("dialog",{name:"Projects",exact:true});await projects.getByRole("link",{name:"Unshared fixture",exact:true}).click();
   await p.waitForURL(url=>url.pathname==="/review"&&url.searchParams.get("project")==="unshared-fixture"&&!url.searchParams.has("user")&&!url.searchParams.has("status"));
   await p.getByText("No mentions or direct replies yet.",{exact:true}).waitFor();
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await c.close();console.log(width,scheme,"author beyond first page, status all resolved, typed next and exact return, activity scope and filter clearing PASS");
  }
 }else if(followFixture||followGateOffFixture){
  await q("insert into private.profile_publication_policies(version,reviewed_published_at,reviewed_title,reviewed_body_sha256) select version,published_at,title,encode(sha256(convert_to(body,'UTF8')),'hex') from public.legal_documents where slug='privacy' and version=$1 on conflict do nothing",[privacy.version]);
  const handles=new Map([[owner,"fixture-owner"],[recipient,"fixture-recipient"],[viewer,"fixture-viewer"]]);
  for(const [id,handle] of handles)await serial(()=>actor(id,()=>q("insert into public.public_profile_drafts(user_id,public_name,handle,published,publication_consent_at,publication_privacy_version,search_discoverable) values($1,$2,$2,true,now(),$3,true)",[id,handle,privacy.version])));
  const open=async(id,width,href)=>{const c=await make(id,width),p=await c.newPage();p.setDefaultTimeout(18000);await p.goto(base+href);return {c,p};};
  const recipientProfile="/people/fixture-recipient",ownerProfile="/people/fixture-owner";
  if(followGateOffFixture){
    const t=await open(owner,390,recipientProfile);
    await t.p.getByRole("button",{name:"Block",exact:true}).waitFor();
    assert.equal(await t.p.getByRole("button",{name:"Follow @fixture-recipient",exact:true}).count(),0);
    await t.p.goto(base+"/settings?section=account");await t.p.getByRole("heading",{name:"Your account",exact:true}).waitFor();
    assert.equal(await t.p.getByRole("heading",{name:"Your connections",exact:true}).count(),0);
    await t.c.close();console.log("Follow creation gate off: block control intact, no dormant follow UI PASS");
  }else{
    const guest=await open(null,390,recipientProfile);await guest.p.getByRole("heading",{name:"fixture-recipient",exact:true}).waitFor();
    assert.equal(await guest.p.getByRole("button",{name:/^Follow @/}).count(),0);assert.equal(await guest.p.getByText("Followers",{exact:true}).count(),0);await guest.c.close();
    for(const [width,scheme] of [[320,"dark"],[390,"light"],[1280,"dark"]]){
      const author=await open(owner,width,recipientProfile),other=await open(recipient,width,ownerProfile);
      await author.p.emulateMedia({colorScheme:scheme});await other.p.emulateMedia({colorScheme:scheme});
      const aFollow=()=>author.p.getByRole("button",{name:"Follow @fixture-recipient",exact:true}),aUnfollow=()=>author.p.getByRole("button",{name:"Unfollow @fixture-recipient",exact:true});
      const bFollow=()=>other.p.getByRole("button",{name:"Follow @fixture-owner",exact:true}),bUnfollow=()=>other.p.getByRole("button",{name:"Unfollow @fixture-owner",exact:true});
      await aFollow().waitFor();assert((await aFollow().boundingBox()).height>=44);await aFollow().click();await aUnfollow().waitFor();
      assert.equal(await author.p.getByText("Mutual follow",{exact:true}).count(),0);assert.equal(await author.p.getByText("Followers",{exact:true}).count(),0);
      await other.p.reload();await bFollow().waitFor();assert.equal(await other.p.getByText("Mutual follow",{exact:true}).count(),0);
      await bFollow().click();await bUnfollow().waitFor();await other.p.getByText("Mutual follow",{exact:true}).waitFor();
      await author.p.reload();await author.p.getByText("Mutual follow",{exact:true}).waitFor();
      await author.p.goto(base+"/settings?section=account");const connectionHeading=author.p.getByRole("heading",{name:"Your connections",exact:true});await connectionHeading.waitFor();
      const section=author.p.locator("section").filter({has:connectionHeading}).last();
      await section.getByText("Followers",{exact:true}).waitFor();assert.equal(await section.locator("dd").allTextContents().then(x=>x.join(",")),"1,1");
      await author.p.goto(base+recipientProfile);await aUnfollow().waitFor();
      author.p.once("dialog",dialog=>dialog.accept());await author.p.getByRole("button",{name:"Block",exact:true}).click();
      await author.p.getByRole("button",{name:"Unblock",exact:true}).waitFor();await aUnfollow().waitFor({state:"detached"});
      assert.equal((await serial(()=>q("select * from private.user_follows"))).length,0);
      await other.p.reload();await other.p.getByRole("button",{name:"Block",exact:true}).waitFor();assert.equal(await bFollow().count()+await bUnfollow().count(),0);
      await author.p.getByRole("button",{name:"Unblock",exact:true}).click();await aFollow().waitFor();
      await other.p.reload();await bFollow().waitFor();assert.equal(await other.p.getByText("Mutual follow",{exact:true}).count(),0);
      await aFollow().click();await aUnfollow().waitFor();
      await serial(()=>actor(recipient,()=>q("update public.public_profile_drafts set published=false,publication_consent_at=null where user_id=$1",[recipient])));
      await author.p.goto(base+"/settings?section=account");await connectionHeading.waitFor();await author.p.getByText("Followed account",{exact:true}).waitFor();
      await author.p.getByRole("button",{name:/^Unfollow account followed /}).click();await author.p.getByText("You aren’t following anyone yet.",{exact:true}).waitFor();
      assert.equal((await serial(()=>q("select * from private.user_follows"))).length,0);
      await serial(()=>actor(recipient,()=>q("update public.public_profile_drafts set published=true,publication_consent_at=now(),publication_privacy_version=$2 where user_id=$1",[recipient,privacy.version])));
      assert(await author.p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert(await other.p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await author.c.close();await other.c.close();console.log(width,scheme,"follow, mutual, private counts, block removal both ways, no restoration, hidden-profile unfollow PASS");
    }
  }
 }else if(blockFixture||blockGateOffFixture){
  // Only the isolated fixture registry receives this synthetic reviewed
  // publication notice, matching the fixture's legal acceptance version.
  await q("insert into private.profile_publication_policies(version,reviewed_published_at,reviewed_title,reviewed_body_sha256) select version,published_at,title,encode(sha256(convert_to(body,'UTF8')),'hex') from public.legal_documents where slug='privacy' and version=$1 on conflict do nothing",[privacy.version]);
  const handles=new Map([[owner,"fixture-owner"],[recipient,"fixture-recipient"],[viewer,"fixture-viewer"]]);
  for(const [id,handle] of handles)await serial(()=>actor(id,()=>q("insert into public.public_profile_drafts(user_id,public_name,handle,published,publication_consent_at,publication_privacy_version,search_discoverable) values($1,$2,$2,true,now(),$3,true)",[id,handle,privacy.version])));
  const open=async(id,width,href)=>{const c=await make(id,width),p=await c.newPage();p.setDefaultTimeout(18000);await p.goto(base+href);return{c,p};};
  const recipientProfile="/people/fixture-recipient",ownerProfile="/people/fixture-owner";
  if(blockGateOffFixture){
    const profile=await open(owner,390,recipientProfile);await profile.p.getByRole("heading",{name:"fixture-recipient",exact:true}).waitFor();
    assert.equal(await profile.p.getByRole("button",{name:"Block",exact:true}).count(),0);
    await profile.p.goto(base+"/settings?section=security");await profile.p.getByRole("heading",{name:"Security and password",exact:true}).waitFor();assert.equal(await profile.p.getByRole("heading",{name:"Blocked accounts",exact:true}).count(),0);
    await profile.c.close();console.log("Block gate off: no dormant public or Settings controls PASS");
  }else{
    const guest=await open(null,390,recipientProfile);await guest.p.getByRole("heading",{name:"fixture-recipient",exact:true}).waitFor();assert.equal(await guest.p.getByRole("button",{name:"Block",exact:true}).count(),0);await guest.c.close();
    const root=await serial(()=>actor(owner,()=>first("insert into public.project_commentary_discussions(commentary_id,author_id,body) values($1,$2,'Owner discussion root') returning id",[commentary.id,owner])));
    const preexisting=await serial(()=>actor(recipient,()=>first("insert into public.project_commentary_discussions(commentary_id,author_id,body,reply_to_id) values($1,$2,'Earlier reply',$3) returning id",[commentary.id,recipient,root.id])));
    const article=await first("insert into public.chapter_intro_articles(project_id,scope,title,body) values($1,'project','Shared article','Article content') returning id",[project.id]);
    const rootNote=await serial(()=>actor(owner,()=>first("insert into public.chapter_intro_notes(article_id,body) values($1,'Owner article note') returning id",[article.id])));
    const editorHref="/projects/review-fixture/commentary/genesis/1?v=1",articleHref=`/projects/review-fixture/commentary/genesis/1/introductions/${article.id}`;
    for(const [width,scheme] of [[320,"dark"],[390,"light"],[1280,"dark"]]){
      const author=await open(owner,width,recipientProfile),collaborator=await open(recipient,width,ownerProfile);
      await author.p.emulateMedia({colorScheme:scheme});await collaborator.p.emulateMedia({colorScheme:scheme});
      const block=author.p.getByRole("button",{name:"Block",exact:true});await block.waitFor();
      assert((await block.boundingBox()).height>=44);
      author.p.once("dialog",dialog=>dialog.dismiss());await block.click();
      assert.equal((await serial(()=>q("select * from private.user_blocks"))).length,0);
      author.p.once("dialog",dialog=>dialog.accept());await block.click();await author.p.getByRole("button",{name:"Unblock",exact:true}).waitFor();
      assert.equal((await serial(()=>q("select * from private.user_blocks"))).length,1);
      await collaborator.p.reload();await collaborator.p.getByRole("button",{name:"Block",exact:true}).waitFor(); // incoming block not exposed
      await author.p.goto(base+"/review?project=review-fixture&mode=activity");await author.p.getByText("No mentions or direct replies yet.",{exact:true}).waitFor();
      await collaborator.p.goto(base+editorHref);await collaborator.p.getByRole("button",{name:/Open commentary for .*1:1/}).first().click();
      const pane=width<768?collaborator.p.getByRole("dialog",{name:"Commentary"}):collaborator.p.getByRole("complementary",{name:"Commentary panel"});
      await pane.getByRole("heading",{name:"Fixture commentary",exact:true}).waitFor();
      const thread=pane.locator("details[data-commentary-thread]").first();await thread.locator("summary").click();
      await thread.getByText("Owner discussion root",{exact:true}).waitFor();
      await thread.getByText("Earlier reply",{exact:true}).waitFor();
      assert.equal(await thread.locator(`[data-commentary-reply="${root.id}"]`).getByRole("button",{name:/^Reply to /}).count(),0);
      assert.equal(await thread.getByRole("textbox",{name:"Write a reply",exact:true}).filter({visible:true}).count(),0);
      const self=thread.locator(`[data-commentary-reply="${preexisting.id}"]`).getByRole("button",{name:/^Reply to /});
      await self.waitFor({state:"attached"});if(width>=768)await thread.locator(`[data-commentary-reply="${preexisting.id}"]`).hover();await self.click();const draft=thread.getByRole("textbox",{name:"Write a reply",exact:true});await draft.waitFor();await draft.fill("Draft before cancellation");
      await thread.getByRole("button",{name:"Cancel reply target",exact:true}).click();await draft.waitFor({state:"hidden"});await collaborator.p.waitForFunction(id=>document.activeElement?.closest("[data-commentary-reply]")?.getAttribute("data-commentary-reply")===String(id),preexisting.id);
      await self.click();await draft.waitFor();assert.equal(await draft.inputValue(),"Draft before cancellation");
      await collaborator.p.goto(base+articleHref);const notes=collaborator.p.getByRole("complementary",{name:"Private notes"});await notes.getByText("Owner article note",{exact:true}).waitFor();assert.equal(await notes.locator(`[data-article-note="${rootNote.id}"]`).getByRole("button",{name:/^Reply to /}).count(),0);
      await author.p.goto(base+"/settings?section=security");const list=author.p.getByRole("heading",{name:"Blocked accounts",exact:true});await list.waitFor();
      await author.p.getByRole("button",{name:"Unblock @fixture-recipient",exact:true}).waitFor();
      await serial(()=>actor(recipient,()=>q("update public.public_profile_drafts set published=false,publication_consent_at=null where user_id=$1",[recipient])));
      await author.p.reload();await list.waitFor();await author.p.getByText("Blocked account",{exact:true}).waitFor();
      await author.p.getByRole("button",{name:/^Unblock account blocked /}).click();await author.p.getByText("No blocked accounts.",{exact:true}).waitFor();
      assert.equal((await serial(()=>q("select * from private.user_blocks"))).length,0);
      await serial(()=>actor(recipient,()=>q("update public.public_profile_drafts set published=true,publication_consent_at=now(),publication_privacy_version=$2 where user_id=$1",[recipient,privacy.version])));
      await collaborator.p.reload();await notes.locator(`[data-article-note="${rootNote.id}"]`).getByRole("button",{name:"Reply to @fixture-owner",exact:true}).waitFor();
      assert(await author.p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert(await collaborator.p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await author.c.close();await collaborator.c.close();console.log(width,scheme,"profile block confirm/cancel, private direction, Review hide, shared reads, reply control, hidden-profile unblock PASS");
    }
  }
 }else if(articleMentionFixture||articleMentionLegacyFixture||articleMentionGateOffFixture){
  const labels=await serial(()=>actor(owner,()=>rows("select * from public.review_mention_candidates($1)",[project.id])));
  const recipientLabel=labels.find(x=>x.user_id===recipient).label,viewerLabel=labels.find(x=>x.user_id===viewer).label,ownerLabel=labels.find(x=>x.user_id===owner).label;
  for(const [width,scheme] of ((articleMentionLegacyFixture||articleMentionGateOffFixture)?[[390,"light"]]:[[320,"dark"],[390,"light"],[1280,"dark"]])){
   const article=await first("insert into public.chapter_intro_articles(project_id,scope,chapter_id,title,body) values($1,'chapter',$2,$3,'A fixture article') returning id",[project.id,chapter.id,"Article mention "+width]);
   const root=await actor(recipient,()=>first("insert into public.chapter_intro_notes(article_id,body) values($1,'Article reply target') returning id",[article.id]));
   const author=await make(owner,width),p=await author.newPage();p.setDefaultTimeout(18000);await p.emulateMedia({colorScheme:scheme});await p.goto(base+`/projects/review-fixture/commentary/genesis/1/introductions/${article.id}`);
   const pane=p.getByRole("complementary",{name:"Private notes"});await pane.waitFor();
   const target=pane.locator(`[data-article-note="${root.id}"]`);await target.getByRole("button",{name:"Reply to "+recipientLabel,exact:true}).click();
   const textarea=pane.getByRole("textbox",{name:"Reply",exact:true});await textarea.fill("@");
   const picker=pane.getByRole("listbox",{name:"Mention project member"});
   if(articleMentionLegacyFixture||articleMentionGateOffFixture){
    assert.equal(await picker.count(),0);
    await textarea.fill("Legacy draft");await pane.getByRole("button",{name:"Cancel article reply target"}).click();assert.equal(await pane.getByRole("textbox",{name:"Private note",exact:true}).inputValue(),"Legacy draft");
    await target.getByRole("button",{name:"Reply to "+recipientLabel,exact:true}).click();await pane.getByRole("button",{name:"Post reply",exact:true}).click();await pane.getByText("Legacy draft",{exact:true}).waitFor();
    console.log(articleMentionGateOffFixture?"Article mention gate off (thread gate on): no picker, reply and draft PASS":"Missing article mention capability: nested reply works, no picker and retained draft PASS");await author.close();continue;
   }
   await picker.waitFor();assert.equal(await picker.getByRole("option",{name:ownerLabel,exact:true}).count(),0);
   assert(await picker.getByRole("option").evaluateAll(els=>els.every(e=>e.getBoundingClientRect().height>=44)));
   await picker.getByRole("option",{name:recipientLabel,exact:true}).click();
   await textarea.press("End");await textarea.press("@");await picker.getByRole("option",{name:viewerLabel,exact:true}).waitFor();
   if(width>=768){await textarea.fill(recipientLabel+" @"+viewerLabel.slice(1));await textarea.press("End");await picker.getByRole("option",{name:viewerLabel,exact:true}).waitFor();await textarea.press("Enter");}
   else await picker.getByRole("option",{name:viewerLabel,exact:true}).click();
   await textarea.press("End");await textarea.type("article reply "+width);const draft=await textarea.inputValue();
   await pane.getByText("2 tagged members",{exact:true}).waitFor();
   await pane.getByRole("button",{name:"Cancel article reply target",exact:true}).click();assert.equal(await pane.getByRole("textbox",{name:"Private note",exact:true}).inputValue(),draft);
   assert.equal(await pane.getByText("2 tagged members",{exact:true}).count(),0);
   await target.getByRole("button",{name:"Reply to "+recipientLabel,exact:true}).click();await pane.getByText("2 tagged members",{exact:true}).waitFor();
   assert.equal(await textarea.inputValue(),draft);
   await pane.getByRole("button",{name:"Post reply",exact:true}).click();
   let saved;for(let i=0;i<40&&!saved;i++){saved=await serial(()=>first("select id,mention_targets from public.chapter_intro_notes where article_id=$1 and body=$2",[article.id,draft.trim()]));if(!saved)await sleep(250);}
   if(!saved)console.log("article mention save diagnostic",await pane.innerText());assert(saved);assert.deepEqual(saved.mention_targets.map(x=>x.user_id).sort(),[recipient,viewer].sort());
   await pane.locator(`[data-article-note="${saved.id}"]`).waitFor();assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   for(const id of [recipient,viewer]){
    const context=await make(id,width),review=await context.newPage();review.setDefaultTimeout(18000);await review.goto(base+"/review?project=review-fixture&mode=activity");
    const item=review.locator(`#review-article-reply-${saved.id}`);await item.waitFor();assert.equal(await item.count(),1);
    await item.getByText(id===viewer?"Article · Mention":"Article · Reply to you",{exact:true}).waitFor();assert.equal(await item.getByLabel("Unread").count(),1);
    await item.getByRole("button").click();await review.waitForURL(url=>url.searchParams.get("note")===String(saved.id)&&url.pathname.endsWith("/introductions/"+article.id));
    await review.waitForFunction(n=>document.activeElement?.getAttribute("data-article-note")===String(n),saved.id);
    await review.getByRole("link",{name:"Return to review queue",exact:true}).click();await review.waitForURL(url=>url.hash===`#review-article-reply-${saved.id}`);await item.waitFor();assert.equal(await item.getByLabel("Unread").count(),0);
    await context.close();
   }
   await author.close();console.log(width,scheme,"article selected mentions, direct overlap, mention-only exact Review focus/read, cancel draft, and keyboard/touch PASS");
  }
 }else if(activityFixture){
  await q("insert into public.project_members(project_id,user_id,role,access_level) values($1,$2,'viewer','read_only')",[otherProject.id,recipient]);
  const article=await first("insert into public.chapter_intro_articles(project_id,scope,chapter_id,title,body) values($1,'chapter',$2,'Notification article','Fixture text') returning id",[project.id,chapter.id]);
  const root=await actor(recipient,()=>first("insert into public.project_commentary_discussions(commentary_id,author_id,body) values($1,$2,'Commentary target') returning id",[commentary.id,recipient]));
  const articleRoot=await actor(recipient,()=>first("insert into public.chapter_intro_notes(article_id,body) values($1,'Article target') returning id",[article.id]));
  const label=(await actor(owner,()=>first("select label from public.review_mention_candidates($1) where user_id=$2",[project.id,recipient]))).label;
  for(let i=0;i<7;i++)await actor(owner,()=>q("insert into public.project_commentary_discussions(commentary_id,author_id,body,reply_to_id,mention_targets) values($1,$2,$3,$4,$5::jsonb)",[commentary.id,owner,i===0?label+" Direct commentary "+i:"Direct commentary "+i,root.id,JSON.stringify(i===0?[{user_id:recipient,label}]:[])]));
  for(let i=0;i<6;i++)await actor(owner,()=>q("insert into public.chapter_intro_notes(article_id,parent_id,body) values($1,$2,$3)",[article.id,articleRoot.id,"Direct article "+i]));
  await q("update public.project_commentary_discussions set created_at='2026-12-20T12:00:00Z'");await q("update public.chapter_intro_notes set created_at='2026-12-20T12:00:00Z'");
  for(const [width,scheme] of [[320,"dark"],[390,"light"],[1280,"dark"]]){
   await q("delete from public.review_reply_receipts where user_id=$1",[recipient]);await q("delete from private.article_activity_receipts where user_id=$1",[recipient]);
   const c=await make(recipient,width),p=await c.newPage();p.setDefaultTimeout(15000);await p.emulateMedia({colorScheme:scheme});
   await p.goto(base+"/review?project=review-fixture");
   await p.getByRole("link",{name:"Mentions & replies (13)",exact:true}).waitFor();
   const nav=p.getByRole("navigation",{name:"Workspace navigation",exact:true}).filter({visible:true});
   await nav.getByRole("link",{name:"Review, 13 items need review",exact:true}).waitFor();
   await p.getByRole("link",{name:"Mentions & replies (13)",exact:true}).click();await p.waitForURL(url=>url.searchParams.get("mode")==="activity");
   const list=p.getByRole("list",{name:"Review items",exact:true});await list.waitFor();assert.equal(await list.getByRole("listitem").count(),10);
   const seen=new Set(await list.getByRole("listitem").evaluateAll(els=>els.map(el=>el.id)));assert.equal(seen.size,10);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   const next=p.getByRole("link",{name:"Next",exact:true});await next.click();await p.waitForURL(url=>url.searchParams.has("beforeKind"));
   await p.waitForFunction(()=>document.querySelectorAll('ul[aria-label="Review items"] > li').length===3);
   const cursor=new URL(p.url()).search;const secondRows=await list.getByRole("listitem").evaluateAll(els=>els.map(el=>el.id));
   for(const id of secondRows){assert(!seen.has(id));seen.add(id);}assert.equal(seen.size,13);
   const articleItem=list.locator('li[data-review-source="article"]').first();
   const articleReplyId=Number((await articleItem.getAttribute("id")).replace("review-article-reply-",""));
   await articleItem.getByRole("button").click();await p.waitForURL(url=>url.pathname.endsWith("/introductions/"+article.id)&&url.searchParams.get("note")===String(articleReplyId));
   const articleNote=p.locator(`[data-article-note="${articleReplyId}"]`);await articleNote.waitFor();await p.waitForFunction(id=>document.activeElement?.getAttribute("data-article-note")===String(id),articleReplyId);
   assert((await serial(()=>first("select read_at from private.article_activity_receipts where user_id=$1 and reply_id=$2",[recipient,articleReplyId])))?.read_at);
   assert.equal((await serial(()=>q("select reply_id from public.review_reply_receipts where user_id=$1",[recipient]))).length,0,"article click must not mark colliding commentary ID");
   await p.getByRole("link",{name:"Return to review queue",exact:true}).click();await p.waitForURL(url=>url.pathname==="/review"&&url.search===cursor&&url.hash===`#review-article-reply-${articleReplyId}`);
   await list.locator(`#review-article-reply-${articleReplyId}`).waitFor();assert.equal(await list.locator(`#review-article-reply-${articleReplyId}`).getByLabel("Unread").count(),0);
   await p.getByRole("link",{name:"First page",exact:true}).click();await p.waitForURL(url=>!url.searchParams.has("beforeId"));
   const comment=list.locator('li[data-review-source="commentary"]').first();await comment.waitFor();
   const commentId=Number((await comment.getAttribute("id")).replace("review-reply-",""));
   await comment.getByRole("button").click();await p.waitForURL(url=>url.pathname==="/projects/review-fixture/commentary/genesis/1"&&url.searchParams.get("reply")===String(commentId));
   const pane=width<768?p.getByRole("dialog",{name:"Commentary"}):p.getByRole("complementary",{name:"Commentary panel"});await pane.locator(`[data-commentary-reply="${commentId}"]`).waitFor();
   await p.waitForFunction(id=>document.activeElement?.getAttribute("data-commentary-reply")===String(id),commentId);
   assert((await serial(()=>first("select read_at from public.review_reply_receipts where user_id=$1 and reply_id=$2",[recipient,commentId])))?.read_at);
   await pane.getByRole("link",{name:"Return to review queue"}).click();await p.waitForURL(url=>url.pathname==="/review"&&url.hash===`#review-reply-${commentId}`);
   await nav.getByRole("link",{name:"Review, 11 items need review",exact:true}).waitFor();
   const selector=p.locator("[data-project-context]:visible").getByRole("button",{name:/Project menu, current:/});await selector.click();const projects=p.getByRole("dialog",{name:"Projects",exact:true});await projects.waitFor();
   const current=projects.getByRole("link",{name:/Review fixture, 11 items need review/});assert(await current.isVisible());
   await projects.getByRole("link",{name:"Unshared fixture",exact:true}).click();await p.waitForURL(url=>url.pathname==="/review"&&url.searchParams.get("project")==="unshared-fixture"&&url.searchParams.get("mode")==="activity");
   await p.getByText("No mentions or direct replies yet.",{exact:true}).waitFor();
   await c.close();console.log(width,scheme,"combined activity dedup, typed cursor, exact article and commentary focus/read/return, 13→11 badges, project switch PASS");
  }
 }else if(articleThreadFixture){
  const labels=await serial(()=>actor(recipient,()=>rows("select * from public.review_mention_candidates($1)",[project.id])));
  const ownerLabel=labels.find(x=>x.user_id===owner).label,recipientLabel=labels.find(x=>x.user_id===recipient).label;
  const article=await first("insert into public.chapter_intro_articles(project_id,scope,title,body) values($1,'project','Threaded article','A selected passage for the fixture.') returning id",[project.id]);
  const href=base+`/projects/review-fixture/commentary/genesis/1/introductions/${article.id}`;
  for(const [width,colorScheme] of [[320,"light"],[390,"dark"],[1280,"light"]]){
   const root=await first("insert into public.chapter_intro_notes(article_id,author_id,body,quote) values($1,$2,$3,'Existing quote') returning id",[article.id,owner,"Article root "+width]);
   const other=await first("insert into public.chapter_intro_notes(article_id,author_id,body) values($1,$2,$3) returning id",[article.id,owner,"Separate article root "+width]);
   const open=async(id)=>{const c=await make(id,width),p=await c.newPage();p.setDefaultTimeout(15000);await p.emulateMedia({colorScheme});await p.goto(href);const pane=p.getByRole("complementary",{name:"Private notes"});await pane.waitFor();return {c,p,pane};};
   const author=await open(owner),collaborator=await open(recipient);
   const row=(t,id)=>t.pane.locator(`[data-article-note="${id}"]`);
   const text=t=>t.pane.locator('textarea[name="body"]');
   const choose=async(t,id,label)=>{await row(t,id).getByRole("button",{name:"Reply to "+label,exact:true}).click();await t.pane.getByText("Replying to "+label,{exact:true}).waitFor();};
   const post=async(t,body)=>{await text(t).fill(body);await t.pane.getByRole("button",{name:"Post reply",exact:true}).click();let saved;
      for(let i=0;i<30&&!saved;i++){saved=await serial(()=>first("select id,parent_id,thread_root_id from public.chapter_intro_notes where body=$1",[body]));if(!saved)await sleep(300);}assert(saved);await row(t,saved.id).waitFor();return saved;};
   await row(collaborator,root.id).getByText("Existing quote",{exact:true}).waitFor();
   await choose(collaborator,root.id,ownerLabel);
   assert.equal(await text(collaborator).count(),1);await text(collaborator).fill("Article draft");
   await collaborator.pane.getByRole("button",{name:"Cancel article reply target",exact:true}).click();
   assert.equal(await text(collaborator).inputValue(),"Article draft");
   assert.equal(await collaborator.pane.locator('input[name="parent"]').count(),0);
   await choose(collaborator,root.id,ownerLabel);
   const child=await post(collaborator,"Article child "+width);assert.equal(child.parent_id,root.id);assert.equal(child.thread_root_id,root.id);
   await author.p.reload();await row(author,child.id).waitFor();await choose(author,child.id,recipientLabel);
   const grandchild=await post(author,"Article grandchild "+width);assert.equal(grandchild.parent_id,child.id);assert.equal(grandchild.thread_root_id,root.id);
   await row(author,grandchild.id).getByText("Reply to "+recipientLabel,{exact:true}).waitFor();
   const group=author.pane.locator(`[data-article-thread-root="${root.id}"]`);
   assert.deepEqual(await group.locator("[data-article-note]").evaluateAll(els=>els.map(el=>Number(el.getAttribute("data-article-note")))),[root.id,child.id,grandchild.id]);
   assert.equal(await group.locator('[data-nested-note="true"]').count(),2);
   assert.equal(await author.pane.locator(`[data-article-thread-root="${other.id}"] [data-article-note]`).count(),1);
   const viewerPage=await open(viewer);assert.equal(await viewerPage.pane.getByRole("button",{name:/^Reply to /}).count(),0);assert.equal(await viewerPage.pane.getByRole("button",{name:"New note",exact:true}).count(),0);await viewerPage.c.close();
   // Root-note selection remains available independently of reply targeting.
   const passage=author.p.getByRole("article").getByText("A selected passage for the fixture.",{exact:true});
   await passage.evaluate(el=>{const r=document.createRange();r.selectNodeContents(el);const selection=window.getSelection();selection.removeAllRanges();selection.addRange(r);});
   await author.pane.getByRole("button",{name:"New note",exact:true}).click();
   await author.pane.locator('input[name="quote"]').waitFor({state:"attached"});
   assert.equal(await author.pane.locator('input[name="quote"]').inputValue(),"A selected passage for the fixture.");
   await text(author).fill("Quoted new note "+width);await author.pane.getByRole("button",{name:"Add note",exact:true}).click();
   await author.pane.getByText("Quoted new note "+width,{exact:true}).waitFor();
   const quote=await serial(()=>first("select quote,parent_id from public.chapter_intro_notes where body=$1",["Quoted new note "+width]));assert.equal(quote?.quote,"A selected passage for the fixture.");assert.equal(quote?.parent_id,null);
   // No new destructive article-note rights. Privileged fixture removes one
   // root to prove surviving group remains visible with neutral attribution.
   await serial(()=>q("delete from public.chapter_intro_notes where id=$1",[root.id]));
   await author.p.reload();await group.getByText("Original note unavailable",{exact:true}).waitFor();
   await row(author,child.id).getByText("Reply to unavailable reply",{exact:true}).waitFor();
   assert.equal(await group.locator("[data-article-note]").count(),2);
   assert(await author.p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await collaborator.c.close();await author.c.close();console.log(width,colorScheme,"article nested reply, cancel retains draft, quote preserved, one group, readonly and removed-root display PASS");
  }
  oldThreadSchema=true;const c=await make(recipient,390),p=await c.newPage();await p.goto(href);const pane=p.getByRole("complementary",{name:"Private notes"});await pane.getByRole("button",{name:"New note",exact:true}).waitFor();assert.equal(await pane.getByRole("button",{name:/^Reply to /}).count(),0);await c.close();console.log("Missing article thread column preserves legacy note UI PASS");
 }else if(nestedFixture){
  const labels=await serial(()=>actor(recipient,()=>rows("select * from public.review_mention_candidates($1)",[project.id])));
  const ownerLabel=labels.find(x=>x.user_id===owner).label,recipientLabel=labels.find(x=>x.user_id===recipient).label;
  for(const width of [320,390,1280]){
   const root=await first("insert into public.project_commentary_discussions(commentary_id,author_id,body) values($1,$2,$3) returning id",[commentary.id,owner,"Root fixture "+width]);
   const other=await first("insert into public.project_commentary_discussions(commentary_id,author_id,body) values($1,$2,$3) returning id",[commentary.id,owner,"Separate root "+width]);
   const open=async(id)=>{
    const c=await make(id,width),p=await c.newPage();p.setDefaultTimeout(15000);
    if(width===390)await p.emulateMedia({colorScheme:"dark"});
    await p.goto(base+"/projects/review-fixture/commentary/genesis/1?v=1");
    await p.getByRole("button",{name:/Open commentary for .*1:1/}).first().click();
    const pane=width<768?p.getByRole("dialog",{name:"Commentary"}):p.getByRole("complementary",{name:"Commentary panel"});
    await pane.waitFor();
    const thread=pane.locator("details[data-commentary-thread]").first();await thread.locator("summary").click();
    return {c,p,pane,thread};
   };
   const author=await open(owner),collaborator=await open(recipient);
   const row=(t,id)=>t.thread.locator(`[data-commentary-reply="${id}"]`);
   const choose=async(t,id,label)=>{const item=row(t,id);await item.waitFor();if(width>=768)await item.hover();await item.getByRole("button",{name:"Reply to "+label,exact:true}).click();await t.thread.getByText("Replying to "+label,{exact:true}).waitFor();};
   const composer=t=>t.thread.getByRole("textbox",{name:"Write a reply",exact:true});
   const post=async(t,body)=>{await composer(t).fill(body);await t.thread.getByRole("button",{name:"Send reply",exact:true}).click();let saved;for(let i=0;i<30&&!saved;i++){saved=await serial(()=>first("select id,reply_to_id,thread_root_id from public.project_commentary_discussions where body=$1",[body]));if(!saved)await sleep(300);}assert(saved,"reply stored");await row(t,saved.id).waitFor();return saved;};
   assert.equal(await composer(collaborator).count(),1);
   await composer(collaborator).fill("Retain my draft");
   await choose(collaborator,root.id,ownerLabel);
   assert.equal(await composer(collaborator).inputValue(),"Retain my draft");
   await collaborator.thread.getByRole("button",{name:"Cancel reply target",exact:true}).click();
   assert.equal(await composer(collaborator).inputValue(),"Retain my draft");
   assert.equal(await collaborator.thread.locator('input[name="replyTo"]').count(),0);
   await choose(collaborator,root.id,ownerLabel);
   await collaborator.p.waitForFunction(()=>document.activeElement?.getAttribute("aria-label")==="Write a reply");
   const child=await post(collaborator,"Child fixture "+width);
   assert.equal(child.reply_to_id,root.id);assert.equal(child.thread_root_id,root.id);
   // Open a new UI read after the other person's write, then reply to the child.
   await author.c.close();const fresh=await open(owner);
   await choose(fresh,child.id,recipientLabel);
   const grandchild=await post(fresh,"Grandchild fixture "+width);
   assert.equal(grandchild.reply_to_id,child.id);assert.equal(grandchild.thread_root_id,root.id);
   await row(fresh,grandchild.id).getByText("Reply to "+recipientLabel,{exact:true}).waitFor();
   const group=fresh.thread.locator(`[data-reply-thread-root="${root.id}"]`);
   assert.deepEqual(await group.locator("[data-commentary-reply]").evaluateAll(els=>els.map(el=>Number(el.getAttribute("data-commentary-reply")))),[root.id,child.id,grandchild.id]);
   assert.equal(await group.locator('[data-nested-reply="true"]').count(),2);
   assert.equal(await fresh.thread.locator(`[data-reply-thread-root="${other.id}"] [data-commentary-reply]`).count(),1);
   assert.equal(await composer(fresh).count(),1);
   assert(await fresh.p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   const readOnly=await open(viewer);assert.equal(await composer(readOnly).count(),0);
   assert.equal(await readOnly.thread.getByRole("button",{name:/^Reply to /}).count(),0);
   await readOnly.c.close();
   // Original author's deletion leaves both replies as one grouped thread.
   const rootRow=row(fresh,root.id);if(width>=768)await rootRow.hover();
   await rootRow.getByRole("button",{name:"Reply options",exact:true}).click();fresh.p.once("dialog",dialog=>dialog.accept());
   await fresh.p.getByRole("button",{name:"Delete reply",exact:true}).click();await rootRow.waitFor({state:"hidden"});
   await group.getByText("Original reply unavailable",{exact:true}).waitFor();
   assert.deepEqual(await group.locator("[data-commentary-reply]").evaluateAll(els=>els.map(el=>Number(el.getAttribute("data-commentary-reply")))),[child.id,grandchild.id]);
   await row(fresh,child.id).getByText("Reply to unavailable reply",{exact:true}).waitFor();
   assert.equal((await first("select thread_root_id from public.project_commentary_discussions where id=$1",[grandchild.id])).thread_root_id,root.id);
   await collaborator.c.close();await fresh.c.close();
   console.log(width,"single composer, cancel retains draft, child/grandchild groups, actual parent IDs, private alias, permissions, deleted root PASS");
  }
  oldThreadSchema=true;
  const c=await make(recipient,390),p=await c.newPage();await p.goto(base+"/projects/review-fixture/commentary/genesis/1?v=1");await p.getByRole("button",{name:/Open commentary for .*1:1/}).first().click();
  const thread=p.getByRole("dialog",{name:"Commentary"}).locator("details[data-commentary-thread]").first();await thread.locator("summary").click();
  await thread.getByRole("textbox",{name:"Write a reply",exact:true}).waitFor();assert.equal(await thread.getByRole("button",{name:/^Reply to /}).count(),0);
  await c.close();console.log("Missing thread fields: legacy flat reply UI remains available PASS");
 }else if(paginationOnly){
  for(const width of [320,390,1280]){
    const c=await make(owner,width),p=await c.newPage();p.setDefaultTimeout(15000);
    await p.goto(base+"/review?project=review-fixture");
    const list=p.getByRole("list",{name:"Review items",exact:true});
    const seen=new Set();
    for(const size of [10,10,3]){
      await list.waitFor();await p.waitForFunction(n=>document.querySelectorAll('ul[aria-label="Review items"] > li').length===n,size);
      const rows=list.getByRole("listitem");assert.equal(await rows.count(),size);
      for(const id of await rows.evaluateAll(elements=>elements.map(el=>el.id))){assert(!seen.has(id),"Cursor must not repeat a reply with identical timestamp");seen.add(id);}
      assert(await rows.first().getByText("Genesis 1:1",{exact:false}).isVisible());
      assert(await rows.first().locator(".line-clamp-2").isVisible());
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      const next=p.getByRole("link",{name:"Next",exact:true});
      if(size===10){const nextHref=await next.getAttribute("href");assert(nextHref.includes("project=review-fixture")&&nextHref.includes("beforeId="));await next.click();await p.waitForURL(url=>url.searchParams.get("beforeId")===new URL(nextHref,base).searchParams.get("beforeId"));}
      else assert.equal(await next.count(),0);
    }
    assert.equal(seen.size,23);
    await p.getByRole("link",{name:"First page",exact:true}).click();await p.waitForURL(url=>!url.searchParams.has("beforeId"));
    await p.waitForFunction(()=>document.querySelectorAll('ul[aria-label="Review items"] > li').length===10);
    await p.getByRole("link",{name:/Mentions/}).click();await p.waitForURL(url=>url.searchParams.get("mode")==="mentions");assert.equal(new URL(p.url()).searchParams.get("project"),"review-fixture");
    await p.getByText("No replies have mentioned you yet.",{exact:true}).waitFor();
    await c.close();console.log(width,"10/10/3 keyset snippets, first page, no repeats, scope and mention tab PASS");
  }
 }else if(process.env.DRASHX_REVIEW_BADGE_ONLY==="1"){
  for(const width of [390,1280]){
   const ctx=await make(owner,width),page=await ctx.newPage();page.setDefaultTimeout(10000);
   for(const count of [0,1,12,125]){
    reviewBadgeTestCount=count;
    await page.goto(base+"/review?project=review-fixture");
    const nav=page.getByRole("navigation",{name:"Workspace navigation",exact:true}).filter({visible:true});
    const link=nav.getByRole("link",{name:count?`Review, ${count} items need review`:"Review",exact:true});
    await link.waitFor();
    const marker=link.locator("[data-review-badge]");
    if(!count){assert.equal(await marker.count(),0);continue;}
    if(width>=1280){
      await link.locator('[data-review-badge="icon"]').waitFor();
    }
    const anchor=link.locator("[data-review-icon]"),badge=await marker.boundingBox(),icon=await anchor.boundingBox(),tile=await link.boundingBox();
    assert(badge&&icon&&tile);assert.equal(await marker.innerText(),count>99?"99+":String(count));
    assert(badge.y<icon.y&&badge.y+badge.height>icon.y,"badge overlaps the icon's top corner");
    assert(badge.x+badge.width<=tile.x+tile.width+1,JSON.stringify({width,count,badge,icon,tile}));
    if(width<768)assert.equal(await marker.getAttribute("data-review-badge"),"icon");
    assert.equal(await marker.getAttribute("aria-hidden"),"true");
    if(count===125){
      await page.evaluate(()=>{document.documentElement.dir="rtl";});
      const mirrored=await marker.boundingBox(),rtlIcon=await anchor.boundingBox();
      assert(mirrored&&rtlIcon&&mirrored.x<rtlIcon.x+rtlIcon.width/2,"badge mirrors in RTL");
    }
    if(count===125)await page.evaluate(()=>{document.documentElement.dir="ltr";});
    if(width>=1280){
      await page.getByRole("button",{name:"Expand sidebar",exact:true}).click();
      await link.locator('[data-review-badge="label"]').waitFor();
      const label=link.locator(".dx-nav-label"),lb=await label.boundingBox(),bb=await marker.boundingBox();
      assert(lb&&bb&&Math.abs(lb.y+lb.height/2-bb.y-bb.height/2)<4&&bb.x>=lb.x+lb.width-1,"expanded badge beside label");
      await page.getByRole("button",{name:"Collapse sidebar",exact:true}).click();
    }
   }
   console.log(width,"0/1/12/99+, icon overlap, accessible full count, RTL PASS");await ctx.close();
  }
 }else if(process.env.DRASHX_READER_WIDTH_ONLY==="1"){
  for(const width of [320,390,960,1280,1440,1600,1920]){
   const context=await make(owner,width);
   const page=await context.newPage();page.setDefaultTimeout(15000);
   await page.addInitScript(()=>localStorage.setItem("drashx-reader-prefs",JSON.stringify({theme:"system",layout:"stacked",show:"both",fontStep:1,originalFontStep:null,vowels:true,cantillation:true})));
   await page.goto(base+"/projects/review-fixture/commentary/genesis/1?v=1");
   const reader=page.locator('[data-reader-content][data-reader-layout="stacked"]');
   const pane=page.getByRole("region",{name:"Scripture reader",exact:true});
   await reader.waitFor();
   const measure=async()=>{const r=await reader.boundingBox(),p=await pane.boundingBox();assert(r&&p);return {reader:Math.round(r.width),pane:Math.round(p.width),gutter:Math.round(r.x-p.x)};};
   const initial=await measure();
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   if(width>=768){
    assert(initial.reader>=initial.pane*0.9,"use available stacked workspace");
    await page.getByRole("button",{name:/^Hide commentary$/i}).click();
    await page.locator('[data-reader-workspace]:not([data-project-panel-open])').waitFor();
    const focused=await measure();assert(focused.reader<=850,"focused reading preserves comfortable measure");
    await page.getByRole("button",{name:/^Show commentary$/i}).click();
    await page.locator('[data-reader-workspace][data-project-panel-open]').waitFor();
    assert.deepEqual(await measure(),initial,"reopening restores the same layout");
    await page.getByRole("button",{name:"Reader options",exact:true}).click();
    const options=page.getByRole("dialog",{name:"Reader options"});
    await options.getByRole("button",{name:"Side by side",exact:true}).click();
    await options.getByRole("button",{name:"Close options"}).click();
    await page.locator('[data-reader-content][data-reader-layout="parallel"]').waitFor();
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   }else{assert.equal(initial.reader,initial.pane);}
   console.log(width,"reader width PASS",initial);
   await context.close();
  }
 }else if(coverageOnly){
  const source=base+"/projects/review-fixture/commentary/genesis/1";
  const row=(page,number)=>page.locator('[id="Gen.1.'+number+'"]');
  const line=(page,number,lane)=>row(page,number).locator('[data-verse-coverage="'+lane+'"]');
  const openSettings=async(page,width)=>{
   const overflow=page.getByRole("button",{name:"Page options",exact:true});
   if(width<768&&await overflow.isVisible())await overflow.click();
   await page.getByRole("button",{name:"Reader options",exact:true}).click();
   return page.locator('[data-reader-options][role="dialog"]');
  };
  for(const width of process.env.DRASHX_REVIEW_WIDTH?[Number(process.env.DRASHX_REVIEW_WIDTH)]:[320,390,768,1280]){
   const context=await make(owner,width),page=await context.newPage();
   await page.goto(source);
   const c1=line(page,1,"commentary"),c2=line(page,2,"commentary"),c4=line(page,4,"commentary"),t2=line(page,2,"translation"),t3=line(page,3,"translation");
   await c1.waitFor();
   const [b1,b2,b4,tb2,tb3]=await Promise.all([c1,c2,c4,t2,t3].map(l=>l.boundingBox()));
   assert(b1&&b2&&b4&&tb2&&tb3);
   assert.equal(b1.width,2);assert.equal(tb2.width,2);
   assert(Math.abs(b1.y+b1.height-b2.y)<1,"commentary coverage joins");
   assert(Math.abs(tb2.y+tb2.height-tb3.y)<1,"translation coverage joins");
   assert(b4.y>b2.y+b2.height+10,"a verse without commentary breaks the line");
   assert(b1.x>=0&&tb2.x>=b2.x+b2.width+2,"lanes fit without overlap");
   assert.equal(await line(page,3,"commentary").count(),0);
   assert.equal(await line(page,1,"translation").count(),0);
   assert(await row(page,1).locator('p[lang="he"]').innerText().then(s=>s.length>25&&/[ְ-ּ]/.test(s)),"full pointed Hebrew remains");
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   const options=await openSettings(page,width);
   await options.getByRole("button",{name:"Light",exact:true}).click();
   await page.waitForFunction(()=>!document.documentElement.classList.contains("dark"));
   const defaultBlue=await c1.evaluate(e=>getComputedStyle(e).backgroundColor);
   await options.getByRole("button",{name:"Dark",exact:true}).click();
   await page.locator("html.dark").waitFor();
   assert.notEqual(await c1.evaluate(e=>getComputedStyle(e).backgroundColor),defaultBlue);
   await options.getByRole("button",{name:"Commentary color: Teal",exact:true}).click();
   assert.equal(await c1.getAttribute("data-coverage-color"),"teal");
   await options.getByRole("switch",{name:"Edited translation coverage"}).click();
   assert.equal(await t2.count(),0);assert.equal(await c1.count(),1);
   await options.getByRole("switch",{name:"Edited translation coverage"}).click();await t2.waitFor();
   await options.getByRole("button",{name:"Commentary color: Default",exact:true}).click();
   assert.equal(await c1.getAttribute("data-coverage-color"),"blue");
   await options.getByRole("button",{name:"Light",exact:true}).click();
   await options.getByRole("button",{name:"Close options"}).click();
   if(width===1280){
    const r=row(page,3),edit=r.getByRole("button",{name:"Edit translation for Genesis 1:3",exact:true});
    await r.hover();await edit.click();
    const reset=page.getByRole("button",{name:"Reset to base English",exact:true});
    await reset.waitFor();page.once("dialog",dialog=>dialog.accept());await reset.click();
    try{await t3.waitFor({state:"hidden",timeout:7000});}catch(error){console.log("RESET DIAGNOSTIC",await page.locator('[role="alert"],[data-action-toast]').allTextContents(),await q("select verse_id,is_edited from public.project_verse_translations where project_id=$1",[project.id]));throw error;}
    const persisted=()=>serial(()=>first("select is_edited from public.project_verse_translations t join public.verses v on v.id=t.verse_id where t.project_id=$1 and v.osis_id='Gen.1.3'",[project.id]));
    assert.equal((await persisted()).is_edited,false);
    await page.locator('[data-action-toast][role="status"]').getByText("Translation reset to base English.",{exact:true}).waitFor();
    await page.goto(source);
    await r.hover();await edit.click();
    await page.getByRole("textbox",{name:"English translation",exact:true}).fill("A new saved fixture translation.");
    assert.equal(await t3.count(),0,"the draft does not add coverage");
    await page.getByRole("button",{name:"Save translation",exact:true}).click();await t3.waitFor();
    assert.equal((await persisted()).is_edited,true);
    await page.locator('[data-action-toast][role="status"]').getByText("Translation saved.",{exact:true}).waitFor();
    const uncovered=row(page,5),newLine=line(page,5,"commentary");
    const panel=page.getByRole("complementary",{name:"Commentary panel"});
    await uncovered.getByRole("button",{name:/Open commentary for .*1:5/}).click();
    await panel.getByRole("button",{name:"Add commentary",exact:true}).click();
    await panel.locator('[contenteditable="true"]').fill("A new coverage fixture commentary.");
    assert.equal(await newLine.count(),0,"a draft note does not add coverage");
    await panel.getByRole("button",{name:"Save commentary",exact:true}).click();
    await newLine.waitFor();
    const saved=await serial(()=>first("select id from public.commentaries where project_id=$1 and body=$2",[project.id,"A new coverage fixture commentary."]));
    assert(saved,"commentary saved through SQL");
    await panel.getByText("A new coverage fixture commentary.",{exact:true}).first().hover();
    await panel.getByRole("button",{name:"Commentary options",exact:true}).click();
    await page.getByRole("button",{name:"Delete commentary",exact:true}).click();
    await page.getByRole("dialog",{name:"Delete commentary?"}).getByRole("button",{name:"Delete commentary",exact:true}).click();
    await newLine.waitFor({state:"hidden"});
    assert.equal(await serial(()=>first("select id from public.commentaries where id=$1",[saved.id])),undefined);
    await page.goto(base+"/projects/unshared-fixture/commentary/genesis/1");
    await line(page,1,"commentary").waitFor();
    assert.equal(await page.locator('[data-verse-coverage="translation"]').count(),0);
   }
   await context.close();console.log(width,"coverage geometry, full Hebrew, default theme, independent settings PASS");
  }
  const guest=await make(null,1280),p=await guest.newPage();await p.goto(base+"/read/genesis/1");
  await row(p,1).waitFor();assert.equal(await p.locator("[data-verse-coverage]").count(),0);
  const options=await openSettings(p,1280);assert.equal(await options.getByText("Project coverage",{exact:true}).count(),0);await guest.close();
  console.log("Public reader has no project coverage or controls PASS");
 }else{
 for(const width of process.env.DRASHX_REVIEW_WIDTH?[Number(process.env.DRASHX_REVIEW_WIDTH)]:[390,1280]){
  const author=await make(owner,width),collaborator=await make(recipient,width),tagged=await make(viewer,width);const ap=await author.newPage(),cp=await collaborator.newPage(),tp=await tagged.newPage();const errors=[];for(const p of [ap,cp,tp]){p.setDefaultTimeout(15000);p.on("pageerror",e=>{errors.push(e.message);console.error("Review browser page error",p.url(),e.message);});}
  const targetLabels=await serial(()=>actor(recipient,()=>rows("select * from public.review_mention_candidates($1)",[project.id])));const ownerLabel=targetLabels.find(x=>x.user_id===owner).label;const viewerLabel=targetLabels.find(x=>x.user_id===viewer).label;
  await cp.goto(base+"/projects/review-fixture/commentary/genesis/1?v=1");const verseButton=cp.getByRole("button",{name:/Open commentary for .*1:1/}).first();await verseButton.waitFor();await verseButton.click();
  const pane=width<768?cp.getByRole("dialog",{name:"Commentary"}):cp.getByRole("complementary",{name:"Commentary panel"});await pane.waitFor();
  await pane.getByRole("heading",{name:"Fixture commentary",exact:true}).waitFor();const thread=pane.locator("details[data-commentary-thread]").first();await thread.locator("summary").click();
  if(gateDisabledFixture)assert.equal(await thread.getByRole("button",{name:/^Reply to /}).count(),0);
  const reply=thread.getByRole("textbox",{name:"Write a reply"});await reply.fill("@");const picker=thread.getByRole("listbox",{name:"Mention project member"});await picker.waitFor();await picker.getByRole("option",{name:ownerLabel,exact:true}).click();await reply.press("End");await reply.press("@");await picker.getByRole("option",{name:viewerLabel,exact:true}).click();await reply.press("End");await reply.type("Please review fixture "+width);await thread.getByRole("button",{name:"Send reply",exact:true}).click();
  let saved;for(let attempt=0;attempt<30&&!saved;attempt++){saved=await serial(()=>first("select id,mention_targets,body from public.project_commentary_discussions where body like $1 order by id desc limit 1",["%Please review fixture "+width+"%"]));if(!saved)await sleep(300);}if(!saved){console.log("SAVE DIAGNOSTIC",await cp.locator("body").innerText(),await q("select id,body,mention_targets from public.project_commentary_discussions"));}assert(saved,"actual reply saved");assert.deepEqual(saved.mention_targets.map(x=>x.user_id).sort(),[owner,viewer].sort());await thread.locator(`[data-commentary-reply="${saved.id}"]`).waitFor();
  await ap.goto(base+"/review?project=review-fixture");await ap.getByRole("heading",{name:"Review",exact:true}).waitFor();await ap.getByRole("navigation",{name:"Footer",exact:true}).waitFor({state:"hidden"});const reviewNav=ap.getByRole("navigation",{name:"Workspace navigation"}).filter({visible:true});await reviewNav.getByRole("link",{name:/^Review/}).waitFor();assert(await ap.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if(width<1280){const names=await reviewNav.locator("a,button").evaluateAll(els=>els.map(e=>e.textContent.trim().replace(/^Review\d+$/,"Review")));assert.equal(names.length,4);assert(await reviewNav.locator("a,button").evaluateAll(els=>els.every(e=>e.getBoundingClientRect().width>=44&&e.getBoundingClientRect().height>=44)));}const row=ap.getByRole("button",{name:new RegExp("Please review fixture "+width)});await row.waitFor();if(process.env.DRASHX_REVIEW_SHOTS)await ap.screenshot({path:process.env.DRASHX_REVIEW_SHOTS+`/review-${width}.png`});
  assert.equal(await ap.getByRole("combobox",{name:"Review project"}).count(),0);
  if(gateDisabledFixture)assert.equal(await ap.getByRole("link",{name:/Mentions & replies/}).count(),0);
  const mainSelector=ap.locator("[data-project-context]:visible").getByRole("button",{name:/Project menu, current:/});
  const switchProject=async(title,slug)=>{await mainSelector.click();const dialog=ap.getByRole("dialog",{name:"Projects",exact:true});await dialog.waitFor();const link=dialog.getByRole("link").filter({hasText:title}).filter({hasNotText:"View details"});assert.equal(await link.count(),1);if(slug==="review-fixture"){const expected=await serial(()=>actor(owner,()=>first("select attention from public.personal_review_project_attention() where project_id=$1",[project.id])));const count=Number(expected?.attention??0);assert(count>0);assert.equal(await link.locator("[data-review-attention]").getAttribute("data-review-attention"),String(count));}await link.click();await ap.waitForURL(url=>url.pathname==="/review"&&url.searchParams.get("project")===slug);};
  await switchProject("Unshared fixture","unshared-fixture");await ap.getByText("All caught up.",{exact:true}).waitFor();assert.equal(await row.count(),0);await ap.reload();await ap.getByText("All caught up.",{exact:true}).waitFor();
  await switchProject("Review fixture","review-fixture");await row.waitFor();await ap.goto(base+"/review");await ap.waitForURL(url=>url.pathname==="/review"&&url.searchParams.get("project")==="review-fixture");await row.waitFor();await row.click();await ap.waitForURL(url=>url.searchParams.get("reply")===String(saved.id)&&url.pathname.endsWith("/genesis/1"));
  const authorPane=width<768?ap.getByRole("dialog",{name:"Commentary"}):ap.getByRole("complementary",{name:"Commentary panel"});const target=authorPane.locator(`[data-commentary-reply="${saved.id}"]`);await target.waitFor();assert(await target.isVisible());
  await ap.waitForFunction(id=>document.activeElement?.getAttribute("data-commentary-reply")===String(id),saved.id);
  if(width>=768)await target.hover();await target.getByRole("button",{name:"Resolve reply"}).click();await target.getByRole("button",{name:"Reopen reply"}).waitFor();await authorPane.getByRole("link",{name:"Return to review queue"}).click();await ap.waitForURL(url=>url.pathname==="/review");assert.equal(await ap.getByRole("button",{name:new RegExp("Please review fixture "+width)}).count(),0);await mainSelector.click();const afterResolve=ap.getByRole("dialog",{name:"Projects",exact:true});await afterResolve.waitFor();const expectedAfter=await serial(()=>actor(owner,()=>first("select attention from public.personal_review_project_attention() where project_id=$1",[project.id])));const countAfter=Number(expectedAfter?.attention??0);const badgeAfter=afterResolve.getByRole("link").filter({hasText:"Review fixture"}).locator("[data-review-attention]");assert.equal(await badgeAfter.count(),countAfter?1:0);if(countAfter)assert.equal(await badgeAfter.getAttribute("data-review-attention"),String(countAfter));await afterResolve.getByRole("button",{name:"Close projects"}).click();
  await ap.getByRole("link",{name:/Mentions/}).click();await ap.getByRole("button",{name:new RegExp("Please review fixture "+width)}).waitFor();
  await tp.goto(base+"/review?mode=mentions&project=review-fixture");await tp.getByRole("button",{name:new RegExp("Please review fixture "+width)}).click();await tp.waitForURL(url=>url.searchParams.get("reply")===String(saved.id));const taggedPane=width<768?tp.getByRole("dialog",{name:"Commentary"}):tp.getByRole("complementary",{name:"Commentary panel"});const taggedReply=taggedPane.locator(`[data-commentary-reply="${saved.id}"]`);await taggedReply.waitFor();assert.equal(await taggedReply.getByRole("button",{name:/Resolve reply|Reopen reply/}).count(),0);if(width<768){const identity=taggedPane.locator("[data-studio-project-context]");await identity.locator('button[aria-haspopup="dialog"] [data-project-badge][data-badge-fill="teal"][data-badge-ink="forest"]').waitFor();assert.equal(await identity.locator("span").filter({hasText:"Review fixture"}).count()>0,true);}else await tp.locator('[data-project-context]:visible button[aria-haspopup="dialog"] [data-badge-fill="teal"]').waitFor();
  const counts=await serial(()=>actor(viewer,()=>first("select * from public.personal_review_summary()")));assert.equal(Number(counts.unresolved),0);assert.equal(Number(counts.unread),0);
  const ownReply=thread.locator(`[data-commentary-reply="${saved.id}"]`);if(width>=768)await ownReply.hover();await ownReply.getByRole("button",{name:"Reply options",exact:true}).click();await cp.getByRole("button",{name:"Edit reply",exact:true}).click();const editor=ownReply.getByRole("textbox",{name:"Reply text"});await editor.fill(ownerLabel+" revised fixture "+width);await ownReply.getByRole("button",{name:"Save reply",exact:true}).click();await ownReply.getByText("revised fixture "+width,{exact:false}).first().waitFor();
  let updated;for(let attempt=0;attempt<30;attempt++){updated=await serial(()=>first("select body,mention_targets from public.project_commentary_discussions where id=$1",[saved.id]));if(updated.body.includes("revised fixture"))break;await sleep(300);}assert(updated.body.includes("revised fixture"));assert.deepEqual(updated.mention_targets.map(x=>x.user_id),[owner]);await tp.goto(base+"/review?mode=mentions&project=review-fixture");await tp.getByText("No replies have mentioned you yet.",{exact:true}).waitFor();
  assert.deepEqual(errors,[]);await author.close();await collaborator.close();await tagged.close();console.log(width,"selected account mentions, personal queue, exact reply focus/return, resolution and tagged viewer permission PASS");
 }
 await serial(()=>db.query("delete from public.project_members where project_id=$1 and user_id=$2",[project.id,viewer]));const removed=await make(viewer,390);const rp=await removed.newPage();await rp.goto(base+"/review?mode=mentions");await rp.getByText("Create or select a project to review its replies.",{exact:true}).waitFor();assert.equal(await rp.getByText("Unshared fixture",{exact:false}).count(),0);await removed.close();
 oldSchema=true;const legacyContext=await make(owner,320);const lp=await legacyContext.newPage();await lp.goto(base+"/review?project=review-fixture");await lp.getByText("Review is temporarily unavailable. Try again shortly.",{exact:true}).waitFor();assert.equal(await lp.getByRole("navigation",{name:"Workspace navigation"}).getByRole("link",{name:/^Review/}).count(),0);await lp.goto(base+"/projects/review-fixture/commentary/genesis/1?v=1");await lp.getByRole("button",{name:/Open commentary for .*1:1/}).first().click();await lp.getByRole("dialog",{name:"Commentary"}).getByRole("heading",{name:"Fixture commentary",exact:true}).waitFor();await legacyContext.close();oldSchema=false;console.log("Legacy schema: existing commentary remains accessible and Review absent PASS");
 const guest=await make(null,390);const gp=await guest.newPage();await gp.goto(base+"/review");await gp.waitForURL(/\/login\?next=/);await guest.close();console.log("Revoked member and signed-out queue access PASS");
 }
}finally{await browser?.close();app.kill();api.close();await db.close();}

import assert from "node:assert/strict";
import {readFile,readdir} from "node:fs/promises";
const modulePath=process.env.DRASHX_PGLITE_MODULE;
if(!modulePath)throw new Error("Set DRASHX_PGLITE_MODULE to local PGlite");
const {PGlite}=await import(modulePath);
const db=new PGlite();
const [owner,editor,consultant,outsider]=["10000000-0000-4000-8000-000000000001","10000000-0000-4000-8000-000000000002","10000000-0000-4000-8000-000000000003","10000000-0000-4000-8000-000000000004"];
const q=async(sql,args=[]) => (await db.query(sql,args)).rows;
const first=async(sql,args=[]) => (await q(sql,args))[0];
const actor=async(id,fn)=>{await db.exec("begin");try{await db.exec(id?"set local role authenticated":"set local role anon");await q("select set_config('request.jwt.claim.sub',$1,true)",[id??""]);const result=await fn();await db.exec("commit");return result;}catch(error){await db.exec("rollback");throw error;}};
const denied=(promise,codes)=>assert.rejects(promise,e=>codes.includes(e.code));
const comment=(id,note,body,parent=null,mentions=[])=>actor(id,()=>first("insert into public.project_commentary_discussions(commentary_id,author_id,body,reply_to_id,mention_targets) values($1,$2,$3,$4,$5::jsonb) returning id",[note,id,body,parent,JSON.stringify(mentions)]));
const note=(id,article,body,parent=null)=>actor(id,()=>first("insert into public.chapter_intro_notes(article_id,body,parent_id) values($1,$2,$3) returning id",[article,body,parent]));
try{
 await db.exec(await readFile("supabase/tests/auth_stub.sql","utf8"));
 for(const f of (await readdir("supabase/migrations")).filter(x=>x.endsWith(".sql")&&!x.endsWith("_nested_reply_activity.sql")&&!x.endsWith("_article_reply_mentions.sql")&&!x.endsWith("_private_user_blocks.sql")&&!x.endsWith("_private_follow_graph.sql")&&!x.endsWith("_review_notification_filters.sql")).sort())await db.exec(await readFile("supabase/migrations/"+f,"utf8"));
 for(const id of [owner,editor,consultant,outsider]){
  await q("insert into auth.users(id) values($1)",[id]);
  await q("insert into public.profiles(id,full_name,details_prompted_at) values($1,'Synthetic Member',now()) on conflict(id) do nothing",[id]);
 }
 const p=await first("insert into public.projects(slug,title,owner_id) values('review-activity-a','Activity A',$1) returning id",[owner]);
 const other=await first("insert into public.projects(slug,title,owner_id) values('review-activity-b','Activity B',$1) returning id",[outsider]);
 await q("insert into public.project_members(project_id,user_id,role,access_level) values($1,$2,'editor',null),($1,$3,'viewer','reply_only'),($4,$2,'viewer','read_only')",[p.id,editor,consultant,other.id]);
 const book=await first("select id from public.books where slug='genesis'");
 const chapter=await first("insert into public.chapters(book_id,number) values($1,1) returning id",[book.id]);
 const verse=await first("insert into public.verses(chapter_id,number,osis_id,original_text) values($1,1,'Gen.1.1','בראשית') returning id",[chapter.id]);
 const c=await first("insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,body) values($1,$2,$3,0,'note','Activity commentary') returning id",[p.id,verse.id,owner]);
 const a=await first("insert into public.chapter_intro_articles(project_id,scope,title,body) values($1,'project','Activity article','Article text') returning id",[p.id]);
 const packaged=process.env.DRASHX_VERIFY_PACKAGED_MIGRATION==="1";
 if(packaged){
  await db.exec(await readFile("supabase/migrations/20261222062501_nested_reply_activity.sql","utf8"));
  assert.equal((await actor(editor,()=>first("select public.reply_thread_capability() as enabled"))).enabled,false);
  await denied(actor(null,()=>q("select public.reply_thread_capability()")),["42501"]);
  assert.equal((await first("select has_table_privilege('authenticated','private.reply_thread_controls','UPDATE') allowed")).allowed,false);
  for(const fn of ["private.capture_commentary_direct_reply()","private.capture_article_direct_reply()"]){
   assert.equal((await first("select has_function_privilege('authenticated',$1,'EXECUTE') allowed",[fn])).allowed,false);
   const f=await first("select prosecdef,proconfig from pg_proc where oid=$1::regprocedure",[fn]);
   assert(f.prosecdef);assert(f.proconfig.some(x=>x.startsWith("search_path=")));
  }
  for(const table of ["private.reply_thread_controls","private.commentary_direct_reply_targets","private.article_direct_reply_targets","private.article_activity_receipts"])
   assert((await first("select relrowsecurity from pg_class where oid=$1::regclass",[table])).relrowsecurity);

  const legacyRoot=await comment(editor,c.id,"Old root still allowed");
  await denied(comment(consultant,c.id,"Disabled nested write",legacyRoot.id),["55000"]);
  const legacyArticleRoot=await note(editor,a.id,"Old article root still allowed");
  const legacyChild=await note(consultant,a.id,"Old article root reply still allowed",legacyArticleRoot.id);
  await denied(note(owner,a.id,"Disabled nested article reply",legacyChild.id),["55000"]);
  assert.equal((await actor(editor,()=>q("select * from public.review_activity_page('activity',$1)",[p.id]))).length,0);
  assert.equal((await q("select * from private.article_direct_reply_targets")).length,0);
  await denied(actor(editor,()=>q("update private.reply_thread_controls set enabled=true")),["42501"]);
  // Simulated operator enablement on the disposable database only.
  await q("update private.reply_thread_controls set enabled=true");
  assert.equal((await actor(editor,()=>first("select public.reply_thread_capability() as enabled"))).enabled,true);
  console.log("Exact migration defaults disabled and preserves legacy posting; only disposable owner can enable PASS");
 } else for(const sql of ["commentary-reply-thread-prototype.sql","article-reply-thread-prototype.sql","direct-reply-activity-prototype.sql"])await db.exec(await readFile("supabase/review/"+sql,"utf8"));

 if(packaged)await comment(editor,c.id,"Second legacy root for ID collision");
 const root=await comment(editor,c.id,"Commentary root");
 const articleRoot=await note(editor,a.id,"Article root");
 const direct=await comment(consultant,c.id,"Commentary direct only",root.id);
 const articleDirect=await note(consultant,a.id,"Article direct",articleRoot.id);
 assert.equal(direct.id,articleDirect.id,"fixtures intentionally collide across source IDs");
 const label=(await actor(consultant,()=>first("select label from public.review_mention_candidates($1) where user_id=$2",[p.id,editor]))).label;
 const overlap=await comment(consultant,c.id,label+" direct and mentioned",root.id,[{user_id:editor,label}]);
 const grandchild=await comment(owner,c.id,"Immediate child target",direct.id);
 const articleGrandchild=await note(owner,a.id,"Immediate article child target",articleDirect.id);
 const self=await comment(editor,c.id,"Self reply",root.id);
 const selfArticle=await note(editor,a.id,"Self article reply",articleRoot.id);
 // Force equal timestamps to exercise the typed keyset even when IDs overlap.
 const stamp="2026-12-21T00:00:00Z";
 await q("update public.project_commentary_discussions set created_at=$1",[stamp]);await q("update public.chapter_intro_notes set created_at=$1",[stamp]);
 const list=(id,project=p.id,mode="activity")=>actor(id,()=>q("select * from public.review_activity_page($1,$2)",[mode,project]));
 const summary=(id,project=p.id)=>actor(id,()=>first("select * from public.review_activity_summary($1)",[project]));
 const editorItems=await list(editor);
 assert.deepEqual(editorItems.map(r=>[r.source_kind,r.reply_id]).sort(),[["article",articleDirect.id],["commentary",direct.id],["commentary",overlap.id]].sort());
 assert(editorItems.find(r=>r.reply_id===overlap.id&&r.source_kind==="commentary").mentioned);
 assert(editorItems.every(r=>r.direct_reply&&!r.unresolved_on_mine));
 assert.deepEqual(await summary(editor),{unresolved:0,activity:3,unread:3,attention:3});
 assert.deepEqual((await list(consultant)).map(r=>[r.source_kind,r.reply_id]).sort(),[["article",articleGrandchild.id],["commentary",grandchild.id]].sort());
 assert.equal(editorItems.some(x=>x.reply_id===self.id&&x.source_kind==="commentary"),false);
 assert.equal(editorItems.some(x=>x.reply_id===selfArticle.id&&x.source_kind==="article"),false);
 assert.equal((await list(owner)).length,0);
 // The owner still sees unresolved replies on their own commentary.
 assert((await list(owner,p.id,"unresolved")).length>=3);
 // The same reply can be unresolved, mentioned, and a direct reply to the
 // commentary author; those flags still describe just one activity item.
 const ownerRoot=await comment(owner,c.id,"Owner root");
 const ownerLabel=(await actor(consultant,()=>first("select label from public.review_mention_candidates($1) where user_id=$2",[p.id,owner]))).label;
 const threeWay=await comment(consultant,c.id,ownerLabel+" three-way",ownerRoot.id,[{user_id:owner,label:ownerLabel}]);
 const ownerActivity=(await list(owner)).filter(r=>r.reply_id===threeWay.id&&r.source_kind==="commentary");
 assert.equal(ownerActivity.length,1);assert(ownerActivity[0].mentioned&&ownerActivity[0].direct_reply&&ownerActivity[0].unresolved_on_mine);
 const beforeOwnerRead=await summary(owner);
 await actor(owner,()=>q("select * from public.open_review_activity('commentary',$1,$2)",[threeWay.id,p.id]));
 assert.equal((await summary(owner)).attention,beforeOwnerRead.attention,"reading unresolved work is not resolving it");
 await actor(owner,()=>q("update public.project_commentary_discussions set resolved_at=now() where id=$1",[threeWay.id]));
 assert((await list(owner)).some(r=>r.reply_id===threeWay.id&&r.direct_reply),"resolved direct activity remains visible");
 // Privileged legacy import without a current author session is not a
 // notification event; the ordinary thread structure still validates.
 const imported=await first("insert into public.project_commentary_discussions(commentary_id,author_id,body,reply_to_id) values($1,$2,'Historical import',$3) returning id",[c.id,consultant,root.id]);
 assert.equal((await list(editor)).some(r=>r.reply_id===imported.id&&r.source_kind==="commentary"),false);
 const page1=await actor(editor,()=>first("select * from public.review_activity_page('activity',$1,null,null,null,1)",[p.id]));
 const page2=await actor(editor,()=>first("select * from public.review_activity_page('activity',$1,$2,$3,$4,1)",[p.id,page1.created_at,page1.source_kind,page1.reply_id]));
 const page3=await actor(editor,()=>first("select * from public.review_activity_page('activity',$1,$2,$3,$4,1)",[p.id,page2.created_at,page2.source_kind,page2.reply_id]));
 assert.equal(new Set([page1,page2,page3].map(r=>r.source_kind+":"+r.reply_id)).size,3);
 assert.equal((await actor(editor,()=>q("select * from public.review_activity_page('activity',$1,$2,null,$3,1)",[p.id,page1.created_at,page1.reply_id]))).length,0);
 assert.equal((await actor(editor,()=>q("select * from public.review_activity_page('activity',null)"))).length,0);
 assert.equal((await list(editor,other.id)).length,0);
 assert.equal((await list(outsider)).length,0);
 await denied(actor(null,()=>q("select * from public.review_activity_page('activity',$1)",[p.id])),["42501"]);
 assert.equal((await actor(outsider,()=>q("select * from private.commentary_direct_reply_targets"))).length,0);
 await denied(actor(editor,()=>q("insert into private.commentary_direct_reply_targets values($1,$2)",[self.id,editor])),["42501"]);
 // Scope before receipt; same numeric ID from another source is distinct.
 assert.equal((await actor(editor,()=>q("select * from public.open_review_activity('article',$1,$2)",[articleDirect.id,other.id]))).length,0);
 assert.equal((await summary(editor)).unread,3);
 const articleTarget=await actor(editor,()=>first("select * from public.open_review_activity('article',$1,$2)",[articleDirect.id,p.id]));
 assert.equal(articleTarget.article_id,a.id);assert.equal(articleTarget.project_slug,"review-activity-a");assert.equal(articleTarget.commentary_id,null);
 assert.equal((await summary(editor)).unread,2);
 const commentTarget=await actor(editor,()=>first("select * from public.open_review_activity('commentary',$1,$2)",[direct.id,p.id]));
 assert.equal(commentTarget.commentary_id,c.id);assert.equal(commentTarget.book_slug,"genesis");assert.equal(commentTarget.verse_number,1);
 assert.equal((await summary(editor)).unread,1);
 assert.equal((await first("select resolved_at from public.project_commentary_discussions where id=$1",[direct.id])).resolved_at,null);
 assert.equal((await actor(editor,()=>q("select * from public.review_activity_project_attention() where project_id=$1",[p.id])))[0].attention,1);
 assert.equal((await actor(consultant,()=>q("select * from private.article_activity_receipts"))).length,0);
 // A historical target being deleted does not erase the recipient's activity.
 await actor(editor,()=>q("delete from public.project_commentary_discussions where id=$1",[root.id]));
 await q("delete from public.chapter_intro_notes where id=$1",[articleRoot.id]);
 assert.equal((await list(editor)).length,3);
 // Revocation hides both source kinds and existing receipts.
 await q("delete from public.project_members where project_id=$1 and user_id=$2",[p.id,editor]);
 assert.equal((await list(editor)).length,0);
 assert.deepEqual(await summary(editor),{unresolved:0,activity:0,unread:0,attention:0});
 assert.equal((await actor(editor,()=>q("select * from private.article_activity_receipts"))).length,0);
 assert.equal((await actor(editor,()=>q("select * from public.open_review_activity('article',$1,$2)",[articleDirect.id,p.id]))).length,0);
 console.log("Unified activity SQL: direct parent not root, mention dedup, self suppression, typed cursor collision, scoped read receipts, deletion and revocation PASS");
}finally{await db.close();}

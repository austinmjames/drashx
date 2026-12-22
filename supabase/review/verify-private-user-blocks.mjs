import assert from "node:assert/strict";
import {readFile,readdir} from "node:fs/promises";
if(!process.env.DRASHX_PGLITE_MODULE)throw new Error("Set DRASHX_PGLITE_MODULE to isolated PGlite");
const {PGlite}=await import(process.env.DRASHX_PGLITE_MODULE);
const db=new PGlite();
const [owner,editor,consultant,viewer,outsider]=Array.from({length:5},(_,i)=>"10000000-0000-4000-8000-00000000000"+(i+1));
const names=new Map([[owner,"owner-fixture"],[editor,"editor-fixture"],[consultant,"consultant-fixture"],[viewer,"viewer-fixture"],[outsider,"outside-fixture"]]);
const email=id=>names.get(id)+"@example.test";
const q=async(sql,args=[]) => (await db.query(sql,args)).rows;
const first=async(sql,args=[]) => (await q(sql,args))[0];
const actor=async(id,fn)=>{await db.exec("begin");try{await db.exec(id?"set local role authenticated":"set local role anon");await q("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)",[id??"",JSON.stringify(id?{email:email(id)}:{})]);const result=await fn();await db.exec("commit");return result;}catch(error){await db.exec("rollback");throw error;}};
const denied=(promise,codes)=>assert.rejects(promise,e=>codes.includes(e.code));
const comment=(id,note,body,parent=null,mentions=[])=>actor(id,()=>first("insert into public.project_commentary_discussions(commentary_id,author_id,body,reply_to_id,mention_targets) values($1,$2,$3,$4,$5::jsonb) returning id",[note,id,body,parent,JSON.stringify(mentions)]));
const note=(id,article,body,parent=null,targets=[])=>actor(id,()=>first("insert into public.chapter_intro_notes(article_id,body,parent_id,mention_targets) values($1,$2,$3,$4::jsonb) returning id",[article,body,parent,JSON.stringify(targets)]));
const block=(id,target,on=true)=>actor(id,()=>first("select public.set_profile_block($1,$2) blocked",[names.get(target),on]));
const state=(id,target)=>actor(id,()=>first("select public.profile_block_state($1) blocked",[names.get(target)]));
const activity=(id,p)=>actor(id,()=>q("select * from public.review_activity_page('activity',$1)",[p]));
try{
 await db.exec(await readFile("supabase/tests/auth_stub.sql","utf8"));
 for(const f of (await readdir("supabase/migrations")).filter(x=>x.endsWith(".sql")).sort())await db.exec(await readFile("supabase/migrations/"+f,"utf8"));
 for(const id of names.keys()){
  await q("insert into auth.users(id) values($1)",[id]);
  await q("insert into public.profiles(id,full_name,details_prompted_at) values($1,'Synthetic private account',now()) on conflict(id) do nothing",[id]);
  await q("insert into public.legal_acceptances(user_id,slug,version) select $1,slug,version from public.legal_documents where requires_acceptance",[id]);
  const consent=await first("select version from public.legal_acceptances where user_id=$1 and slug='privacy' order by version desc limit 1",[id]);
  await actor(id,()=>q("insert into public.public_profile_drafts(user_id,public_name,handle,published,publication_consent_at,publication_privacy_version,search_discoverable) values($1,$2,$2,true,now(),$3,true)",[id,names.get(id),consent.version]));
 }
 const p=await first("insert into public.projects(slug,title,owner_id) values('blocked-shared','Shared project',$1) returning id",[owner]);
 const other=await first("insert into public.projects(slug,title,owner_id) values('block-invite','Other project',$1) returning id",[owner]);
 const unrelated=await first("insert into public.projects(slug,title,owner_id) values('unrelated-project','Unrelated project',$1) returning id",[outsider]);
 await q("insert into public.project_members(project_id,user_id,role,access_level) values($1,$2,'editor',null),($1,$3,'viewer','reply_only'),($1,$4,'viewer','read_only')",[p.id,editor,consultant,viewer]);
 const book=await first("select id from public.books where slug='genesis'");
 const chapter=await first("insert into public.chapters(book_id,number) values($1,1) returning id",[book.id]);
 const verse=await first("insert into public.verses(chapter_id,number,osis_id,original_text) values($1,1,'Gen.1.1','בראשית') returning id",[chapter.id]);
 const cOwner=await first("insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,body) values($1,$2,$3,0,'note','Owner commentary') returning id",[p.id,verse.id,owner]);
 const cEditor=await first("insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,body) values($1,$2,$3,1,'note','Editor commentary') returning id",[p.id,verse.id,editor]);
 const a=await first("insert into public.chapter_intro_articles(project_id,scope,title,body) values($1,'project','Shared article','Article text') returning id",[p.id]);
 await q("update private.reply_thread_controls set enabled=true,article_mentions_enabled=true");
 assert.equal((await state(owner,editor)).blocked,null);
 assert.equal((await actor(owner,()=>first("select public.block_management_available() available"))).available,false);
 assert.equal((await block(owner,editor)).blocked,null);
 await denied(actor(null,()=>q("select public.profile_block_state('editor-fixture')")),["42501"]);
 assert.equal((await first("select has_table_privilege('authenticated','private.user_blocks','INSERT,DELETE') ok")).ok,false);
 assert.equal((await first("select relrowsecurity from pg_class where oid='private.user_blocks'::regclass")).relrowsecurity,true);
 await denied(actor(owner,()=>q("update private.user_block_controls set enabled=true")),["42501"]);
 const labels=await actor(editor,()=>q("select * from public.review_mention_candidates($1)",[p.id]));
 const target=id=>labels.find(t=>t.user_id===id);
 const root=await comment(owner,cOwner.id,"Owner root");
 const oldReply=await comment(editor,cOwner.id,target(owner).label+" old reply",root.id,[target(owner)]);
 const editorRoot=await comment(editor,cEditor.id,"Editor root");
 const ownerArticleRoot=await note(owner,a.id,"Owner note");
 const editorArticleRoot=await note(editor,a.id,"Editor note");
 const oldArticle=await note(editor,a.id,target(owner).label+" old article reply",ownerArticleRoot.id,[target(owner)]);
 const invite=await actor(owner,()=>first("insert into public.project_invites(project_id,email,invited_by,role) values($1,$2,$3,'editor') returning token",[other.id,email(editor),owner]));
 assert((await activity(owner,p.id)).some(r=>r.reply_id===oldArticle.id&&r.source_kind==="article"));
 assert((await activity(owner,p.id)).some(r=>r.reply_id===oldReply.id&&r.source_kind==="commentary"));

 await q("update private.user_block_controls set enabled=true");
 assert.equal((await block(owner,owner)).blocked,null);
 assert.equal((await block(owner,editor)).blocked,true);
 assert.equal((await block(owner,editor)).blocked,true);
 assert.equal((await state(owner,editor)).blocked,true);
 assert.equal((await state(editor,owner)).blocked,false,"incoming block direction not exposed");
 assert.equal((await actor(owner,()=>q("select * from private.user_blocks"))).length,1);
 assert.equal((await actor(editor,()=>q("select * from private.user_blocks"))).length,0);
 assert.equal((await actor(consultant,()=>q("select * from public.my_blocked_profiles()"))).length,0);
 assert.equal((await actor(outsider,()=>q("select * from private.user_blocks"))).length,0);
 const ownList=await actor(owner,()=>q("select * from public.my_blocked_profiles()"));
 assert.equal(ownList.length,1);assert.equal(ownList[0].handle,names.get(editor));assert(!Object.hasOwn(ownList[0],"email"));
 assert.equal((await actor(editor,()=>first("select public.unblock_my_profile_user($1) removed",[owner]))).removed,false);
 assert.equal((await state(owner,editor)).blocked,true);

 // Actual block filters directed interactions but not shared writing reads.
 for(const [who,otherId] of [[owner,editor],[editor,owner]]){
  const list=await actor(who,()=>q("select * from public.review_mention_candidates($1)",[p.id]));assert(!list.some(r=>r.user_id===otherId));
  const replyMembers=await actor(who,()=>q("select * from public.project_reply_members($1)",[p.id]));assert(!replyMembers.some(r=>r.user_id===otherId));
  assert.equal((await actor(who,()=>q("select id from public.commentaries where project_id=$1",[p.id]))).length,2);
  assert.equal((await actor(who,()=>q("select id from public.chapter_intro_notes where article_id=$1",[a.id]))).length,3);
 }
 assert.equal((await actor(outsider,()=>q("select * from public.project_reply_members($1)",[p.id]))).length,0);
 assert.equal((await actor(owner,()=>q("select * from public.project_reply_members($1)",[unrelated.id]))).length,0);
 assert.equal((await actor(owner,()=>q("select * from public.project_reply_members($1,$2::uuid[])",[p.id,[outsider]]))).length,0);
 await denied(comment(editor,cOwner.id,"Blocked top reply"),["42501"]);
 await denied(comment(editor,cOwner.id,"Blocked nested reply",root.id),["42501"]);
 await denied(comment(owner,cEditor.id,"Blocked reverse",editorRoot.id),["42501"]);
 await denied(note(editor,a.id,"Blocked article reply",ownerArticleRoot.id),["42501"]);
 await denied(note(owner,a.id,"Blocked reverse article reply",editorArticleRoot.id),["42501"]);
 await denied(comment(editor,cEditor.id,target(owner).label,editorRoot.id,[target(owner)]),["22023"]);
 await denied(note(editor,a.id,target(owner).label,editorArticleRoot.id,[target(owner)]),["22023"]);
 const allowed=await comment(consultant,cOwner.id,"Unaffected third party");
 assert(allowed.id);
 const third=await note(consultant,a.id,"Third party reply",ownerArticleRoot.id);
 assert(third.id);
 const nestedThird=await comment(editor,cOwner.id,"Allowed reply to other member",allowed.id);assert(nestedThird.id);
 assert(!(await activity(owner,p.id)).some(r=>r.reply_author_id===editor),"blocked historical and indirect activity hidden");
 assert(!(await actor(owner,()=>q("select * from public.personal_review_page('all',$1)",[p.id]))).some(r=>r.reply_author_id===editor),"legacy queue also blocked");
 assert.equal((await actor(owner,()=>first("select public.mark_review_reply_read($1) marked",[oldReply.id]))).marked,false);
 assert.equal((await actor(owner,()=>q("select * from public.open_review_activity('article',$1,$2)",[oldArticle.id,p.id]))).length,0);
 assert.equal((await actor(editor,()=>q("select * from public.project_invites where token=$1",[invite.token]))).length,0);
 await assert.rejects(actor(editor,()=>q("select public.accept_project_invite($1)",[invite.token])),/invite not found/);
 assert.equal((await actor(editor,()=>first("select public.accept_my_invites() accepted"))).accepted,0);
 assert.equal((await q("select * from public.project_members where project_id=$1 and user_id=$2",[other.id,editor])).length,0);
 // The owner still sees/revokes manually created links; no email account
 // existence or block-direction error is returned during creation.
 assert.equal((await actor(owner,()=>q("select * from public.project_invites where token=$1",[invite.token]))).length,1);

 // A second directional block is independent. Unblocking one side never
 // removes the other's relationship. Owner-only creation disable preserves
 // existing restrictions and the ability to unblock a hidden profile.
 await block(editor,owner);
 await q("update private.user_block_controls set enabled=false");
 assert.equal((await actor(owner,()=>first("select public.block_management_available() available"))).available,true);
 assert.equal((await state(owner,editor)).blocked,true);
 assert.equal((await block(owner,consultant)).blocked,null);
 await denied(comment(editor,cOwner.id,"Rollback still blocks"),["42501"]);
 await q("update public.public_profile_drafts set published=false,publication_consent_at=null where user_id=$1",[editor]);
 const hidden=await actor(owner,()=>q("select * from public.my_blocked_profiles()"));
 assert.equal(hidden[0].handle,null);assert.equal(hidden[0].public_name,null);
 assert.equal((await actor(owner,()=>first("select public.unblock_my_profile_user($1) removed",[editor]))).removed,true);
 await denied(comment(editor,cOwner.id,"Reverse still blocks"),["42501"]);
 assert.equal((await actor(editor,()=>first("select public.unblock_my_profile_user($1) removed",[owner]))).removed,true);
 assert((await comment(editor,cOwner.id,"Unblocked reply")).id);
 assert.equal((await actor(editor,()=>first("select public.accept_project_invite($1) project",[invite.token]))).project,other.id);
 assert.equal((await q("select * from public.project_members where project_id=$1 and user_id=$2",[other.id,editor])).length,1);
 assert.equal((await q("select * from private.user_blocks")).length,0);
 assert.equal((await actor(owner,()=>first("select public.block_management_available() available"))).available,false);
 await q("delete from public.project_members where project_id=$1 and user_id=$2",[p.id,consultant]);
 assert((await actor(owner,()=>q("select * from public.project_reply_members($1,$2::uuid[])",[p.id,[consultant]]))).some(r=>r.user_id===consultant),"visible former author remains eligible when not blocked");
 console.log("Private blocks: default-off, own-only and duplicate, bidirectional reply/mention/review controls, shared reads, blocked invite acceptance, hidden profile unblock, rollback persistence PASS");
}finally{await db.close();}

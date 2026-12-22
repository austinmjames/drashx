import assert from "node:assert/strict";
import {readFile,readdir} from "node:fs/promises";
if(!process.env.DRASHX_PGLITE_MODULE)throw new Error("Set DRASHX_PGLITE_MODULE to isolated PGlite");
const {PGlite}=await import(process.env.DRASHX_PGLITE_MODULE);
const db=new PGlite();
const [owner,editor,consultant,viewer,outsider]=Array.from({length:5},(_,i)=>"10000000-0000-4000-8000-00000000000"+(i+1));
const q=async(sql,args=[]) => (await db.query(sql,args)).rows;
const first=async(sql,args=[]) => (await q(sql,args))[0];
const actor=async(id,fn)=>{await db.exec("begin");try{await db.exec(id?"set local role authenticated":"set local role anon");await q("select set_config('request.jwt.claim.sub',$1,true)",[id??""]);const result=await fn();await db.exec("commit");return result;}catch(error){await db.exec("rollback");throw error;}};
const page=(id,mode,status,project,author=null,cursor=null,limit=10)=>actor(id,()=>q("select * from public.review_filtered_page($1,$2,$3,$4,$5,$6,$7,$8)",[mode,status,project,author,cursor?.created_at??null,cursor?.source_kind??null,cursor?.reply_id??null,limit]));
const open=(id,mode,status,project,author,kind,reply)=>actor(id,()=>q("select * from public.open_review_filtered_reply($1,$2,$3,$4,$5,$6)",[mode,status,project,author,kind,reply]));
try{
 await db.exec(await readFile("supabase/tests/auth_stub.sql","utf8"));
 for(const f of (await readdir("supabase/migrations")).filter(x=>x.endsWith(".sql")).sort())await db.exec(await readFile("supabase/migrations/"+f,"utf8"));
 for(const id of [owner,editor,consultant,viewer,outsider]){
  await q("insert into auth.users(id) values($1)",[id]);await q("insert into public.profiles(id,full_name,details_prompted_at) values($1,'Synthetic private account',now()) on conflict(id) do nothing",[id]);
 }
 const p=await first("insert into public.projects(slug,title,owner_id) values('filter-project','Filter project',$1) returning id",[owner]);
 const other=await first("insert into public.projects(slug,title,owner_id) values('other-project','Other project',$1) returning id",[outsider]);
 await q("insert into public.project_members(project_id,user_id,role,access_level) values($1,$2,'editor',null),($1,$3,'viewer','reply_only'),($1,$4,'viewer','read_only')",[p.id,editor,consultant,viewer]);
 const b=await first("select id from public.books where slug='genesis'");
 const ch=await first("insert into public.chapters(book_id,number) values($1,1) returning id",[b.id]);
 const v=await first("insert into public.verses(chapter_id,number,osis_id,original_text) values($1,1,'Gen.1.1','בראשית') returning id",[ch.id]);
 const c=await first("insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,body) values($1,$2,$3,0,'note','Own commentary') returning id",[p.id,v.id,owner]);
 const a=await first("insert into public.chapter_intro_articles(project_id,scope,title,body) values($1,'project','Article','Article text') returning id",[p.id]);
 await q("update private.reply_thread_controls set enabled=true,article_mentions_enabled=true");
 const root=await actor(owner,()=>first("insert into public.project_commentary_discussions(commentary_id,author_id,body) values($1,$2,'Owner root') returning id",[c.id,owner]));
 const articleRoot=await actor(owner,()=>first("insert into public.chapter_intro_notes(article_id,body) values($1,'Owner note') returning id",[a.id]));
 // Twelve older consultant rows, twelve newer editor rows. A client-side
 // filter on the first page would incorrectly report zero consultant rows.
 const ids=[];
 for(let i=0;i<24;i++){
  const who=i<12?consultant:editor;
  const r=await actor(who,()=>first("insert into public.project_commentary_discussions(commentary_id,author_id,body) values($1,$2,$3) returning id",[c.id,who,"Reply "+i]));
  ids.push(r.id);await q("update public.project_commentary_discussions set created_at=$1 where id=$2",[i<12?"2026-12-20T10:00:00Z":"2026-12-20T11:00:00Z",r.id]);
 }
 await actor(owner,()=>q("update public.project_commentary_discussions set resolved_at=now() where id=any($1::bigint[])",[[ids[0],ids[1],ids[12]]]));
 const direct=await actor(editor,()=>first("insert into public.project_commentary_discussions(commentary_id,author_id,body,reply_to_id) values($1,$2,'Direct reply',$3) returning id",[c.id,editor,root.id]));
 const article=await actor(consultant,()=>first("insert into public.chapter_intro_notes(article_id,parent_id,body) values($1,$2,'Direct article') returning id",[a.id,articleRoot.id]));
 await q("update public.project_commentary_discussions set created_at='2026-12-20T12:00:00Z' where id=$1",[direct.id]);
 await q("update public.chapter_intro_notes set created_at='2026-12-20T12:00:00Z' where id=$1",[article.id]);
 assert.equal((await actor(owner,()=>first("select public.review_filter_capability() enabled"))).enabled,false);
 assert.equal((await page(owner,"unresolved","all",p.id)).length,0);
 await assert.rejects(actor(null,()=>q("select public.review_filter_capability()")),e=>e.code==="42501");
 await assert.rejects(actor(owner,()=>q("update private.review_filter_controls set enabled=true")),e=>e.code==="42501");
 await q("update private.review_filter_controls set enabled=true");
 assert.equal((await actor(owner,()=>first("select public.review_filter_capability() enabled"))).enabled,true);
 let rows=await page(owner,"unresolved","all",p.id);
 assert.equal(rows.length,10);assert(rows.every(r=>r.reply_author_id===editor));
 const authors=await actor(owner,()=>q("select * from public.review_filtered_authors('unresolved',$1)",[p.id]));
 assert.deepEqual(authors.map(r=>r.user_id).sort(),[editor,consultant].sort());
 rows=await page(owner,"unresolved","all",p.id,consultant);
 assert.equal(rows.length,10);assert(rows.every(r=>r.reply_author_id===consultant));
 const more=await page(owner,"unresolved","all",p.id,consultant,rows.at(-1));
 assert.equal(more.length,2);assert.equal(new Set([...rows,...more].map(r=>r.reply_id)).size,12);
 assert(more.every(r=>r.resolved_at),"All includes resolved own replies not previously on queue");
 assert.equal((await page(owner,"unresolved","unresolved",p.id,consultant)).length,10);
 assert.equal((await page(owner,"activity","all",p.id)).length,2);
 assert.deepEqual((await page(owner,"activity","unresolved",p.id)).map(r=>r.reply_id),[direct.id]);
 rows=await page(owner,"activity","all",p.id,null,null,1);
 const second=await page(owner,"activity","all",p.id,null,rows[0],1);
 assert.notEqual(rows[0].source_kind,second[0].source_kind);
 const resolved=more[0];
 assert.equal((await open(owner,"unresolved","unresolved",p.id,consultant,"commentary",resolved.reply_id)).length,0);
 assert.equal((await open(owner,"unresolved","all",p.id,editor,"commentary",resolved.reply_id)).length,0);
 const opened=await open(owner,"unresolved","all",p.id,consultant,"commentary",resolved.reply_id);
 assert.equal(opened[0].reply_id,resolved.reply_id);
 assert((await first("select read_at from public.review_reply_receipts where user_id=$1 and reply_id=$2",[owner,resolved.reply_id])).read_at);
 assert.equal((await open(owner,"activity","all",p.id,consultant,"article",article.id))[0].article_id,a.id);
 assert((await first("select read_at from private.article_activity_receipts where user_id=$1 and reply_id=$2",[owner,article.id])).read_at);
 assert.equal((await page(outsider,"unresolved","all",p.id)).length,0);
 assert.equal((await page(owner,"unresolved","all",other.id)).length,0);
 assert.equal((await page(owner,"unresolved","all",p.id,outsider)).length,0);
 assert.equal((await page(owner,"unresolved","garbage",p.id)).length,0);
 assert.equal((await open(outsider,"unresolved","all",p.id,consultant,"commentary",resolved.reply_id)).length,0);
 await q("insert into private.user_blocks(blocker_id,blocked_id) values($1,$2)",[owner,consultant]);
 assert.equal((await page(owner,"unresolved","all",p.id,consultant)).length,0);
 assert(!(await actor(owner,()=>q("select * from public.review_filtered_authors('unresolved',$1)",[p.id]))).some(r=>r.user_id===consultant));
 assert.equal((await open(owner,"activity","all",p.id,consultant,"article",article.id)).length,0);
 await q("delete from public.project_members where project_id=$1 and user_id=$2",[p.id,editor]);
 assert.equal((await page(editor,"activity","all",p.id)).length,0);
 await q("update private.review_filter_controls set enabled=false");
 assert.equal((await page(owner,"unresolved","all",p.id)).length,0);
 console.log("Review filters exact migration: default-off, before-limit author filter, all resolved history, typed cursor, exact receipt/open, active-project isolation, block/revoke PASS");
}finally{await db.close();}

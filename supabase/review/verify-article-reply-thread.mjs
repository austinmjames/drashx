import assert from "node:assert/strict";
import {readFile,readdir} from "node:fs/promises";
const modulePath=process.env.DRASHX_PGLITE_MODULE;
if(!modulePath)throw new Error("Set DRASHX_PGLITE_MODULE to a development-only PGlite module");
const {PGlite}=await import(modulePath);
const db=new PGlite();
const [owner,editor,viewer,outsider]=["10000000-0000-4000-8000-000000000001","10000000-0000-4000-8000-000000000002","10000000-0000-4000-8000-000000000003","10000000-0000-4000-8000-000000000004"];
const q=async(sql,args=[]) => (await db.query(sql,args)).rows;
const first=async(sql,args=[]) => (await q(sql,args))[0];
const actor=async(id,fn)=>{
  await db.exec("begin");
  try{
    await db.exec(id?"set local role authenticated":"set local role anon");
    await db.query("select set_config('request.jwt.claim.sub',$1,true)",[id??""]);
    const res=await fn();await db.exec("commit");return res;
  }catch(error){await db.exec("rollback");throw error;}
};
const add=(article,body,parent=null,quote=null)=>first("insert into public.chapter_intro_notes(article_id,body,parent_id,quote) values($1,$2,$3,$4) returning id,parent_id,thread_root_id,quote,author_id",[article,body,parent,quote]);
const denied=(promise,codes)=>assert.rejects(promise,e=>codes.includes(e.code));
try{
  await db.exec(await readFile("supabase/tests/auth_stub.sql","utf8"));
  for(const file of (await readdir("supabase/migrations")).filter(x=>x.endsWith(".sql")&&!x.endsWith("_nested_reply_activity.sql")&&!x.endsWith("_article_reply_mentions.sql")&&!x.endsWith("_private_user_blocks.sql")&&!x.endsWith("_private_follow_graph.sql")&&!x.endsWith("_review_notification_filters.sql")).sort())await db.exec(await readFile("supabase/migrations/"+file,"utf8"));
  for(const id of [owner,editor,viewer,outsider])await q("insert into auth.users(id) values($1)",[id]);
  const a=await first("insert into public.projects(slug,title,owner_id) values('article-thread-a','Article A',$1) returning id",[owner]);
  const b=await first("insert into public.projects(slug,title,owner_id) values('article-thread-b','Article B',$1) returning id",[outsider]);
  await q("insert into public.project_members(project_id,user_id,role,access_level) values($1,$2,'editor',null),($1,$3,'viewer','read_only')",[a.id,editor,viewer]);
  const make=project=>first("insert into public.chapter_intro_articles(project_id,scope,title,body) values($1,'project','Article fixture','Quoted passage.') returning id",[project]);
  const article=await make(a.id),otherArticle=await make(a.id),foreignArticle=await make(b.id);
  const legacyRoot=await first("insert into public.chapter_intro_notes(article_id,author_id,body,quote) values($1,$2,'Legacy root','Quoted passage.') returning id",[article.id,owner]);
  const legacyChild=await first("insert into public.chapter_intro_notes(article_id,author_id,body,parent_id) values($1,$2,'Legacy child',$3) returning id",[article.id,editor,legacyRoot.id]);
  const legacyGrandchild=await first("insert into public.chapter_intro_notes(article_id,author_id,body,parent_id) values($1,$2,'Legacy grandchild',$3) returning id",[article.id,owner,legacyChild.id]);
  const prototype=await readFile("supabase/review/article-reply-thread-prototype.sql","utf8");
  // Historical privileged writes could have produced a cycle. Prove the
  // prototype aborts rather than dropping/reparenting those records.
  await q("update public.chapter_intro_notes set parent_id=$1,quote=null where id=$2",[legacyGrandchild.id,legacyRoot.id]);
  await denied(db.exec(prototype),["22023"]);
  await db.exec("rollback");
  await q("update public.chapter_intro_notes set parent_id=null,quote='Quoted passage.' where id=$1",[legacyRoot.id]);
  await db.exec(prototype);
  assert.deepEqual(await first("select parent_id,thread_root_id,quote from public.chapter_intro_notes where id=$1",[legacyRoot.id]),{parent_id:null,thread_root_id:null,quote:"Quoted passage."});
  for(const id of [legacyChild.id,legacyGrandchild.id])assert.equal((await first("select thread_root_id from public.chapter_intro_notes where id=$1",[id])).thread_root_id,legacyRoot.id);
  const nested=await actor(editor,()=>add(article.id,"Nested note",legacyGrandchild.id));
  assert.equal(nested.parent_id,legacyGrandchild.id);assert.equal(nested.thread_root_id,legacyRoot.id);assert.equal(nested.author_id,editor);
  const separate=await actor(owner,()=>add(article.id,"New quoted root",null,"Another quote"));
  assert.equal(separate.thread_root_id,null);assert.equal(separate.quote,"Another quote");
  const sameProject=await actor(owner,()=>add(otherArticle.id,"Other article root"));
  const privateRoot=await actor(outsider,()=>add(foreignArticle.id,"Other project root"));
  await denied(actor(editor,()=>add(article.id,"Wrong article",sameProject.id)),["22023"]);
  await denied(actor(editor,()=>add(article.id,"Wrong project",privateRoot.id)),["22023"]);
  await denied(actor(editor,()=>add(article.id,"Invalid quoted reply",separate.id,"Quote")),["23514"]);
  await denied(actor(viewer,()=>add(article.id,"Read-only user",separate.id)),["42501"]);
  await denied(actor(outsider,()=>add(article.id,"Outside project",separate.id)),["22023","42501"]);
  await denied(actor(null,()=>add(article.id,"Anonymous user",separate.id)),["42501"]);
  await denied(actor(editor,()=>q("insert into public.chapter_intro_notes(article_id,body,parent_id,thread_root_id) values($1,'Forged root',$2,$3)",[article.id,separate.id,legacyRoot.id])),["42501"]);
  await denied(q("update public.chapter_intro_notes set parent_id=$1 where id=$2",[nested.id,legacyChild.id]),["42501"]);
  await denied(q("update public.chapter_intro_notes set article_id=$1 where id=$2",[otherArticle.id,nested.id]),["42501"]);
  // Existing client has no edit or delete privilege; do not silently grant it.
  await denied(actor(editor,()=>q("delete from public.chapter_intro_notes where id=$1",[nested.id])),["42501"]);
  await denied(actor(editor,()=>q("update public.chapter_intro_notes set body='Denied' where id=$1",[nested.id])),["42501"]);
  // Privileged deletion/maintenance of a single root retains other notes.
  await q("delete from public.chapter_intro_notes where id=$1",[legacyRoot.id]);
  assert.equal((await first("select thread_root_id from public.chapter_intro_notes where id=$1",[nested.id])).thread_root_id,legacyRoot.id);
  await denied(actor(editor,()=>add(article.id,"Deleted target",legacyRoot.id)),["22023"]);
  await q("delete from public.chapter_intro_notes where id=$1",[legacyGrandchild.id]);
  assert.equal((await first("select parent_id from public.chapter_intro_notes where id=$1",[nested.id])).parent_id,legacyGrandchild.id);
  const surviving=await actor(editor,()=>add(article.id,"Continue thread",nested.id));assert.equal(surviving.thread_root_id,legacyRoot.id);
  assert.equal((await actor(outsider,()=>q("select id from public.chapter_intro_notes where article_id=$1",[article.id]))).length,0);
  await q("delete from public.project_members where project_id=$1 and user_id=$2",[a.id,editor]);
  await denied(actor(editor,()=>add(article.id,"Revoked target",separate.id)),["22023","42501"]);
  await q("delete from auth.users where id=$1",[editor]);
  assert.equal((await first("select author_id from public.chapter_intro_notes where id=$1",[nested.id])).author_id,null);
  await q("delete from public.chapter_intro_articles where id=$1",[article.id]);
  assert.equal((await q("select id from public.chapter_intro_notes where article_id=$1",[article.id])).length,0);
  console.log("Full article schema prototype: legacy chain backfill, quotes, permissions, immutable nesting, preserved descendants and author anonymity PASS");
}finally{await db.close();}

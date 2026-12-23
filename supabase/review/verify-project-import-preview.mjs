import assert from "node:assert/strict";
import {readFile,readdir} from "node:fs/promises";
const {PGlite}=await import(process.env.DRASHX_PGLITE_MODULE),db=new PGlite();
const [owner,editor,viewer,outsider]=Array.from({length:4},(_,i)=>"44400000-0000-4000-8000-"+String(i+1).padStart(12,"0"));
const q=async(sql,args=[]) => (await db.query(sql,args)).rows;
const first=async(sql,args=[]) => (await q(sql,args))[0];
const actor=async(id,fn)=>{await db.exec("begin");try{await db.exec(id?"set local role authenticated":"set local role anon");await q("select set_config('request.jwt.claim.sub',$1,true)",[id??""]);const result=await fn();await db.exec("commit");return result;}catch(error){await db.exec("rollback");throw error;}};
try{
 await db.exec(await readFile("supabase/tests/auth_stub.sql","utf8"));
 await db.exec("alter table auth.users add column if not exists email text unique, add column if not exists email_confirmed_at timestamptz");
 for(const f of (await readdir("supabase/migrations")).filter(x=>x.endsWith(".sql")).sort())await db.exec(await readFile("supabase/migrations/"+f,"utf8"));
 for(const id of [owner,editor,viewer,outsider]){
  await q("insert into auth.users(id,email) values($1,$2)",[id,id+"@example.invalid"]);
  await q("insert into public.legal_acceptances(user_id,slug,version) select $1,slug,version from public.legal_documents where requires_acceptance",[id]);
 }
 const project=(await first("insert into public.projects(slug,title,owner_id) values('import-fixture','Import fixture',$1) returning id",[owner])).id;
 const other=(await first("insert into public.projects(slug,title,owner_id) values('import-other','Other import',$1) returning id",[outsider])).id;
 await q("insert into public.project_members(project_id,user_id,role) values($1,$2,'editor'),($1,$3,'viewer')",[project,editor,viewer]);
 const book=await first("select id from public.books where slug='genesis'"),excluded=await first("select id from public.books where slug='matthew'");
 const testWork=await first("insert into public.works(slug,title,language_code,direction,license,source_url,attribution,sort_order) values('import-unsupported','Unsupported test work','en','ltr','public-domain','https://example.invalid','Fixture',20401) returning id");
 const unsupported=await first("insert into public.books(work_id,slug,osis_code,title,abbreviation,sort_order) values($1,'unsupported','Unsupported','Unsupported','Uns',1) returning id",[testWork.id]);
 const chapter=await first("insert into public.chapters(book_id,number) values($1,1) returning id",[book.id]),otherChapter=await first("insert into public.chapters(book_id,number) values($1,1) returning id",[excluded.id]);
 const verse=await first("insert into public.verses(chapter_id,number,osis_id,original_text) values($1,1,'Gen.1.1','בראשית') returning id",[chapter.id]);
 const split=await first("insert into public.verses(chapter_id,number,suffix,osis_id,original_text) values($1,1,'a','Gen.1.1a','בראשית') returning id",[chapter.id]);
 const matt=await first("insert into public.verses(chapter_id,number,osis_id,original_text) values($1,1,'Matt.1.1','βίβλος') returning id",[otherChapter.id]);
 const uc=await first("insert into public.chapters(book_id,number) values($1,1) returning id",[unsupported.id]);const outside=await first("insert into public.verses(chapter_id,number,osis_id,original_text) values($1,1,'Unsupported.1.1','Synthetic') returning id",[uc.id]);
 await q("delete from public.project_books where project_id=$1 and book_id=$2",[project,excluded.id]);
 await q("insert into public.project_books(project_id,book_id) values($1,$2) on conflict do nothing",[project,book.id]);
 const query=JSON.stringify([{book:"Gen",chapter:1},{book:"Matt",chapter:1}]);
 const catalog=(id,kind="commentary",refs=query)=>actor(id,async()=> (await first("select public.project_import_catalog($1,$2,$3::jsonb) result",[project,kind,refs])).result);
 assert.equal(await catalog(owner),null);
 await q("update private.project_import_controls set preview_enabled=true");
 const allowed=await catalog(editor);assert.deepEqual(allowed.map(x=>x.id),[verse.id,split.id,matt.id]);assert.deepEqual(await catalog(editor,"commentary",JSON.stringify([{book:"Unsupported",chapter:1}])),[]);assert.equal(await catalog(viewer),null);assert.equal(await catalog(outsider),null);
 await assert.rejects(catalog(null),{code:"42501"});assert.equal(await catalog(editor,null),null);assert.equal(await catalog(editor,"commentary","{}"),null);
 await q("insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,title,body) values($1,$2,$3,0,'note',null,'My existing note'),($4,$2,$5,0,'note',null,'Other private manuscript')",[project,verse.id,owner,other,outsider]);
 const source=await first("select id from public.translations where slug='jps-1917'");
 await q("insert into public.project_verse_translations(project_id,verse_id,base_translation_id,updated_by,body,is_edited) values($1,$2,$3,$4,'Existing owner translation',true)",[project,verse.id,source.id,owner]);
 await q("insert into public.project_verse_translation_footnotes(project_id,verse_id,sort_order,body) values($1,$2,1,'Do not replace')",[project,verse.id]);
 await q("insert into private.project_import_source_history(project_id,source_id,kind,verse_id,fingerprint) values($1,'same-source','commentary',$2,repeat('a',64)),($3,'same-source','commentary',$2,repeat('b',64))",[project,verse.id,other]);
 const snapshot=(id,kind,verses=[verse.id],sources=["same-source"])=>actor(id,async()=> (await first("select public.project_import_snapshot($1,$2,$3::bigint[],$4::text[]) result",[project,kind,verses,sources])).result);
 const note=await snapshot(editor,"commentary");assert.equal(note.actorId,editor);assert.equal(note.commentary.length,1);assert.equal(note.commentary[0].body,"My existing note");assert.equal(note.sourceHistory[0].fingerprint,"a".repeat(64));assert.equal(note.translations.length,0);
 const trans=await snapshot(editor,"translation");assert.equal(trans.commentary.length,0);assert.equal(trans.translations[0].hasFootnotes,true);assert.equal(trans.translations[0].updatedBy,owner);
 assert.equal(await snapshot(editor,"commentary",[outside.id]),null);assert.equal(await snapshot(editor,"commentary",[verse.id],["=formula"]),null);assert.equal(await snapshot(viewer,"translation"),null);
 await assert.rejects(actor(editor,()=>q("insert into private.project_import_source_history(project_id,source_id,kind,verse_id,fingerprint) values($1,'forged','commentary',$2,repeat('c',64))",[project,verse.id])),{code:"42501"});
 assert.equal(Number((await first("select count(*) n from public.commentaries where project_id=$1",[project])).n),1);
 await q("delete from public.legal_acceptances where user_id=$1",[editor]);assert.equal(await catalog(editor),null);
 console.log("Import preview: default off, role/legal/corpus scope, split ambiguity, isolated conflicts and source history, protected translation, read-only grants PASS");
}finally{await db.close();}

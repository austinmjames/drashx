import assert from "node:assert/strict";
import {readFile,readdir} from "node:fs/promises";
const {PGlite}=await import(process.env.DRASHX_PGLITE_MODULE);
const db=new PGlite();
const [owner,editor,viewer,outsider]=Array.from({length:4},(_,i)=>"15500000-0000-4000-8000-"+String(i+1).padStart(12,"0"));
const q=async(sql,args=[])=>(await db.query(sql,args)).rows;
const one=async(sql,args=[])=>(await q(sql,args))[0];
async function actor(id,fn){
 await db.exec("begin");
 try{await db.exec(id?"set local role authenticated":"set local role anon");await q("select set_config('request.jwt.claim.sub',$1,true)",[id??""]);const result=await fn();await db.exec("commit");return result;}catch(error){await db.exec("rollback");throw error;}
}
try{
 await db.exec(await readFile("supabase/tests/auth_stub.sql","utf8"));
 for(const f of (await readdir("supabase/migrations")).filter(f=>f.endsWith(".sql")).sort())await db.exec(await readFile("supabase/migrations/"+f,"utf8"));
 for(const id of [owner,editor,viewer,outsider]){
  await q("insert into auth.users(id) values($1)",[id]);
  await q("insert into public.legal_acceptances(user_id,slug,version) select $1,slug,version from public.legal_documents where requires_acceptance",[id]);
 }
 const project=(await one("insert into public.projects(slug,title,owner_id) values('translation-draft','Draft fixture',$1) returning id",[owner])).id;
 const other=(await one("insert into public.projects(slug,title,owner_id) values('other-translation-draft','Other',$1) returning id",[outsider])).id;
 await q("insert into public.project_members(project_id,user_id,role) values($1,$2,'editor'),($1,$3,'viewer')",[project,editor,viewer]);
 const book=(await one("select id from public.books where slug='genesis'")).id;
 const chapter=(await one("insert into public.chapters(book_id,number) values($1,1) returning id",[book])).id;
 const verse=(await one("insert into public.verses(chapter_id,number,osis_id,original_text) values($1,1,'Gen.1.1','ברא') returning id",[chapter])).id;
 const current=()=>one("select body,is_edited,updated_at::text revision from public.project_verse_translations where project_id=$1 and verse_id=$2",[project,verse]);
 const notes=()=>q("select sort_order,body from public.project_verse_translation_footnotes where project_id=$1 and verse_id=$2 order by sort_order",[project,verse]);
 const save=(id,revision,expected,body,newNotes=[],p=project,edition="standard",bookSlug="genesis")=>actor(id,()=>q("select public.studio_save_translation_checked($1,$2,1,$3,$4,$5::jsonb,$6,$7::timestamptz,$8::jsonb)",[p,bookSlug,verse,body,JSON.stringify(newNotes),edition,revision,JSON.stringify(expected)]));
 for(const id of [null,viewer,outsider])await assert.rejects(save(id,null,[],"No access"),{code:"42501"});
 await assert.rejects(save(owner,null,[],"Wrong project",[],other),{code:"42501"});
 await assert.rejects(save(editor,null,[],"Wrong verse",[],project,"standard","exodus"),{code:"40001"});
 assert.equal(await current(),undefined);
 await assert.rejects(save(editor,null,[],"Wrong edition",[],project,"asv-1901"),{code:"40001"});
 assert.equal(await current(),undefined);
 const firstNotes=[{sort_order:1,body:"שָׁלוֹם"}];
 await save(editor,null,[],"First {{fn:1}}",firstNotes);
 const a=await current();assert.equal(a.body,"First {{fn:1}}");assert.deepEqual(await notes(),firstNotes);
 await assert.rejects(save(owner,null,[],"Stale first writer"),{code:"40001"});
 await new Promise(r=>setTimeout(r,5));
 const secondNotes=[{sort_order:1,body:"λόγος"}];
 await save(owner,a.revision,firstNotes,"Second {{fn:1}}",secondNotes);
 const b=await current();assert.notEqual(b.revision,a.revision);
 await assert.rejects(save(editor,a.revision,firstNotes,"Stale edit"),{code:"40001"});
 assert.equal((await current()).body,"Second {{fn:1}}");assert.deepEqual(await notes(),secondNotes);
 // Note-only changes from another authorized source invalidate the snapshot.
 await actor(editor,()=>q("update public.project_verse_translation_footnotes set body='Changed separately' where project_id=$1 and verse_id=$2",[project,verse]));
 await assert.rejects(save(owner,b.revision,secondNotes,"Stale note"),{code:"40001"});
 const newNotes=await notes();
 await assert.rejects(save(owner,b.revision,newNotes,null,firstNotes),{code:"22023"});
 assert.deepEqual(await notes(),newNotes);
 await save(owner,b.revision,newNotes,null);
 assert.equal((await current()).is_edited,false);assert.deepEqual(await notes(),[]);
 assert.equal((await one("select locked_at is not null locked from public.project_translation_settings where project_id=$1",[project])).locked,true);
 const signatures=["public.translation_draft_recovery_available()","public.studio_save_translation_checked(bigint,text,integer,bigint,text,jsonb,text,timestamptz,jsonb)"];
 for(const fn of signatures){
  for(const role of ["anon","service_role"])assert.equal((await one("select has_function_privilege($1,$2,'EXECUTE') allowed",[role,fn])).allowed,false);
  assert.equal((await one("select has_function_privilege('authenticated',$1,'EXECUTE') allowed",[fn])).allowed,true);
  assert.equal((await one("select prosecdef from pg_proc where oid=$1::regprocedure",[fn])).prosecdef,false);
 }
 console.log("Translation checked save: RLS, role grants, first insert, existing revision, note conflict, rollback, reset and edition lock PASS");
}finally{await db.close();}

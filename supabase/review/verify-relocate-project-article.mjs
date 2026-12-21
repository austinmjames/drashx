import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {PGlite}=await import(process.env.PGLITE_MODULE);
const db=new PGlite(), user="00000000-0000-4000-8000-000000000001",viewer="00000000-0000-4000-8000-000000000002";
try{
 await db.exec(`
  create role anon; create role authenticated;
  create schema auth;create schema private;
  create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
  create function private.can_edit(p bigint) returns boolean language sql stable as $$select p=10 and auth.uid()='${user}'::uuid$$;
  grant usage on schema private,auth to authenticated; grant execute on function private.can_edit(bigint) to authenticated;
  create table public.books(id bigint primary key);create table public.chapters(id bigint primary key);
  create table public.sections(id bigint primary key,kind text not null);
  create table public.chapter_intro_articles(id bigint primary key,project_id bigint not null,title text not null,body text not null,scope text not null,
    book_id bigint references books,chapter_id bigint references chapters,section_id bigint references sections,position int not null);
  create table public.chapter_intro_notes(id bigint primary key,article_id bigint references chapter_intro_articles);
  insert into books values(1),(2);insert into chapters values(1),(2);insert into sections values(1,'parashah'),(2,'other');
  insert into chapter_intro_articles values(7,10,'A','body','project',null,null,null,0),(8,10,'B','body2','book',1,null,null,3),(9,11,'Outside','untouched','project',null,null,null,0);
  insert into chapter_intro_notes values(1,7);
  grant select on books,chapters,sections,chapter_intro_articles,chapter_intro_notes to authenticated;
  grant update(position) on chapter_intro_articles to authenticated;
 `);
 await db.exec(readFileSync('supabase/migrations/20261220134846_project_article_relocation.sql','utf8'));
 await db.exec("set role anon");
 await assert.rejects(db.query("select relocate_intro_article(10,7,'book',1,null,null)"),e=>e.code==='42501');
 await db.exec(`reset role;set role authenticated;set request.jwt.claim.sub='${viewer}'`);
 await assert.rejects(db.query("select relocate_intro_article(10,7,'book',1,null,null)"),e=>e.code==='42501');
 await db.exec(`set request.jwt.claim.sub='${user}'`);
 await assert.rejects(db.query("select relocate_intro_article(11,9,'book',1,null,null)"),e=>e.code==='42501');
 await assert.rejects(db.query("select relocate_intro_article(10,9,'book',1,null,null)"),e=>e.code==='42501');
 for(const sql of ["select relocate_intro_article(10,7,'parashah',null,null,2)","select relocate_intro_article(10,7,'chapter',null,999,null)","select relocate_intro_article(10,7,'project',1,null,null)"])await assert.rejects(db.query(sql),e=>e.code==='22023');
 await assert.rejects(db.query("update chapter_intro_articles set scope='book' where id=7"),e=>e.code==='42501');
 await db.query("select relocate_intro_article(10,7,'book',1,null,null)");
 let row=(await db.query("select * from chapter_intro_articles where id=7")).rows[0];assert.equal(row.scope,'book');assert.equal(row.book_id,1);assert.equal(row.position,4);assert.equal(row.body,'body');
 assert.equal((await db.query("select article_id from chapter_intro_notes where id=1")).rows[0].article_id,7);
 await db.query("select relocate_intro_article(10,7,'parashah',null,null,1)");
 row=(await db.query("select * from chapter_intro_articles where id=7")).rows[0];assert.equal(row.scope,'parashah');assert.equal(row.book_id,null);assert.equal(row.section_id,1);
 await db.query("select relocate_intro_article(10,7,'project',null,null,null)");
 assert.equal((await db.query("select scope from chapter_intro_articles where id=7")).rows[0].scope,'project');
 assert.equal((await db.query("select body from chapter_intro_articles where id=9")).rows[0].body,'untouched');
 console.log("Article relocation preserves IDs/notes, scope validation, old position grant, viewer/guest/project isolation passed.");
}finally{await db.close()}

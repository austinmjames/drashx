import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
if(!process.env.PGLITE_MODULE)throw new Error("Set PGLITE_MODULE to a disposable in-memory PGlite module");
const {PGlite}=await import(process.env.PGLITE_MODULE);
const db=new PGlite();
const sql=path=>readFile(new URL(path,import.meta.url),"utf8");
const bootstrap=`
create role anon;create role authenticated;create role service_role bypassrls;
create schema private;create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema private,auth to authenticated;
grant execute on function auth.uid() to authenticated;
create table public.projects(id bigint primary key,owner_id uuid not null);
create function private.can_read(p_project bigint) returns boolean language sql stable as $$ select exists(select 1 from public.projects where id=p_project and owner_id=auth.uid()) $$;
create table public.project_translation_settings(project_id bigint primary key references projects on delete cascade,edition text not null default 'standard' check(edition in ('standard','asv-1901')),locked_at timestamptz);
create table public.translations(id bigint primary key,slug text not null unique,language_code text not null,license text not null);
insert into translations values(1,'jps-1917','en','public-domain');
create table public.project_verse_translations(project_id bigint not null references projects on delete cascade,verse_id bigint not null,body text not null,is_edited boolean not null,base_translation_id bigint references translations,base_edition text not null check(base_edition in ('standard','asv-1901')),primary key(project_id,verse_id));
create table private.project_named_translation_editions(project_id bigint not null references projects on delete cascade,work_id bigint not null,id bigint primary key,display_name text,revision int,abbreviation text,edition_year int,base_edition text not null check(base_edition in ('standard','asv-1901')));
create function private.has_project_permission(p_project bigint,p_permission text) returns boolean language sql stable as $$ select private.can_read(p_project) $$;
create function private.can_edit(p_project bigint) returns boolean language sql stable as $$ select private.can_read(p_project) $$;
create function public.manuscript_replace_available() returns boolean language sql stable as $$ select true $$;
create function public.named_project_translations_available() returns boolean language sql stable as $$ select true $$;
create function public.has_current_legal_acceptance(p_user uuid) returns boolean language sql stable as $$ select p_user is not null $$;
insert into projects select n,'11111111-1111-1111-1111-111111111111'::uuid from generate_series(1,7) n;
create table public.works(id bigint primary key,slug text not null,title text default 'Test work',sort_order integer default 1);
create table public.books(id bigint primary key,work_id bigint not null references works,slug text not null,title text default 'Test book');
create table public.chapters(id bigint primary key,book_id bigint not null references books,number integer default 1);
create table public.verses(id bigint primary key,chapter_id bigint not null references chapters,omitted_in_base boolean not null default false,osis_id text,number integer default 1,suffix text default '');
create table public.verse_translations(verse_id bigint,translation_id bigint,body text);
create table public.project_verse_translation_footnotes(project_id bigint,verse_id bigint,sort_order integer,body text);
create table private.project_bulk_translation_only(project_id bigint,verse_id bigint);
create function private.replace_rows(p_project bigint,p_work bigint,p_edition bigint,p_kind text,p_book bigint) returns table(kind text,id bigint,book_id bigint,place text,book_slug text,chapter integer,verse integer,record jsonb) language sql stable as $$ select null::text,null::bigint,null::bigint,null::text,null::text,null::int,null::int,null::jsonb where false $$;
create table public.project_books(project_id bigint not null references projects on delete cascade,book_id bigint not null references books,primary key(project_id,book_id));
create function private.editable_translation(p_work text) returns text language sql stable as $$ select case when p_work='tanakh' then 'jps-1917' end $$;
grant select on works,books,chapters,verses to anon,authenticated,service_role;
insert into works(id,slug) values(1,'tanakh'),(2,'quran'),(3,'nt');
insert into books(id,work_id,slug) values(1,1,'complete'),(2,1,'split'),(3,1,'variant'),(4,1,'omitted'),(5,2,'disabled'),(6,3,'draft'),(7,1,'missing'),(8,1,'crossed'),(9,1,'crossed-other');
insert into chapters(id,book_id) select id,id from books;
insert into verses(id,chapter_id,omitted_in_base) values(11,1,false),(12,1,false),(21,2,false),(22,2,false),(31,3,false),(32,3,false),(41,4,false),(42,4,true),(51,5,false),(61,6,false),(71,7,false),(72,7,false),(81,8,false),(91,9,false);
update verses set osis_id='Test.'||chapter_id||'.'||id;
insert into project_books values(1,1),(2,1),(2,2),(4,5),(5,6),(6,7),(7,8);
`;
async function projection(book){return (await db.query("select * from private.dxt_book_canonical_projection($1) order by verse_id",[book])).rows;}
async function eligible(project){return (await db.query("select private.dxt_project_scope_compatible($1) as yes",[project])).rows[0].yes;}
try{
 await db.exec(bootstrap);await db.exec(await sql("../supabase/migrations/20261227050000_scripture_edition_units.sql"));await db.exec(await sql("../supabase/migrations/20261227224454_dxt_project_base.sql"));
 // Edition 1 is complete as a source-first collection but some individual books
 // contain source joins/splits, unanchored variants, missing coverage, or a
 // cross-book duplicate. Those do not become project base text.
 await db.exec(`
 insert into public.scripture_edition_collections(work_id,edition_slug,edition_title,license,attribution,source_url,source_sha256,expected_chapters,expected_units,expected_footnotes) values
 (1,'dxt-2026','DXT Synthetic','public-domain','Test','https://example.test/source',repeat('a',64),7,11,1),
 (2,'dxt-2026','DXT Synthetic','public-domain','Test','https://example.test/source',repeat('b',64),1,1,0),
 (3,'dxt-2026','DXT Synthetic','public-domain','Test','https://example.test/source',repeat('c',64),1,1,0);
 insert into scripture_edition_chapters(edition_id,source_chapter_key,source_book_key,chapter_number,label)
 values(1,'c1','complete',1,'Complete'),(1,'c2','split',1,'Split'),(1,'c3','variant',1,'Variant'),(1,'c4','omitted',1,'Omitted'),
       (1,'c7','missing',1,'Missing'),(1,'c8','crossed',1,'Crossed'),(1,'c9','crossed-other',1,'Crossed other'),
       (2,'c5','disabled',1,'Disabled'),(3,'c6','draft',1,'Draft');
 insert into scripture_edition_units(edition_id,source_unit_key,source_chapter_key,unit_number,source_ref,body,alignment_state,variant_note)
 values(1,'u11','c1',1,'Complete 1:1','DXT one','mapped',null),(1,'u12','c1',2,'Complete 1:2','DXT two','mapped',null),
       (1,'u21','c2',1,'Split 1:1–2','DXT span','mapped',null),(1,'u22','c2',2,'Split 1:2','DXT duplicate','mapped',null),
       (1,'u31','c3',1,'Variant 1:1','DXT text','mapped',null),(1,'u32','c3',2,'Variant 1:2','Variant without witness','variant','Unanchored'),
       (1,'u41','c4',1,'Omitted 1:1','DXT text','mapped',null),(1,'u42','c4',2,'Omitted 1:2','Traditional reading','variant','Omitted in source'),
       (1,'u71','c7',1,'Missing 1:1','Only half','mapped',null),
       (1,'u81','c8',1,'Crossed 1:1','Text','mapped',null),(1,'u91','c9',1,'Crossed-other 1:1','Cross-book duplicate','mapped',null),
       (2,'u51','c5',1,'Disabled 1:1','Source text','mapped',null),(3,'u61','c6',1,'Draft 1:1','Draft source','mapped',null);
 insert into scripture_edition_unit_anchors values
 (1,'u11',11,1),(1,'u12',12,1),(1,'u21',21,1),(1,'u21',22,2),(1,'u22',22,1),
 (1,'u31',31,1),(1,'u41',41,1),(1,'u42',42,1),(1,'u71',71,1),(1,'u81',81,1),(1,'u91',81,1),
 (2,'u51',51,1),(3,'u61',61,1);
 insert into scripture_edition_footnotes(edition_id,source_unit_key,ordinal,source_note_key,label,note_type,body,sources)
 values(1,'u11',1,'source-note-1','a','historical-context','Preserved DXT source note','["https://example.test/reference"]');
 `);
 assert.deepEqual(await projection(1),[],"draft content must not project");
 await db.exec("update scripture_edition_collections set rights_reviewed=true,published_at=now() where id in (1,2)");
 assert.deepEqual((await projection(1)).map(x=>[String(x.verse_id),x.body,x.source_unit_key]),[["11","DXT one","u11"],["12","DXT two","u12"]]);
 for(const book of [2,3,4,6,7,8,9])assert.deepEqual(await projection(book),[],`Book ${book} incorrectly projected`);
 assert.equal((await projection(5)).length,1,"structural projection is distinct from editor activation");
 assert.equal(await eligible(1),true);
 for(const p of [2,3,4,5,6,7])assert.equal(await eligible(p),false,`Project ${p} incorrectly eligible`);
 for(const role of ["anon","authenticated","service_role"]){
   await db.exec(`set role ${role}`);
   try{
     await assert.rejects(()=>db.query("select * from private.dxt_book_canonical_projection(1)"),/permission denied/i);
     await assert.rejects(()=>db.query("select private.dxt_project_scope_compatible(1)"),/permission denied/i);
   } finally {await db.exec("reset role");}
 }
 assert.equal(Number((await db.query("select count(*)::int as n from verses")).rows[0].n),14);

 const owner="11111111-1111-1111-1111-111111111111", outsider="22222222-2222-2222-2222-222222222222";
 const actor=async(id)=>{await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);};
 const available=async(project)=>(await db.query("select public.project_dxt_base_available($1) as yes",[project])).rows[0].yes;
 const choose=async(project,edition)=>(await db.query("select private.choose_project_translation($1,$2) as yes",[project,edition])).rows[0].yes;
 await actor(owner);await db.exec("set role authenticated");
 assert.equal(await available(1),false,"choice must be disabled by default");
 await assert.rejects(()=>choose(1,"dxt-2026"),/not available/i);
 assert.equal(await choose(1,"standard"),true);
 await db.exec("reset role");
 await db.exec("update private.dxt_base_controls set enabled=true where singleton");
 await db.exec("set role authenticated");
 assert.equal(await available(1),false,"Approved identity must exist before DXT becomes selectable");
 await db.exec("reset role");await db.exec("insert into translations values(2,'dxt-2026','en','public-domain')");await db.exec("set role authenticated");
 assert.equal(await available(1),true);
 for(const project of [2,3,4,5,6,7])assert.equal(await available(project),false);
 assert.equal(await choose(1,"dxt-2026"),true);
 const chapter=async(project,no)=>(await db.query("select public.project_dxt_base_chapter($1,$2) as chapter",[project,no])).rows[0].chapter;
 const result=await chapter(1,1);
 assert.equal(result.editionSlug,"dxt-2026");
 assert.deepEqual(result.verses.map(x=>[x.osisId,x.body,x.sourceUnitKey]),[["Test.1.11","DXT one","u11"],["Test.1.12","DXT two","u12"]]);
 assert.equal(result.verses[0].notes[0].body,"Preserved DXT source note");
 assert.equal(await chapter(1,2),null);
 assert.equal(await chapter(2,1),null);
 await actor(outsider);
 assert.equal(await available(1),false);
 assert.equal(await chapter(1,1),null);
 await assert.rejects(()=>choose(1,"standard"),/owner/i);
 await actor(owner);await db.exec("reset role");await db.exec("delete from translations where id=2");
 await assert.rejects(()=>db.exec("insert into project_verse_translations values(1,11,'Edited DXT',true,1,'dxt-2026')"),/identity is not approved/i);
 await db.exec("insert into translations values(2,'dxt-2026','en','public-domain')");
 await db.exec("set role authenticated");
 const preview=async(edition=null,revision=0,book=null)=>(await db.query("select public.manuscript_replace_preview_page_v2(1,1,$1,$2,'dxt-2026','translation',$3,null,100) as result",[edition,revision,book])).rows[0].result;
 const initial=await preview();
 assert.equal(initial.sourceCount,2);
 assert.equal(initial.rows.length,2);
 assert.deepEqual(initial.rows.map(r=>r.record.body),["DXT one","DXT two"]);
 assert.equal(initial.rows[0].record.base_translation_id,2);
 assert.deepEqual(initial.rows[0].record._notes,[],"Inherited DXT source footnotes must not be searched as project notes.");
 assert.equal((await preview(null,0,2)).rows.length,0,"No source rows outside the selected project scope.");
 await db.exec("reset role");
 await assert.rejects(()=>db.exec("insert into project_verse_translations values(1,11,'Wrong standard',true,1,'standard')"),/translation changed/i);
 await assert.rejects(()=>db.exec("insert into project_verse_translations values(1,21,'Wrong scope',true,1,'dxt-2026')"),/compatible DXT source|outside project scope/i);
 await db.exec("insert into project_verse_translations values(1,11,'Edited DXT',true,1,'dxt-2026')");
 let written=(await db.query("select body,base_translation_id from project_verse_translations where project_id=1 and verse_id=11")).rows[0];
 assert.equal(written.body,"Edited DXT");assert.equal(Number(written.base_translation_id),2);
 await db.exec("insert into private.project_named_translation_editions values(1,1,1,'Named DXT project',1,'NDX',2026,'dxt-2026')");
 await db.exec("set role authenticated");
 const named=(await db.query("select public.my_project_named_translations(1,1) as metadata")).rows[0].metadata;
 assert.equal(named.items[0].originalSlug,"dxt-2026");assert.equal(named.items[0].baseEdition,"dxt-2026");
 await db.exec("reset role");await db.exec("update project_translation_settings set locked_at=now() where project_id=1");await db.exec("set role authenticated");
 const editedPreview=await preview(1,1);assert.deepEqual(editedPreview.rows.map(r=>r.record.body),["Edited DXT","DXT two"]);
 await db.exec("reset role");
 await db.exec("update project_verse_translations set body='Incorrect standard reset',is_edited=false,base_translation_id=1 where project_id=1 and verse_id=11");
 written=(await db.query("select body,base_translation_id from project_verse_translations where project_id=1 and verse_id=11")).rows[0];
 assert.equal(written.body,"DXT one");assert.equal(Number(written.base_translation_id),2);
 await assert.rejects(()=>db.exec("insert into public.project_books values(1,2)"),/every book must have a complete compatible DXT base/i);
 assert.equal(Number((await db.query("select count(*)::int n from project_books where project_id=1")).rows[0].n),1);
 await db.exec("begin; delete from project_books where project_id=1; insert into project_books values(1,1); commit;");
 await assert.rejects(()=>db.exec("delete from project_books where project_id=1"),/every book must have a complete compatible DXT base/i);
 await db.exec("update project_translation_settings set locked_at=now() where project_id=1; update private.dxt_base_controls set enabled=false where singleton");
 await db.exec("set role authenticated");
 assert.equal(await available(1),false);assert.equal(await choose(1,"standard"),false);assert.deepEqual(await chapter(1,1),result,"disabling new DXT selection must not remove an existing project base");
 await db.exec("reset role");
 await db.exec("delete from projects where id=1");
 assert.equal(Number((await db.query("select count(*)::int n from project_books where project_id=1")).rows[0].n),0);
 console.log("DXT selection: default off, ownership, scope validation, deferred replacement, locked-base rejection and cascade PASS");
 console.log("DXT writes: identity gate, cross-scope rejection, named source provenance, manual save and reset PASS");
 console.log("DXT Find & Replace: untouched source verses, edited override, exact project scope and source-note separation PASS");
 console.log("DXT projection: draft isolation, exact one-to-one coverage, variants, joins/splits, omitted/absent source, cross-book duplicate, project scope, disabled editor, and no public execution PASS");
}finally{await db.close();}

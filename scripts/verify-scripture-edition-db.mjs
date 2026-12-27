import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const engine=process.env.PGLITE_MODULE;
if(!engine)throw new Error("Set PGLITE_MODULE to a disposable in-memory PGlite module.");
const {PGlite}=await import(engine);
const db=new PGlite();
const migration=new URL("../supabase/migrations/20261227050000_scripture_edition_units.sql", import.meta.url);
const bootstrap=`
create role anon;
create role authenticated;
create role service_role bypassrls;
create schema private;
create table public.works(id bigint primary key);
create table public.books(id bigint primary key,work_id bigint not null references works,slug text not null);
create table public.chapters(id bigint primary key,book_id bigint not null references books,number integer not null);
create table public.verses(id bigint primary key,chapter_id bigint not null references chapters,omitted_in_base boolean not null default false);
grant select on works,books,chapters,verses to anon,authenticated,service_role;
insert into works values(1),(2);
insert into books values(1,1,'book'),(2,2,'other');
insert into chapters values(1,1,1),(2,2,1);
insert into verses values(1,1,false),(2,1,false),(3,1,true),(4,2,false),(5,1,false);
`;
const count=async table=>Number((await db.query(`select count(*)::int as n from public.${table}`)).rows[0].n);
const tables=["scripture_edition_collections","scripture_edition_chapters","scripture_edition_units","scripture_edition_unit_anchors","scripture_edition_footnotes","scripture_edition_heading_anchors"];
const asRole=async(role,f)=>{await db.exec(`set role ${role}`);try{return await f();}finally{await db.exec("reset role");}};
const mustReject=async(sql,pattern)=>assert.rejects(()=>db.exec(sql),pattern);
const create=`insert into public.scripture_edition_collections(work_id,edition_slug,edition_title,license,attribution,source_url,source_sha256,expected_chapters,expected_units,expected_footnotes)
 values(1,'dxt-test','Test edition','public-domain','Synthetic attribution','https://example.test/source',repeat('a',64),1,3,2)`;
try{
 await db.exec(bootstrap);await db.exec(await readFile(migration,"utf8"));await db.exec(await readFile(new URL("../supabase/migrations/20261227225520_scripture_edition_heading_anchors.sql",import.meta.url),"utf8"));
 await db.exec(create);
 await db.exec(`
 insert into scripture_edition_chapters values(1,'chapter-1','book',1,'Chapter 1','Synthetic heading');
 insert into scripture_edition_units(edition_id,source_unit_key,source_chapter_key,unit_number,source_ref,body,alignment_state,variant_note) values
 (1,'unit-1','chapter-1',1,'Book 1:1','Combined words','mapped',null),
 (1,'unit-2','chapter-1',2,'Book 1:2','Second source unit','review',null),
 (1,'unit-3','chapter-1',3,'Book 1:3','Traditional variant','variant','No independent original witness');
 insert into scripture_edition_unit_anchors values(1,'unit-1',1,1),(1,'unit-1',2,2);
 insert into scripture_edition_footnotes(edition_id,source_unit_key,ordinal,source_note_key,label,note_type,body,sources) values
 (1,'unit-1',1,'note-1','Source note','textual-variant','Footnote one','[]'),
 (1,'unit-3',1,'note-2',null,'history','Footnote two','["https://example.test/reference"]');
 `);
 await mustReject("insert into scripture_edition_unit_anchors values(1,'unit-2',4,1)",/another collection/);
 await mustReject("update scripture_edition_collections set published_at=now() where id=1",/rights|check constraint/i);
 await mustReject("update scripture_edition_collections set published_at=now(),rights_reviewed=true where id=1",/unresolved/);
 await db.exec("update scripture_edition_units set alignment_state='mapped' where source_unit_key='unit-2'");
 await mustReject("update scripture_edition_collections set published_at=now(),rights_reviewed=true where id=1",/unresolved/);
 await db.exec("insert into scripture_edition_unit_anchors values(1,'unit-2',3,1)");
 await mustReject("update scripture_edition_collections set published_at=now(),rights_reviewed=true where id=1",/unresolved/);
 await db.exec("delete from scripture_edition_unit_anchors where edition_id=1 and source_unit_key='unit-2';insert into scripture_edition_unit_anchors values(1,'unit-2',2,1)");
 for(const role of ["anon","authenticated"]){
  await asRole(role,async()=>{
   for(const table of tables)assert.equal(await count(table),0,`${role} leaked ${table}`);
   await mustReject("update scripture_edition_collections set rights_reviewed=true where id=1",/permission denied/i);
   await mustReject("insert into scripture_edition_footnotes(edition_id,source_unit_key,ordinal,source_note_key,label,note_type,body,sources) values(1,'unit-1',2,'other-note',null,'history','sensitive','[]')",/permission denied/i);
  });
 }
 await db.exec("update scripture_edition_collections set expected_heading_anchors=1 where id=1");
 await mustReject("update scripture_edition_collections set published_at=now(),rights_reviewed=true,expected_units=4 where id=1",/count mismatch/);
 await mustReject("update scripture_edition_collections set published_at=now(),rights_reviewed=true where id=1",/count mismatch/);
 await mustReject("insert into scripture_edition_heading_anchors values(1,'chapter-1',4,1)",/Invalid original heading anchor/);
 await mustReject("insert into scripture_edition_heading_anchors values(1,'chapter-1',3,1)",/Invalid original heading anchor/);
 await db.exec("insert into scripture_edition_heading_anchors values(1,'chapter-1',5,1)");
 await db.exec("update scripture_edition_collections set published_at=now(),rights_reviewed=true where id=1");
 const expected=[1,1,3,3,2,1];
 for(const role of ["anon","authenticated"]){await asRole(role,async()=>{for(let i=0;i<tables.length;i++)assert.equal(await count(tables[i]),expected[i]);});}
 await mustReject("update scripture_edition_units set body='mutated' where source_unit_key='unit-1'",/immutable/);
 await mustReject("delete from scripture_edition_footnotes where source_note_key='note-1'",/immutable/);
 await mustReject("delete from scripture_edition_heading_anchors where edition_id=1",/immutable/);
 await mustReject("delete from scripture_edition_collections where id=1",/immutable/);
 await mustReject("update scripture_edition_collections set source_sha256=repeat('b',64) where id=1",/immutable/);
 await mustReject("insert into scripture_edition_unit_anchors values(1,'unit-3',3,1)",/immutable/);
 // A new draft is independently isolated, even alongside published content.
 await db.exec(create.replace("dxt-test","dxt-test-2"));
 await db.exec("insert into scripture_edition_chapters values(2,'c','book',1,'Draft',null)");
 await asRole("anon",async()=>{assert.equal(await count(tables[0]),1);assert.equal(await count(tables[1]),1);});
 await db.exec("delete from scripture_edition_collections where id=2");
 assert.equal(await count(tables[0]),1);
 assert.equal(await count("verses"),5,"original verses must stay unchanged");
 console.log("Edition database: draft isolation for guest/member, rights/count/review gates, cross-work rejection, omitted-source rejection, split spans, unanchored variants, preserved notes, immutable published content, untouched originals PASS");
}finally{await db.close();}

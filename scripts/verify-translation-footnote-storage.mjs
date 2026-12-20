import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const engine = process.env.PGLITE_MODULE;
if (!engine) throw Error("Point PGLITE_MODULE to an installed PGlite module; this test uses a disposable in-memory database.");
const { PGlite } = await import(engine);
const db = new PGlite();
const boot = `
create role anon;
create role authenticated;
create role service_role;
create schema auth;
create schema private;
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid;
$$;
create table public.books (id int primary key, slug text, work_id int);
create table public.chapters (id int primary key, book_id int, number int);
create table public.verses (id bigint primary key, chapter_id int);
create table public.works (id int primary key, slug text);
create table public.translations (id int primary key, slug text);
create table public.verse_translations (verse_id bigint, translation_id int, body text);
create table public.project_translation_settings (project_id bigint primary key, edition text);
create table public.project_verse_translations (project_id bigint, verse_id bigint, body text, base_translation_id int, updated_by uuid, is_edited boolean, base_edition text, primary key(project_id,verse_id));
create table public.project_verse_translation_footnotes (project_id bigint,verse_id bigint,sort_order integer,body text,primary key(project_id,verse_id,sort_order));
create function private.has_project_permission(project bigint, permission text) returns boolean language sql stable as $$
  select project=1 and permission='edit_translation' and auth.uid()='00000000-0000-0000-0000-000000000001'::uuid;
$$;
grant usage on schema auth,private to authenticated;
grant select on all tables in schema public to authenticated;
grant insert,update,delete on public.project_verse_translations,public.project_verse_translation_footnotes to authenticated;
alter table public.project_verse_translations enable row level security;
alter table public.project_verse_translation_footnotes enable row level security;
create policy translation_test on public.project_verse_translations for all to authenticated
  using (private.has_project_permission(project_id,'edit_translation'))
  with check (private.has_project_permission(project_id,'edit_translation'));
create policy note_test on public.project_verse_translation_footnotes for all to authenticated
  using (private.has_project_permission(project_id,'edit_translation'))
  with check (private.has_project_permission(project_id,'edit_translation'));
insert into public.works values (1,'nt');
insert into public.books values (1,'matthew',1);
insert into public.chapters values (1,1,1);
insert into public.verses values (10,1), (11,1);
insert into public.translations values (1,'web');
insert into public.verse_translations values (10,1,'Base verse'), (11,1,'Other verse');
insert into public.project_translation_settings values (1,'standard'), (2,'standard');
insert into public.project_verse_translation_footnotes values (2,10,1,'Other project'), (1,11,1,'Other verse');
`;
const existing = await readFile(new URL("../supabase/migrations/20261215213100_project_access_translation_base.sql",import.meta.url),"utf8");
const migration = await readFile(new URL("../supabase/migrations/20261220070100_translation_footnote_replacement.sql",import.meta.url),"utf8");
const notes = async(project=1,verse=10)=>(await db.query("select sort_order,body from public.project_verse_translation_footnotes where project_id=$1 and verse_id=$2 order by sort_order",[project,verse])).rows;
const body = async()=>(await db.query("select body,is_edited from public.project_verse_translations where project_id=1 and verse_id=10")).rows[0];
const save=(text,rows,edition="standard",project=1,book="matthew")=>db.query("select public.studio_save_translation_exact($1,$2,1,10,$3,$4::jsonb,$5)",[project,book,text,JSON.stringify(rows),edition]);
const editor = () => db.exec("set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001'");
const viewer = () => db.exec("set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002'");
const row = (sort_order,body) => ({sort_order,body});
try {
  await db.exec(boot);
  // Only the real legacy routine and the exact candidate are installed.
  await db.exec(existing.replace("create or replace function", "create function"));
  await db.exec(migration);
  const privileges=(await db.query(`select
    has_function_privilege('anon','public.studio_save_translation_exact(bigint,text,integer,bigint,text,jsonb,text)','execute') as anon,
    has_function_privilege('authenticated','public.studio_save_translation_exact(bigint,text,integer,bigint,text,jsonb,text)','execute') as authenticated,
    has_function_privilege('service_role','public.studio_save_translation_exact(bigint,text,integer,bigint,text,jsonb,text)','execute') as service`)).rows[0];
  assert.deepEqual(privileges,{anon:false,authenticated:true,service:false});
  await editor();
  await save("Edit{{fn:1}}{{fn:2}}{{fn:3}}",[row(1,"First"),row(2,"Second"),row(3,"Third")]);
  await save("Edit{{fn:1}}{{fn:2}}",[row(1,"First"),row(2,"Third")],null);
  assert.deepEqual(await notes(),[row(1,"First"),row(2,"Third")]);
  await assert.rejects(save("Rejected",[],"asv-1901"),{code:"40001"});
  await assert.rejects(save("Wrong book",[],"standard",1,"genesis"),{code:"22023"});
  await assert.rejects(save("Invalid",[{sort_order:0,body:""}]));
  assert.deepEqual(await notes(),[row(1,"First"),row(2,"Third")]);
  assert.equal((await body()).body,"Edit{{fn:1}}{{fn:2}}");
  await viewer();
  await assert.rejects(save("Unauthorized",[]),{code:"42501"});
  await editor();
  await assert.rejects(save("Wrong project",[],"standard",2),{code:"42501"});
  await save("Plain edit",[]);
  assert.deepEqual(await notes(),[]);
  assert.deepEqual(await body(),{body:"Plain edit",is_edited:true});
  await save("With note{{fn:1}}",[row(1,"Remove on reset")]);
  await assert.rejects(save(null,[row(1,"Invalid reset")]),{code:"22023"});
  await save(null,[]);
  assert.deepEqual(await notes(),[]);
  assert.deepEqual(await body(),{body:"Base verse",is_edited:false});
  await db.exec("reset role");
  assert.deepEqual(await notes(2,10),[row(1,"Other project")]);
  assert.deepEqual(await notes(1,11),[row(1,"Other verse")]);
  console.log("Translation saves delete only omitted notes on the same verse; reset, permissions and failure rollback passed.");
} finally { await db.close(); }

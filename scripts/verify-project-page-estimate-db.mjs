import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
const modulePath = process.env.PGLITE_MODULE;
assert(modulePath, "Pass the path to a local PGlite installation");
const {PGlite} = await import(pathToFileURL(modulePath).href);
const db = new PGlite();
try {
  await db.exec(`
    create role authenticated;
    create role anon;
    create schema private;
    grant usage on schema private to authenticated;
    create table public.projects(id bigint primary key);
    create table public.works(id bigint primary key, slug text, sort_order int);
    create table public.books(id bigint primary key, work_id bigint, slug text, title text, sort_order int, osis_code text);
    create table public.chapters(id bigint primary key, book_id bigint, number integer);
    create table public.verses(id bigint primary key, chapter_id bigint, number integer, suffix text);
    create table public.sections(id bigint primary key, kind text, work_id bigint, range_start text);
    create table public.chapter_intro_articles(id bigint primary key, project_id bigint, book_id bigint, chapter_id bigint, section_id bigint, scope text, body text);
    create table public.commentaries(id bigint primary key, project_id bigint, verse_id bigint, end_verse_id bigint, body text);
    create table public.project_verse_translations(project_id bigint, verse_id bigint, is_edited boolean, body text, primary key(project_id,verse_id));
    create table public.project_commentary_discussions(commentary_id bigint, resolved_at timestamptz, body text);
    create function private.can_read(p bigint) returns boolean language sql stable as
    $$ select p=any(case current_setting('drashx.fixture_actor', true)
      when 'member' then array[1,3]::bigint[] when 'other' then array[2]::bigint[] else array[]::bigint[] end) $$;
    revoke all on function private.can_read(bigint) from public;
    grant execute on function private.can_read(bigint) to authenticated;
    grant select on all tables in schema public to authenticated;
    alter table public.chapter_intro_articles enable row level security;
    create policy sample_article_scope on public.chapter_intro_articles to authenticated using (private.can_read(project_id));
    alter table public.commentaries enable row level security;
    create policy sample_commentary_scope on public.commentaries to authenticated using (private.can_read(project_id));
    alter table public.project_verse_translations enable row level security;
    create policy sample_translation_scope on public.project_verse_translations to authenticated using (private.can_read(project_id));
    insert into public.projects values(1),(2),(3);
    insert into public.works values(1,'nt',1);
    insert into public.books values(1,1,'matthew','Matthew',1,'Matt');
    insert into public.chapters values(1,1,1);
    insert into public.verses values(1,1,1,''),(2,1,2,'');
    insert into public.chapter_intro_articles values
      (1,1,null,null,null,'project',repeat('Article ',300)),
      (2,1,1,null,null,'book','λόγος'),
      (3,2,null,null,null,'project','unrelated private phrase'),
      (4,1,null,1,null,'chapter','שלום');
    insert into public.commentaries values(1,1,1,null,'one two {12} …'),(2,2,1,null,'unrelated commentary');
    insert into public.project_verse_translations values(1,1,true,'edited words'),(1,2,false,'base must not count');
    insert into public.project_commentary_discussions values(1,null,'reply must not count');
  `);
  const sql = name => readFileSync("supabase/migrations/" + name + ".sql","utf8");
  await db.exec(sql("20261215200332_project_progress_article_coverage"));
  const read = async id => (await db.query("select public.project_progress($1) as payload",[id])).rows[0].payload;
  await db.exec("set role authenticated; set drashx.fixture_actor='member'");
  const prior = await read(1);
  assert.equal(prior.commentaries,1);
  assert.equal(prior.unresolvedReplies,1);
  assert.equal(prior.articleCount,undefined);
  await db.exec("reset role");
  await db.exec(sql("20261219233000_project_original_page_estimate"));
  await db.exec("set role authenticated; set drashx.fixture_actor='member'");
  const {articleCount,originalWordCount,...unchanged} = await read(1);
  assert.equal(articleCount,3);
  assert.equal(originalWordCount,306);
  assert.deepEqual(unchanged,prior);
  const blank = await read(3);
  assert.equal(blank.articleCount,0);
  assert.equal(blank.originalWordCount,0);
  assert.equal(await read(2),null);
  assert.equal(await read(404),null);
  await db.exec("set drashx.fixture_actor='other'");
  assert.equal(await read(1),null);
  assert.equal((await read(2)).originalWordCount,5);
  await db.exec("reset role; set role anon");
  await assert.rejects(read(1), /permission denied/i);
  console.log("Verified synthetic member and non-member roles, existing aggregation, Greek and Hebrew words, blank projects, and no reply/base content.");
} finally {
  await db.close();
}

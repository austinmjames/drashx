import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const modulePath=process.env.PGLITE_MODULE;
assert(modulePath, 'Pass the path to a local PGlite installation');
const {PGlite}=await import(pathToFileURL(modulePath).href);
const db=new PGlite();
const fixture=`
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
  `;
const orig=readFileSync('supabase/migrations/20261219233000_project_original_page_estimate.sql','utf8');
const opt=readFileSync('supabase/migrations/20261229233514_project_progress_sparse_counts.sql','utf8');
const read=async(id,fn='project_progress')=>(await db.query('select public.'+fn+'($1) as payload',[id])).rows[0].payload;
const timed=async(id,fn)=>{let t=performance.now();await read(id,fn);return performance.now()-t;};
const median=xs=>xs.sort((a,b)=>a-b)[Math.floor(xs.length/2)];
try {
 await db.exec(fixture);
 await db.exec(orig);
 await db.exec(opt.replaceAll('public.project_progress(', 'public.project_progress_optimized('));
 await db.exec(`insert into public.chapters values(2,1,2); insert into public.verses values(3,1,2,'a'),(4,1,3,''),(5,2,1,'');
 insert into public.commentaries values(3,1,1,4,'span'),(4,1,2,5,'cross chapter'),(5,1,4,1,'backward'),(6,1,2,4,'overlap');
 insert into public.project_verse_translations values(1,3,true,'new word'),(1,4,true,'word'),(1,5,true,'edited');
 insert into public.books values(2,1,'empty','Empty book',2,'Emp'),(3,1,'empty-with-article','Empty with article',3,'EmpArt'),(4,1,'later','Later chapter',4,'Later');
 insert into public.chapters values(3,2,5),(4,3,3),(5,4,1),(6,4,3);insert into public.verses values(6,6,1,'');
 insert into public.chapter_intro_articles values(5,1,3,null,null,'book','Empty book intro'),(6,1,null,3,null,'chapter','Another empty book intro');
 create index on public.verses(chapter_id,number,suffix); create index on public.chapters(book_id,number);
 create index on public.commentaries(project_id,verse_id); create index on public.chapter_intro_articles(project_id); create index on public.project_commentary_discussions(commentary_id);
 set role authenticated;set drashx.fixture_actor='member';`);
 for(const actor of ['member','other','none']){await db.exec("set drashx.fixture_actor='"+actor+"'");for(const id of [1,2,3,404]) assert.deepEqual(await read(id,'project_progress_optimized'),await read(id,'project_progress'),actor+' '+id);}
 await db.exec("reset role; set role anon");await assert.rejects(read(1,'project_progress_optimized'),/permission denied/i);await db.exec('reset role');
 console.log('Equivalent JSON, empty books/chapters, article-only, overlaps, invalid span, suffix, edited/unedited and role gate PASS.');
 await db.exec(`insert into public.books select n,1,'synthetic-'||n,'Synthetic '||n,n,'S'||n from generate_series(5,196) n;
 insert into public.chapters select n*10+c,n,c from generate_series(5,196) n cross join generate_series(1,8) c;
 insert into public.verses select ch.id*100+v,ch.id,v,'' from public.chapters ch cross join generate_series(1,29) v where book_id>=5;
 insert into public.commentaries select 1000+n,1,5000+(n%8)*100+(n%20)+1,null,repeat('synthetic commentary ',10) from generate_series(1,294) n where exists(select 1 from public.verses v where v.id=5000+(n%8)*100+(n%20)+1);
 insert into public.project_verse_translations select 1,6100+n,true,'synthetic translation' from generate_series(1,29) n where exists(select 1 from public.verses v where v.id=6100+n);
 analyze; set role authenticated; set drashx.fixture_actor='member';`);
 let a=await read(1),b=await read(1,'project_progress_optimized');assert.deepEqual(b,a);
 const sizes=await db.query('select count(*) as verses from public.verses');
 // Benchmark is informational; CI correctness must not depend on noisy timings.
 const samples={old:[],opt:[]};for(let i=0;i<21;i++){if(i%2){samples.opt.push(await timed(1,'project_progress_optimized'));samples.old.push(await timed(1,'project_progress'));}else{samples.old.push(await timed(1,'project_progress'));samples.opt.push(await timed(1,'project_progress_optimized'));}}
 console.log(JSON.stringify({syntheticVerses:Number(sizes.rows[0].verses),oldMs:median(samples.old),optimizedMs:median(samples.opt),samples}));
}finally{await db.close()}

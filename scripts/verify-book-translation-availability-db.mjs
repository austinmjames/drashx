import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const {PGlite}=await import(pathToFileURL(process.env.PGLITE_MODULE).href);
import assert from 'node:assert/strict';
const db=new PGlite();
await db.exec(`
create role anon; create role authenticated; create role service_role;
create table public.books(id bigint primary key);
create table public.chapters(id bigint primary key,book_id bigint references books,number int,unique(book_id,number));
create table public.verses(id bigint primary key,chapter_id bigint references chapters,number int,suffix text default '',unique(chapter_id,number,suffix),original_text text);
create table public.translations(id bigint primary key,slug text unique,title text,license text,language_code text);
create table public.verse_translations(verse_id bigint references verses,translation_id bigint references translations,body text,primary key(verse_id,translation_id));
create index on public.verse_translations(translation_id);
insert into books select n from generate_series(1,195)n;
insert into chapters select n, ((n-1)%195)+1, ((n-1)/195)+1 from generate_series(1,1428)n;
insert into verses select n, ((n-1)%1428)+1, ((n-1)/1428)+1,'',repeat('synthetic original ',8) from generate_series(1,44006)n;
insert into translations values(1,'first','A first','public-domain','en'),(2,'alt','B alternate','public-domain','en'),(3,'held','C held','restricted','en'),(4,'fr','D French','public-domain','fr'),(5,'absent','E absent','public-domain','en'),(6,'late','F late','public-domain','en');
insert into verse_translations select n,1,repeat('synthetic translation ',8) from generate_series(1,44006)n;
insert into verse_translations select n,2,'other' from generate_series(1,6232)n where n%195<>194;
insert into verse_translations values(44006,6,'late'),(194,3,'held'),(194,4,'french');
alter table chapters enable row level security; alter table verses enable row level security; alter table translations enable row level security; alter table verse_translations enable row level security;
create policy read_ch on chapters for select to anon,authenticated using(true);create policy read_v on verses for select to anon,authenticated using(true);create policy read_t on translations for select to anon,authenticated using(true);create policy read_vt on verse_translations for select to anon,authenticated using(true);
grant select on chapters,verses,translations,verse_translations to anon,authenticated;
analyze;
`);
await db.exec(readFileSync('supabase/migrations/20261230090314_public_book_translation_availability.sql','utf8'));
await db.exec("insert into verse_translations select max(v.id),6,'late only' from verses v join chapters c on c.id=v.chapter_id where c.book_id=194 on conflict do nothing; analyze;");
const old=`select t.id,t.slug,t.title from translations t inner join lateral (select json_agg(x)::jsonb as avail from (select from verse_translations vt inner join lateral (select from verses v inner join lateral (select c.* from chapters c where c.book_id=$1 and c.id=v.chapter_id limit 1000 offset 0) cc on true where v.id=vt.verse_id limit 1000 offset 0) vv on true where vt.translation_id=t.id limit 1 offset 0) x) e on e.avail is not null where t.license='public-domain' and t.language_code='en' order by t.title`;
const opt=`select t.id,t.slug,t.title from translations t join (select distinct vt.translation_id from chapters c join verses v on v.chapter_id=c.id join verse_translations vt on vt.verse_id=v.id where c.book_id=$1) a on a.translation_id=t.id where t.license='public-domain' and t.language_code='en' order by t.title`;
for(const role of ['anon','authenticated']){
await db.exec('set role '+role);
for(const b of [1,100,194,195,999]) {
 const result={};let expected;
 for(const [n,q] of [['old',old],['distinct',opt],['rpc','select * from public.public_book_translation_availability($1) order by title']]) {
 const timings=[]; for(let k=0;k<3;k++){const start=performance.now();const {rows}=await db.query(q,[b]);timings.push(performance.now()-start);if(expected)assert.deepEqual(rows,expected);else expected=rows;}
 result[n]=timings.sort((a,b)=>a-b)[1].toFixed(2);
 }
 console.log(JSON.stringify({role,b,result,expected}));
}
await db.exec('reset role');
}
await db.exec('set role service_role');
await assert.rejects(db.query('select * from public.public_book_translation_availability(1)'),/permission denied/i);
await db.exec('reset role; set role anon');
await assert.rejects(db.query("update translations set title='mutated'"),/permission denied/i);
await db.close();
console.log('Book-level parity, late/sparse/absent editions, license/language, invoker role and read-only access PASS');

/** Offline additive copy of the verified legacy Quran; never connect to hosted DB. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { aliasRecords } from "../lib/references";
import type { TextCatalog, Manifest } from "./text-types";
const catalog: TextCatalog=JSON.parse(readFileSync("data/texts/catalog.json","utf8"));
const manifest: Manifest=JSON.parse(readFileSync("data/texts/manifest.json","utf8"));
const books=catalog.books.filter(b=>b.work==="quran"),work=manifest.works.find(w=>w.slug==="quran");
assert(work && books.length===114 && books.reduce((n,b)=>n+b.verses,0)===6236);
const l=(v:string|number)=>typeof v==="number"?String(v):"'"+v.replace(/'/g,"''")+"'";
const rows=(a:(string|number)[][])=>a.map(r=>"("+r.map(l).join(",")+")").join(",\n");
const aliases=aliasRecords().filter(a=>books.some(b=>b.osis===a.osis));
const output=`begin;
set local standard_conforming_strings=on;
select pg_advisory_xact_lock(hashtextextended('drashx/reference-import/quran',0));
create temporary table q_books(n int primary key,slug text unique,title text,osis text unique,count int) on commit drop;
insert into q_books values ${rows(books.map(b=>[b.sortOrder,b.slug,b.title,b.osis,b.verses]))};
create temporary table q_aliases(osis text,alias text,normalized text primary key) on commit drop;
insert into q_aliases values ${rows(aliases.map(a=>[a.osis,a.alias,a.normalized]))};
-- Do not make any changes to the original resource catalogue.
lock table public.sections,public.section_texts in share mode;
do $quran$
declare wid bigint; tid bigint; cid bigint;
begin
 select id into strict cid from public.categories where parent_id is null and slug='quran';
 if not exists(select 1 from public.category_religions where category_id=cid and religion='Muslim') then raise exception 'Wrong Quran category';end if;
 select id into strict wid from public.works where slug='quran' and category_id=cid and title='Quran · Cairo 1924' and language_code='ar' and direction='rtl'
 and license='CC BY-SA 4.0 (Corpus Coranicum Cairo 1924 Arabic); CC BY-ND 4.0 (ClearQuran)' and source_url='https://github.com/telota/corpus-coranicum-tei'
 and encode(sha256(convert_to(attribution,'UTF8')),'hex')='20a94f8d975ced59a3f068fae965b6e978760fbfaa0ab487c532258ea3e682e1';
 if (select count(*) from public.sections where work_id=wid)<>6350 then raise exception 'Legacy Quran section count mismatch';end if;
 create temporary table q_source on commit drop as
 select p.sort_order surah,s.sort_order ayah,t.language_code lang,t.direction,t.body
 from public.sections p join public.sections s on s.parent_id=p.id and s.work_id=wid join public.section_texts t on t.section_id=s.id
 where p.work_id=wid and p.parent_id is null and p.kind='surah' and p.slug='surah-'||p.sort_order and s.kind='ayah' and s.slug='ayah-'||s.sort_order;
 if (select count(*) from q_source)<>12472 or (select count(*) from q_source where lang='ar' and direction='rtl')<>6236 or (select count(*) from q_source where lang='en' and direction='ltr')<>6236
 or exists(select 1 from q_books b left join q_source s on s.surah=b.n group by b.n,b.count having count(s.body)<>2*b.count or min(s.ayah)<>1 or max(s.ayah)<>b.count)
 or (select encode(sha256(convert_to(string_agg(surah||'|'||ayah||'|'||body,chr(10) order by surah,ayah),'UTF8')),'hex') from q_source where lang='ar')<>'2a49fd2d39b5ed443b9a90f9fefc4532741de9a0d4ae3f61732cabe7dc8d1514'
 or (select encode(sha256(convert_to(string_agg(surah||'|'||ayah||'|'||body,chr(10) order by surah,ayah),'UTF8')),'hex') from q_source where lang='en')<>'f03cbe524605a6a810ffb0854f2e868e09f6bbf3196e477e4bf0eab585b678de'
 then raise exception 'Quran source bytes/numbering mismatch';end if;
 insert into public.translations(slug,title,language_code,license,source_url,attribution)
 values(${l(work.baseTranslation.slug)},${l(work.baseTranslation.title)},'en',${l(work.baseTranslation.license)},${l(work.baseTranslation.sourceUrl)},${l(work.baseTranslation.attribution)})
 on conflict(slug) do nothing;
 select id into strict tid from public.translations where slug=${l(work.baseTranslation.slug)} and title=${l(work.baseTranslation.title)} and language_code='en' and license='cc-by-nd-4.0' and source_url=${l(work.baseTranslation.sourceUrl)} and attribution=${l(work.baseTranslation.attribution)};
 insert into public.work_base_translations(work_id,translation_id) values(wid,tid) on conflict(work_id) do nothing;
 if not exists(select 1 from public.work_base_translations where work_id=wid and translation_id=tid) then raise exception 'Existing base edition mismatch';end if;
 insert into public.books(work_id,slug,title,abbreviation,osis_code,sort_order,category_id)
 select wid,slug,title,osis,osis,n,cid from q_books on conflict(work_id,osis_code) do nothing;
 if (select count(*) from public.books b join q_books i on i.osis=b.osis_code and i.slug=b.slug and i.title=b.title and i.osis=b.abbreviation and i.n=b.sort_order where b.work_id=wid and b.category_id=cid)<>114
 or (select count(*) from public.books where work_id=wid)<>114 then raise exception 'Existing book mismatch';end if;
 insert into public.chapters(book_id,number)
 select b.id,i.n from q_books i join public.books b on b.osis_code=i.osis and b.work_id=wid on conflict(book_id,number) do nothing;
 if (select count(*) from public.chapters c join public.books b on b.id=c.book_id where b.work_id=wid)<>114 then raise exception 'Chapter mismatch';end if;
 insert into public.verses(chapter_id,number,suffix,osis_id,original_text,omitted_in_base)
 select c.id,s.ayah,'',b.osis_code||'.'||s.surah||'.'||s.ayah,s.body,false from q_source s join public.books b on b.work_id=wid and b.sort_order=s.surah join public.chapters c on c.book_id=b.id and c.number=s.surah where s.lang='ar' on conflict(osis_id) do nothing;
 if (select count(*) from public.verses v join public.chapters c on c.id=v.chapter_id join public.books b on b.id=c.book_id where b.work_id=wid)<>6236
 or (select count(*) from q_source s join public.books b on b.work_id=wid and b.sort_order=s.surah join public.chapters c on c.book_id=b.id and c.number=s.surah join public.verses v on v.chapter_id=c.id and v.number=s.ayah and v.suffix='' and v.osis_id=b.osis_code||'.'||s.surah||'.'||s.ayah and v.original_text=s.body and not v.omitted_in_base where s.lang='ar')<>6236 then raise exception 'Verse mismatch';end if;
 insert into public.verse_translations(verse_id,translation_id,body)
 select v.id,tid,s.body from q_source s join public.books b on b.work_id=wid and b.sort_order=s.surah join public.chapters c on c.book_id=b.id and c.number=s.surah join public.verses v on v.chapter_id=c.id and v.number=s.ayah and v.suffix='' where s.lang='en' on conflict(verse_id,translation_id) do nothing;
 if (select count(*) from q_source s join public.books b on b.work_id=wid and b.sort_order=s.surah join public.chapters c on c.book_id=b.id and c.number=s.surah join public.verses v on v.chapter_id=c.id and v.number=s.ayah and v.suffix='' join public.verse_translations t on t.verse_id=v.id and t.translation_id=tid and t.body=s.body where s.lang='en')<>6236 then raise exception 'Translation mismatch';end if;
 insert into public.book_aliases(book_id,alias,normalized)
 select b.id,i.alias,i.normalized from q_aliases i join public.books b on b.osis_code=i.osis and b.work_id=wid on conflict(normalized) do nothing;
 if (select count(*) from q_aliases i join public.book_aliases a on a.normalized=i.normalized and a.alias=i.alias join public.books b on b.id=a.book_id and b.work_id=wid and b.osis_code=i.osis)<>(select count(*) from q_aliases) then raise exception 'Alias collision';end if;
end $quran$;
select 'Quran verified' result,114 surahs,6236 ayahs,6236 english_ayahs;
${process.argv.includes("--rollback")?"rollback;":"commit;"}
`;
assert(Buffer.byteLength(JSON.stringify({query:output}))<2_000_000);
process.stdout.write(output);

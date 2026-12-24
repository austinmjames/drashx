/**
 * Render an additive, transactional, independently reviewed Book of Mormon
 * catalog data import. No network or credentials; the caller reviews the SQL
 * and runs it only in the explicitly approved database. Use --rollback for a
 * dry-run. Never use the general Bible importer for this operation.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { aliasRecords } from "../lib/references";
import type { BookFile, Manifest } from "./text-types";

const texts = path.resolve("data/texts");
const manifest: Manifest = JSON.parse(readFileSync(path.join(texts, "manifest.json"), "utf8"));
const work = manifest.works.find(w => w.slug === "book-of-mormon");
assert(work && work.books.length === 15 && work.baseTranslation.slug === "bom-1920");
assert.equal(work.license, "cc-by-4.0");
assert.equal(work.baseTranslation.license, "cc-by-4.0");
assert.match(work.sourceUrl, /5bb892306b4cf27e6aabd2f675fb67bbbc57eb5d$/);
const books: BookFile[] = work.books.map(b => JSON.parse(readFileSync(path.join(texts, b.file), "utf8")));
const verses = books.flatMap(b => b.verses.map(v => ({book: b.slug, ...v})));
assert.equal(verses.length, 6604);
assert.equal(new Set(verses.map(v => v.osisId)).size, 6604);
assert.equal(books.reduce((sum,b) => sum + new Set(b.verses.map(v => v.chapter)).size,0),239);
for (const v of verses) assert(v.original.trim() && v.translation.trim() && !v.omittedInBase);
const aliases = aliasRecords().filter(a => books.some(b => b.osis === a.osis));

const literal = (v: string | number) => typeof v === "number" ? String(v) : "'" + v.replace(/'/g,"''") + "'";
const rows = (values: (string | number)[][]) => values.map(row => "("+row.map(literal).join(",")+")").join(",\n");
// Lossless transport encoding only: each number pair copies one exact substring
// of the 1830 source, while strings contain literal 1920 text. PostgreSQL counts
// Unicode code points (not UTF-16), so both sides explicitly count code points.
type Span = string | [number, number];
function compactDelta(original: string, base: string): string | null {
  if (original === base) return null;
  const a = Array.from(original), b = Array.from(base);
  const keys = new Map<string, number[]>();
  const width = 6;
  for (let i=0; i+width<=a.length; i++) {
    const key = a.slice(i,i+width).join("");
    const positions = keys.get(key) ?? [];
    positions.push(i);
    keys.set(key,positions);
  }
  const spans: Span[] = [];
  let pending = "";
  const flush = () => { if (pending) { spans.push(pending); pending = ""; } };
  for (let j=0; j<b.length;) {
    let best = 0, from = 0;
    const key = b.slice(j,j+width).join("");
    for (const i of keys.get(key) ?? []) {
      let n = width;
      while (i+n<a.length && j+n<b.length && a[i+n]===b[j+n]) n++;
      if (n>best) {best=n;from=i;}
    }
    if (best >= 9) {
      flush();
      spans.push([from+1,best]);
      j+=best;
    } else { pending+=b[j++]; }
  }
  flush();
  const reconstructed = spans.map(span=>typeof span==="string"?span:a.slice(span[0]-1,span[0]-1+span[1]).join("")).join("");
  assert.equal(reconstructed,base,"delta reconstruction");
  const delta=JSON.stringify(spans), full=JSON.stringify(base);
  return Buffer.byteLength(delta)<Buffer.byteLength(full)?delta:full;
}
const bookOrder = new Map(books.map(b=>[b.slug,b.sortOrder]));
const editionHashes = (["original","translation"] as const).map(key=>createHash("sha256")
  .update([...verses].sort((a,b)=>a.osisId<b.osisId?-1:a.osisId>b.osisId?1:0).map(v=>v.osisId+"\n"+v[key]).join("\n"),"utf8").digest("hex"));
const compactRows = verses.map(v=>{
  const d = compactDelta(v.original,v.translation);
  return "(" + [bookOrder.get(v.book)!,v.chapter,v.number,v.original].map(literal).join(",") + "," + (d===null?"null":literal(d)) + ")";
}).join(",\n");
const rollback = process.argv.includes("--rollback");
assert(process.argv.slice(2).every(a => a === "--rollback"));
const sql = `-- Verified public-domain 1830 and 1920 English edition witnesses, BYU CC BY 4.0.
-- This script only inserts new, immutable reference catalog rows for the Book of Mormon.
-- A mismatched existing row aborts rather than overwriting. No project/user rows touched.
begin;
set local standard_conforming_strings=on;
select pg_advisory_xact_lock(hashtextextended('drashx/reference-import/book-of-mormon',0));
create temporary table bom_books(slug text primary key, title text not null, osis text unique not null, abbreviation text not null, sort_order int unique not null) on commit drop;
create temporary table bom_verses(book text not null, chapter int not null, number int not null, osis text primary key, original text not null, base text not null, unique(book,chapter,number)) on commit drop;
create temporary table bom_aliases(osis text not null, alias text not null, normalized text primary key) on commit drop;
insert into bom_books values
${rows(books.map(b=>[b.slug,b.title,b.osis,b.abbreviation,b.sortOrder]))};
create temporary table bom_encoded(book_order int not null, chapter int not null, number int not null, original text not null, delta jsonb, primary key(book_order,chapter,number)) on commit drop;
insert into bom_encoded values
${compactRows};
insert into bom_verses
select b.slug,e.chapter,e.number,b.osis||'.'||e.chapter||'.'||e.number,e.original,
 case when e.delta is null then e.original
 when jsonb_typeof(e.delta)='string' then e.delta #>> '{}'
 else (select string_agg(case when jsonb_typeof(d.value)='string' then d.value #>> '{}'
  else substring(e.original from (d.value->>0)::int for (d.value->>1)::int) end,'' order by d.ordinality)
 from jsonb_array_elements(e.delta) with ordinality d(value,ordinality)) end
from bom_encoded e join bom_books b on b.sort_order=e.book_order;
insert into bom_aliases values
${rows(aliases.map(a=>[a.osis,a.alias,a.normalized]))};

do $bom$
declare wid bigint; tid bigint; cid bigint;
begin
 select id into strict cid from public.categories where parent_id is null and slug='book-of-mormon';
 if not exists(select 1 from public.category_religions where category_id=cid and religion='Latter-day Saint') then
  raise exception 'Book of Mormon category not assigned to LDS religion';
 end if;
 if (select count(*) from bom_books)<>15 or (select count(*) from bom_verses)<>6604
  or (select count(*) from (select distinct book,chapter from bom_verses) a)<>239 then raise exception 'Invalid input counts'; end if;
 if (select encode(sha256(convert_to(string_agg(osis||chr(10)||original,chr(10) order by osis collate "C"),'UTF8')),'hex') from bom_verses)<>${literal(editionHashes[0])}
 or (select encode(sha256(convert_to(string_agg(osis||chr(10)||base,chr(10) order by osis collate "C"),'UTF8')),'hex') from bom_verses)<>${literal(editionHashes[1])}
 then raise exception 'Edition byte hash mismatch'; end if;
 insert into public.works(slug,title,language_code,direction,license,source_url,attribution,sort_order,category_id)
 values(${literal(work.slug)},${literal(work.title)},${literal(work.languageCode)},${literal(work.direction)},${literal(work.license)},${literal(work.sourceUrl)},${literal(work.attribution)},3,cid)
 on conflict(slug) do nothing;
 select id into strict wid from public.works where slug='book-of-mormon' and title=${literal(work.title)} and language_code='en' and direction='ltr'
 and license=${literal(work.license)} and source_url=${literal(work.sourceUrl)} and attribution=${literal(work.attribution)} and category_id=cid;
 insert into public.translations(slug,title,language_code,license,source_url,attribution)
 values(${literal(work.baseTranslation.slug)},${literal(work.baseTranslation.title)},${literal(work.baseTranslation.languageCode)},${literal(work.baseTranslation.license)},${literal(work.baseTranslation.sourceUrl)},${literal(work.baseTranslation.attribution)})
 on conflict(slug) do nothing;
 select id into strict tid from public.translations where slug='bom-1920' and title=${literal(work.baseTranslation.title)} and language_code='en'
 and license=${literal(work.baseTranslation.license)} and source_url=${literal(work.baseTranslation.sourceUrl)} and attribution=${literal(work.baseTranslation.attribution)};
 insert into public.work_base_translations(work_id,translation_id) values(wid,tid) on conflict(work_id) do nothing;
 if not exists(select 1 from public.work_base_translations where work_id=wid and translation_id=tid) then raise exception 'Existing base edition mismatch'; end if;
 insert into public.books(work_id,slug,title,abbreviation,osis_code,sort_order,category_id)
 select wid,slug,title,abbreviation,osis,sort_order,cid from bom_books on conflict(work_id,osis_code) do nothing;
 if (select count(*) from public.books b join bom_books i on i.osis=b.osis_code and i.slug=b.slug and i.title=b.title and i.abbreviation=b.abbreviation and i.sort_order=b.sort_order where b.work_id=wid and b.category_id=cid)<>15
 or (select count(*) from public.books where work_id=wid)<>15 then raise exception 'Existing book mismatch';end if;
 insert into public.chapters(book_id,number)
 select distinct b.id,i.chapter from bom_verses i join public.books b on b.slug=i.book and b.work_id=wid on conflict(book_id,number) do nothing;
 if (select count(*) from public.chapters c join public.books b on b.id=c.book_id where b.work_id=wid)<>239 then raise exception 'Unexpected chapters';end if;
 insert into public.verses(chapter_id,number,suffix,osis_id,original_text,omitted_in_base)
 select c.id,i.number,'',i.osis,i.original,false from bom_verses i join public.books b on b.slug=i.book and b.work_id=wid join public.chapters c on c.book_id=b.id and c.number=i.chapter
 on conflict(osis_id) do nothing;
 if (select count(*) from public.verses v join public.chapters c on c.id=v.chapter_id join public.books b on b.id=c.book_id where b.work_id=wid)<>6604
 or (select count(*) from bom_verses i join public.verses v on v.osis_id=i.osis and v.number=i.number and v.suffix='' and v.original_text=i.original and not v.omitted_in_base
 join public.chapters c on c.id=v.chapter_id and c.number=i.chapter join public.books b on b.id=c.book_id and b.work_id=wid and b.slug=i.book)<>6604 then raise exception 'Verse mismatch';end if;
 insert into public.verse_translations(verse_id,translation_id,body)
 select v.id,tid,i.base from bom_verses i join public.verses v on v.osis_id=i.osis
 on conflict(verse_id,translation_id) do nothing;
 if (select count(*) from bom_verses i join public.verses v on v.osis_id=i.osis join public.verse_translations t on t.verse_id=v.id and t.translation_id=tid and t.body=i.base)<>6604 then raise exception 'Translation mismatch';end if;
 insert into public.book_aliases(book_id,alias,normalized)
 select b.id,i.alias,i.normalized from bom_aliases i join public.books b on b.osis_code=i.osis and b.work_id=wid
 on conflict(normalized) do nothing;
 if (select count(*) from bom_aliases i join public.book_aliases a on a.normalized=i.normalized and a.alias=i.alias join public.books b on b.id=a.book_id and b.work_id=wid and b.osis_code=i.osis)<>(select count(*) from bom_aliases) then raise exception 'Alias collision';end if;
end $bom$;
select 'Book of Mormon catalog verified' as result,15 as books,239 as chapters,6604 as verses,6604 as base_edition_verses;
${rollback ? "rollback;" : "commit;"}`;
const output=sql+"\n";
assert(Buffer.byteLength(output,"utf8") < 2_000_000,"SQL exceeds Supabase MCP 2 MB limit");
assert(Buffer.byteLength(JSON.stringify({query:output}),"utf8") < 2_000_000,"JSON encoded SQL exceeds Supabase MCP 2 MB limit");
process.stdout.write(output);

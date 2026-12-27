/** Full actual draft data dry run against a disposable in-memory DB only.
 * Input plan files must come from authorized local review inputs, never committed. */
import assert from "node:assert/strict";
import {readFile,readdir} from "node:fs/promises";
import {gunzipSync} from "node:zlib";
import path from "node:path";
import {applyDraftPlan} from "./lib/dxt-draft-apply.mjs";
import {applyStructuralAlignmentReview} from "./lib/dxt-alignment-apply.mjs";
import {createHash} from "node:crypto";
const engine=process.env.PGLITE_MODULE, folder=process.env.DXT_DRAFT_PLAN;
if(!engine||!folder)throw new Error("Set PGLITE_MODULE and DXT_DRAFT_PLAN for local disposable QA.");
const {PGlite}=await import(engine);const db=new PGlite();
const migration=new URL("../supabase/migrations/20261227050000_scripture_edition_units.sql",import.meta.url);
const manifest=JSON.parse(await readFile(path.join(folder,"manifest.json"),"utf8"));
assert.equal(manifest.state,"unreviewed");
const catalogRoot=new URL("../data/texts/",import.meta.url);
const snapshot=[];
try{
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema private;
   create table public.works(id bigint primary key,slug text unique);
   create table public.books(id bigint primary key,work_id bigint not null references works);
   create table public.chapters(id bigint primary key,book_id bigint not null references books);
   create table public.verses(id bigint generated always as identity primary key,osis_id text unique,chapter_id bigint not null references chapters,omitted_in_base boolean not null default false);
   grant select on works,books,chapters,verses to anon,authenticated,service_role;`);
 await db.exec(await readFile(migration,"utf8"));
 let wid=0;
 for(const {work} of manifest.plans){
  wid++;
  await db.query("insert into works values($1,$2)",[wid,work]);
  await db.query("insert into books values($1,$1)",[wid]);await db.query("insert into chapters values($1,$1)",[wid]);
  const dir=new URL(work+"/",catalogRoot),refs=[];
  for(const file of await readdir(dir)){
   if(!file.endsWith(".json"))continue;
   const document=JSON.parse(await readFile(new URL(file,dir),"utf8"));
   for(const v of document.verses)refs.push({osis:v.osisId,omitted:Boolean(v.omittedInBase)});
  }
  snapshot.push(...refs.map(r=>r.osis));
  for(let i=0;i<refs.length;i+=500)await db.query("insert into verses(osis_id,chapter_id,omitted_in_base) select x.osis,$1,x.omitted from jsonb_to_recordset($2::jsonb) x(osis text,omitted boolean)",[wid,JSON.stringify(refs.slice(i,i+500))]);
 }
 const actual=[];
 for(const row of manifest.plans){
  const plan=JSON.parse(gunzipSync(await readFile(path.join(folder,row.work+".draft.json.gz"))));
  const first=await applyDraftPlan(db,plan);assert(first.inserted);actual.push(first);
  const repeat=await applyDraftPlan(db,plan);assert(!repeat.inserted);assert.deepEqual({...first,inserted:false},repeat);
  console.log(row.work,first.units,"units",first.notes,"notes",first.anchors,"proposed anchors, exact repeat PASS");
 }
 assert.equal(actual.reduce((n,x)=>n+x.units,0),manifest.units);
 assert.equal(actual.reduce((n,x)=>n+x.notes,0),manifest.notes);
 await db.exec("set role anon");
 for(const table of ["scripture_edition_collections","scripture_edition_chapters","scripture_edition_units","scripture_edition_unit_anchors","scripture_edition_footnotes"])
  assert.equal((await db.query(`select count(*)::int n from ${table}`)).rows[0].n,0);
 await db.exec("reset role");
 assert.equal((await db.query("select count(*)::int n from verses")).rows[0].n,snapshot.length);
 assert.equal((await db.query("select count(*)::int n from scripture_edition_collections where rights_reviewed or published_at is not null")).rows[0].n,0);
 const p=JSON.parse(gunzipSync(await readFile(path.join(folder,manifest.plans[0].work+".draft.json.gz"))));
 p.units[0].body+=" conflicting";
 await assert.rejects(applyDraftPlan(db,p),/Unit content mismatch/);
 console.log("Actual source dry run: exact complete draft, idempotent repeat, hidden anonymous rows, unchanged canonical corpus, conflicting repeat rejected.");
 const alignmentFolder=process.env.DXT_ALIGNMENT_REVIEW;
 if(alignmentFolder){
  for(const row of manifest.plans){
   const review=JSON.parse(gunzipSync(await readFile(path.join(alignmentFolder,row.work+".alignment.json.gz"))));
   const draftBytes=await readFile(path.join(folder,row.work+".draft.json.gz"));
   assert.equal(review.draftSha256,createHash("sha256").update(draftBytes).digest("hex"));
   const aligned=await applyStructuralAlignmentReview(db,review);
   assert.deepEqual(await applyStructuralAlignmentReview(db,review),aligned);
   console.log(row.work,aligned.mapped,"mapped",aligned.variants,"explicit variants; exact repeat PASS");
   const wrong={...review,units:[{...review.units[0],bodySha256:"0".repeat(64)},...review.units.slice(1)]};
   await assert.rejects(()=>applyStructuralAlignmentReview(db,wrong),/Source wording/);
  }
  await db.exec("set role anon");
  assert.equal((await db.query("select count(*)::int n from scripture_edition_units")).rows[0].n,0);
  await db.exec("reset role");
  assert.equal((await db.query("select count(*)::int n from scripture_edition_collections where rights_reviewed or published_at is not null")).rows[0].n,0);
  console.log("Actual structural alignments applied and repeated; private-only; all rights/publication gates remain closed.");
 }
}finally{await db.close();}

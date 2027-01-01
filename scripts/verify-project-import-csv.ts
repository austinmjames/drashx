import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { previewProjectImport, requestedImportChapters, PROJECT_IMPORT_COLUMNS, PROJECT_IMPORT_MAX_BYTES, type ImportVerse } from "../lib/project-import-csv";
const catalog: ImportVerse[] = [{book:"Gen",chapter:1,verse:1,id:1},{book:"Gen",chapter:1,verse:2,id:2},{book:"Gen",chapter:1,verse:3,id:3},{book:"Matt",chapter:1,verse:1,id:4}];
const csv = (kind: keyof typeof PROJECT_IMPORT_COLUMNS, rows: string) => new TextEncoder().encode(PROJECT_IMPORT_COLUMNS[kind].join(",")+"\n"+rows);
const note = (rows: string) => previewProjectImport(csv("commentary",rows),"commentary","hebrew",catalog);
const tr = (rows: string) => previewProjectImport(csv("translation",rows),"translation","hebrew",catalog);
for(const kind of ["commentary","translation"] as const){
  const p=previewProjectImport(readFileSync(`docs/templates/${kind}-v1.csv`),kind,"hebrew",catalog);
  assert.equal(p.errors.length,0);assert.equal(p.rows.length,kind==="commentary"?3:2);
  assert.ok(p.rows[1].body.includes("\n"));
}
assert.equal(note('Gen,1,1,,,"אֵל, ""word""\r\nλόγος",lemma,,a').rows[0].body,'אֵל, "word"\nλόγος');
assert.equal(note('Gen,1,1,,,note,lemma,,a\nGen,1,1,,,second,note,,b').rows.length,2);
const titled=note('Gen,1,1,,  Title  ,body,note,,').rows[0];assert(titled.kind==="commentary");assert.equal(titled.title,"Title");
assert.equal(note('Gen,1,1,,,note,lemma,,a\nGen,1,1,,,duplicate,lemma,,a').errors[0].code,"duplicate_source");
assert.equal(note('Gen,1,1,3,title,body,callout,0,a').rows[0].kind,"commentary");
for(const bad of ['Gen,1,1,4,title,body,callout,0,a','Gen,1,2,1,title,body,note,,a','Gen,1,1,1,title,body,lemma,,a']) assert.equal(note(bad).errors[0].code,"range");
assert.equal(note('Gen,1,1,,,body,callout,,a').errors[0].code,"style");
assert.equal(note('Gen,1,1,,,body {{fn:1}},lemma,,a').errors[0].code,"body");
assert.equal(note('Gen,1,1,,,body,lemma,-1,a').errors[0].code,"sort_order");
assert.equal(note('Gen,1,1,,,body,lemma,,=HYPERLINK()').errors[0].code,"source_id");
assert.equal(note('gen,1,1,,,body,lemma,,a').errors[0].code,"reference");
assert.equal(note('Gen,1,0,,,body,lemma,,a').errors[0].code,"reference");
assert.equal(note('Gen,1,4,,,body,lemma,,a').errors[0].code,"reference");
assert.equal(note('Gen,1,1,,,"unterminated').errors[0].code,"csv");
assert.equal(note('Gen,1,1,,,un"quoted,lemma,,a').errors[0].code,"csv");
assert.equal(note('Gen,1,1,,,"body"x,lemma,,a').errors[0].code,"csv");
assert.equal(tr('Gen,1,1,test,en,a\nGen,1,1,test2,en,b').errors[0].code,"duplicate_verse");
assert.equal(tr('Gen,1,1,test,he,a').errors[0].code,"language");
assert.equal(tr('Gen,1,1,=1+1,en,a').rows[0].body,"=1+1"); // literal, never evaluated
assert.equal(tr('Gen,1,1,"one\ntwo",en,a\nGen,1,4,missing,en,b').errors[0].line,4);
assert.equal(previewProjectImport(new Uint8Array([255]),"translation","hebrew",catalog).errors[0].code,"csv");
assert.equal(previewProjectImport(new Uint8Array(PROJECT_IMPORT_MAX_BYTES+1),"translation","hebrew",catalog).errors[0].code,"csv");
assert.equal(previewProjectImport(new TextEncoder().encode('\ufeff'+PROJECT_IMPORT_COLUMNS.translation.join(',')+'\r\nGen,1,1,body,en,a'),"translation","hebrew",catalog).rows.length,1);
assert.equal(previewProjectImport(csv("translation",""),"commentary","hebrew",catalog).errors[0].code,"header");
assert.equal(previewProjectImport(csv("translation","Gen,1,1,body,en,a"),"translation","hebrew",[...catalog,{...catalog[0],id:5}]).errors[0].code,"reference");
const mapped = previewProjectImport(csv("translation","Gen,31,55,body,en,mapped"),"translation","english",[{book:"Gen",chapter:32,verse:1,id:77}]);
assert.equal(mapped.rows[0].verse.id,77);assert.equal(mapped.rows[0].sourceReference,"Gen 31:55");assert.deepEqual(requestedImportChapters(csv("translation","Gen,31,55,body,en,mapped"),"translation","english"),[{book:"Gen",chapter:32}]);
const noGaps = previewProjectImport(csv("commentary","Gen,1,1,3,,body,lemma,,range"),"commentary","hebrew",[catalog[0],catalog[2]]);
assert.equal(noGaps.errors[0].code,"range");
const oversizedRows = csv("translation",Array.from({length:10_001},(_,i)=>`Gen,1,1,body,en,a${i}`).join("\n"));
assert.equal(previewProjectImport(oversizedRows,"translation","hebrew",catalog).errors[0].code,"csv");
// Every import request that carries a sign-in uses the shared same-site check.
for(const route of ["preview","apply","undo"]){
  const source=readFileSync(`app/projects/[slug]/import/${route}/route.ts`,"utf8");
  assert.match(source,/if\(!sameOrigin\(request\)\)return reply\(\{error:"[^"]+"\},403\)/);
  assert(source.indexOf("sameOrigin(request)")<source.indexOf("await currentUser()"),route+" checks the site before reading the account");
}
console.log("Project import CSV templates and read-only validation passed.");

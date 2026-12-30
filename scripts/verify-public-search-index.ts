import assert from "node:assert/strict";
import path from "node:path";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { publicBooks, publicSearchVerseAtOrdinal, searchPublicVersePage } from "../lib/scripture";
import { decodeEnglishSearchIndex, englishSearchIndexPath, searchIndexedEnglishPage } from "../lib/public-scripture-search-index";
import { normalizeScriptureQuery, type ScriptureSearchFilter } from "../lib/scripture-search";

// Construct from committed catalog/current texts; no DB, user data or private queries.
const catalogDigest = createHash("sha256").update(readFileSync(path.join(process.cwd(),"data/texts/catalog.json"))).digest("hex");
const rows = publicBooks().map(book => [book.slug,Array.from({length:book.verses},(_,i)=>{
  const verse=publicSearchVerseAtOrdinal(book,i);
  assert(verse);return normalizeScriptureQuery(`${verse.original} ${verse.translation}`.trim());
})]);
const manifest = {version:1,catalogSha256:catalogDigest,commit:null,rows};
// If the build-generated artifact is present, verify every normalized source string,
// not just the representative search cases.
if (existsSync(englishSearchIndexPath)) {
  const generated: unknown = JSON.parse(gunzipSync(readFileSync(englishSearchIndexPath)).toString("utf8"));
  const actual = decodeEnglishSearchIndex(generated,catalogDigest,process.env.VERCEL_GIT_COMMIT_SHA ?? null);
  assert(actual,"generated index must match this catalog/build");
  assert.deepEqual(actual,rows);
}
const index = decodeEnglishSearchIndex(manifest,catalogDigest,null);
assert(index);
assert.equal(decodeEnglishSearchIndex({...manifest,version:2},catalogDigest,null),null);
assert.equal(decodeEnglishSearchIndex(manifest,"different",null),null);
assert.equal(decodeEnglishSearchIndex(manifest,catalogDigest,"different"),null);
assert.equal(decodeEnglishSearchIndex({...manifest,rows:rows.slice(1)},catalogDigest,null),null);
assert.equal(decodeEnglishSearchIndex({...manifest,rows:[["unexpected",rows[0][1]],...rows.slice(1)]},catalogDigest,null),null);
assert.equal(decodeEnglishSearchIndex({...manifest,rows:[[rows[0][0],[]],...rows.slice(1)]},catalogDigest,null),null);
for (const [query,page] of [["mercy",1],["mercy",2],["God",1],["God",2000],["xxzzqqnotfound",1],["the beginning",1]] as const) {
  const filter:ScriptureSearchFilter={corpus:"all",book:"",page};
  assert.deepEqual(searchIndexedEnglishPage(query,filter,index),searchPublicVersePage(query,filter));
}
assert.equal(searchIndexedEnglishPage("בראשית",{corpus:"all",book:"",page:1},index),null);
assert.equal(searchIndexedEnglishPage("λόγος",{corpus:"all",book:"",page:1},index),null);
assert.equal(searchIndexedEnglishPage("الله",{corpus:"all",book:"",page:1},index),null);
assert.equal(searchIndexedEnglishPage("God",{corpus:"tanakh",book:"genesis",page:1},index),null);
assert.equal(searchIndexedEnglishPage("a",{corpus:"all",book:"",page:1},index),null);
const bad = index.map((row,i) => i===0 ? [row[0],row[1].map((text,j)=>j===0?"wrong match mercy":text)] as const : row);
assert.equal(searchIndexedEnglishPage("mercy",{corpus:"all",book:"",page:1},bad),null);
console.log("Public English search index parity, malformed manifest and stale result fallback passed.");

import assert from "node:assert/strict";
import { prepareConcordanceSearch, searchPreparedConcordance, type ConcordanceLexeme } from "../lib/strong-concordance-search";
import {readLexemeCatalog,readFormCatalog} from "../lib/read-concordance-catalog";
const lexemes=readLexemeCatalog(),he=readFormCatalog("he"),grc=readFormCatalog("grc");

assert.equal(lexemes.sources[0].sha256,"b2dfe6c061f4adfa01fa4743667b764aab5d718adfd0a6e705d49ffd1efbd94b");
assert.equal(lexemes.sources[1].sha256,"39c6cb8053ef0adeffac7bbec1d1bc4f96c69424f8e6668f19b4244d3f234639");
assert.equal(he.source.license,"CC BY 4.0");
assert.match(grc.source.license,/^CC BY-SA 3.0/);
type FormRows=[string,string,string[]][];
const key=(id:string,lemma:string)=>id+"\u0000"+lemma;
const forms=new Map<string,string[]>();
for(const [language,rows] of [["H",he.forms as FormRows],["G",grc.forms as FormRows]] as const){
  for(const [id,lemma,list] of rows){
    assert(id.startsWith(language));assert(lemma.trim());assert(list.length>0);
    assert.equal(new Set(list).size,list.length);
    forms.set(key(id,lemma),list);
  }
}
const entries=lexemes.entries as Omit<ConcordanceLexeme,"forms">[];
assert.equal(entries.length,14084);
assert.equal(entries.filter(e=>e.language==="he").length,8674);
assert.equal(entries.filter(e=>e.language==="grc").length,5410);
const index=prepareConcordanceSearch(entries.map(entry=>({...entry,forms:forms.get(key(entry.id,entry.lemma))??[]})));
assert.equal(index.length,entries.length);
const find=(q:string)=>searchPreparedConcordance(index,q);
const match=(q:string,id:string)=>{const row=find(q).find(r=>r.entry.id===id);assert(row,q+" should return "+id);return row;};
assert.equal(match("H 07225","H7225").reason,"number");
assert.equal(match("G2424","G2424").reason,"number");
assert.equal(match("beginning","H7225").reason,"exact meaning");
assert.equal(match("beginning","G746").reason,"phrase");
assert.equal(match("reshit","H7225").reason,"transliteration");
assert.equal(match("rêʼshîyth","H7225").reason,"transliteration");
assert.equal(match("בראשית","H7225").reason,"form");
assert.equal(match("בְּרֵאשִׁית","H7225").reason,"form");
assert.equal(match("Ἰησοῦ","G2424").reason,"form");
assert.equal(match("ιησου","G2424").reason,"form");
assert.equal(match("iesous","G2424").reason,"transliteration");
assert.equal(find("H999999").length,0);
assert.equal(find("zzzzzznomatch").length,0);
assert(find("love").length<=20);
assert(searchPreparedConcordance(index,"beginning","grc").every(item=>item.entry.id.startsWith("G")));
assert(match("H7225","H7225").entry.definition);
console.log("Pinned concordance dictionary, real attested forms, source and derived romanization, license separation, bounded ranking and language parity PASS");

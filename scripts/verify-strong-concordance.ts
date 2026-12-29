import assert from "node:assert/strict";
import { normalizeStrongId, strongIdsForLanguage, strongConcordanceHref, lookupStrongGloss } from "../lib/strongs-lookup";
assert.equal(normalizeStrongId(" g0002424 "), "G2424");
assert.equal(normalizeStrongId("H0000"), null);
assert.equal(normalizeStrongId("H1000000"), null);
assert.equal(strongConcordanceHref("g0002424"), "/search/concordance?id=G2424");
assert.equal(strongConcordanceHref("H1/G1"), null);
assert.deepEqual(strongIdsForLanguage("H0001 · H2 · H1 · G3", "he"), ["H1", "H2"]);
assert.deepEqual(strongIdsForLanguage("G001 · H1", "grc"), ["G1"]);
const lexicon=new Map([["H1",{gloss:"Recorded"}],["H2",{gloss:null}]]);
assert.equal(lookupStrongGloss(lexicon,"H0001"),"Recorded");
assert.equal(lookupStrongGloss(lexicon,"H2"),null);
assert.equal(lookupStrongGloss(lexicon,"H3"),null);
console.log("Strong’s exact ID normalization, corpus prefixes, compound separation and measured lexical lookup PASS");

import {createStrongLexiconSearch} from "../lib/strongs-lexical-ranking";
import {normalizeStrongTextQuery,type StrongLexicalRecord,type StrongLexicalForm} from "../lib/strongs-search-normalization";
import heRecords from "../data/strongs-search-he.json";
import grcRecords from "../data/strongs-search-grc.json";
import heForms from "../data/strongs-search-forms-he.json";
import grcForms from "../data/strongs-search-forms-grc.json";
const search=createStrongLexiconSearch(
 {he:heRecords as unknown as StrongLexicalRecord[],grc:grcRecords as unknown as StrongLexicalRecord[]},
 {he:heForms as unknown as StrongLexicalForm[],grc:grcForms as unknown as StrongLexicalForm[]});
assert.equal(normalizeStrongId("H  007225"),"H7225");
assert.equal(normalizeStrongId("G\t02424"),"G2424");
for(const q of ["H0","G0000","H 7225","",null,"\x00word","x".repeat(81)])assert.equal(normalizeStrongTextQuery(q),null);
for(const [q,id,kind] of [
 ["רֵאשִׁית","H7225","lemma"],["ראשית","H7225","lemma"],["בראשית","H7225","form"],
 ["reshit","H7225","transliteration"],["bereshit","H7225","form"],["λόγος","G3056","lemma"],
 ["λογου","G3056","form"],["LOGOS","G3056","transliteration"],["logou","G3056","form"],
 ["faith","G4102","definition"],["ἀγάπη","G26","lemma"]
] as const){const item=search(q)?.matches[0];assert.equal(item?.id,id,q);assert.equal(item?.matchedBy,kind,q);}
assert(search("beginning")?.matches.some(x=>x.id==="H7225"),"usage search reaches H7225");
assert.equal(search("xyzzyqzx")?.total,0);
for(const q of ["love","faith","father","beginning","ר","λογ","a"]){
 const r=search(q)!;assert(r.matches.length<=30);assert(r.total>=r.matches.length);assert.equal(new Set(r.matches.map(x=>x.id)).size,r.matches.length);
 assert(r.matches.every(x=>x.lemma&&x.gloss&&normalizeStrongId(x.id)===x.id));
 if(/[\p{Script=Hebrew}]/u.test(q))assert(r.matches.every(x=>x.language==="he"));
 if(/[\p{Script=Greek}]/u.test(q))assert(r.matches.every(x=>x.language==="grc"));
}
assert.equal(new Set(heRecords.map(x=>x[0])).size,8673);
assert.equal(new Set(grcRecords.map(x=>x[0])).size,5408);
assert.equal(heForms.length,46176);assert.equal(grcForms.length,16697);
console.log("Strong's local lexical search: native forms, transliteration, definitions/usage, corpus isolation, full IDs and result bounds PASS");

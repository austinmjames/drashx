// Reproduce offline from the existing credited sources, pinned by commit/hash.
// Usage: node --import tsx scripts/build-strongs-search-index.ts <source-dir>
import {readFileSync,writeFileSync,readdirSync} from "node:fs";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import path from "node:path";
import {parseDodsonEntries,parseDodsonXml,parseHebrewStrongXml} from "./lexicon-sources";
import {TANAKH_BOOKS,NT_BOOKS} from "./catalog";
import {parseOshbReadings} from "./parse-sources";
import {parseMorphgntLines,tokensFromGreek,tokensFromHebrew} from "./token-draft";
import {normalizeStrongId} from "../lib/strongs-lookup";
import {foldStrongNative,foldStrongLatin,type StrongLexicalRecord,type StrongLexicalForm} from "../lib/strongs-search-normalization";
import {transliterate} from "../lib/transliterate";
import type {BookFile} from "./text-types";

const root=process.argv[2];
if(!root)throw new Error("Supply the verified source directory");
const sha=(file:string)=>createHash("sha256").update(readFileSync(file)).digest("hex");
const hex=(dir:string)=>execFileSync("git",["-C",dir,"rev-parse","HEAD"],{encoding:"utf8"}).trim();
const expect=(actual:string,expected:string,label:string)=>{if(actual!==expected)throw Error(label+" changed: "+actual);};
const hebFile=path.join(root,"lexicon.xml"),greekFile=path.join(root,"dodson/dodson.xml");
expect(sha(hebFile),"b2dfe6c061f4adfa01fa4743667b764aab5d718adfd0a6e705d49ffd1efbd94b","Hebrew lexicon");
expect(sha(greekFile),"39c6cb8053ef0adeffac7bbec1d1bc4f96c69424f8e6668f19b4244d3f234639","Dodson");
expect(hex(path.join(root,"dodson")),"74f70358d4acfaf2f980bf2feb58ab7115cbbcbc","Dodson commit");
expect(hex(path.join(root,"morphhb")),"db6c5c9b46b8f39346f10915ddb1a70dcd429901","OSHB commit");
expect(hex(path.join(root,"sblgnt")),"aaed91e57c8e4a8dc9a2383e129ca5e75fe6393d","MorphGNT commit");
const heb=parseHebrewStrongXml(readFileSync(hebFile,"utf8"));
const greekXml=readFileSync(greekFile,"utf8");
const greek=parseDodsonXml(greekXml);
const records:Record<"he"|"grc",StrongLexicalRecord[]>={he:[],grc:[]};
for(const r of heb.values()){
 const id=normalizeStrongId(r.id);
 if(id&&r.lemma&&r.gloss)records.he.push([id,r.lemma,r.gloss,transliterate(r.lemma,"he"),r.transliteration??"",r.usage&&r.usage!==r.gloss?r.usage:""]);
}
for(const r of parseDodsonEntries(greekXml)){
 const id=normalizeStrongId(r.id);
 if(id&&r.lemma&&r.gloss)records.grc.push([id,r.lemma,r.gloss,transliterate(r.lemma,"grc"),"",r.definition!==r.gloss?r.definition:""]);
}
const valid={he:new Set(records.he.map(x=>x[0])),grc:new Set(records.grc.map(x=>x[0]))};
if(valid.he.size<8000||valid.grc.size<5000)throw Error("Unexpected lexical coverage");
const forms={he:new Map<string,Set<string>>(),grc:new Map<string,Set<string>>()};
const seen={he:0,grc:0};
function add(lang:"he"|"grc",surface:string,idRaw:string|null){
 const id=normalizeStrongId(idRaw);
 if(!id||!valid[lang].has(id))return; // skip unknown IDs and compound tokens rather than guess
 const native=foldStrongNative(surface),roman=foldStrongLatin(transliterate(surface,lang));
 if(!native||!roman||native.length>100||roman.length>100)return;
 const k=native+"\t"+roman;
 const list=forms[lang].get(k)??new Set<string>();list.add(id);forms[lang].set(k,list);seen[lang]++;
}
for(const book of TANAKH_BOOKS){
 const src=parseOshbReadings(readFileSync(path.join(root,"morphhb/wlc",book.morphhb+".xml"),"utf8"),book.osis);
 const file=JSON.parse(readFileSync(path.join("data/texts/tanakh",book.slug+".json"),"utf8")) as BookFile;
 for(const verse of file.verses){
  const rows=src.get(verse.chapter+"."+verse.number);
  if(!rows)continue;
  const tokens=tokensFromHebrew(verse.original,rows,heb).tokens;
  for(const t of tokens)add("he",t.surface,t.lexiconId);
 }
}
const morphology=readdirSync(path.join(root,"sblgnt")).filter(x=>/^\d+-.*-morphgnt\.txt$/.test(x)).sort();
if(morphology.length!==NT_BOOKS.length)throw Error("Unexpected MorphGNT book count");
for(const [i,book] of NT_BOOKS.entries()){
 const src=parseMorphgntLines(readFileSync(path.join(root,"sblgnt",morphology[i]),"utf8"));
 const file=JSON.parse(readFileSync(path.join("data/texts/nt",book.slug+".json"),"utf8")) as BookFile;
 for(const verse of file.verses){
  const rows=src.get(verse.chapter+"."+verse.number);
  if(!rows||verse.omittedInBase)continue;
  const tokens=tokensFromGreek(verse.original,rows,greek).tokens;
  for(const t of tokens)add("grc",t.surface,t.lexiconId);
 }
}
const byId=(a:string,b:string)=>Number(a.slice(1))-Number(b.slice(1));
const lexical=(a:string,b:string)=>a<b?-1:a>b?1:0;
for(const lang of ["he","grc"] as const){
 const entries=[...new Map(records[lang].map(r=>[JSON.stringify(r),r])).values()].sort((a,b)=>byId(a[0],b[0])||lexical(a[1],b[1])||lexical(a[2],b[2]));
 const values:StrongLexicalForm[]=[...forms[lang]].sort(([a],[b])=>lexical(a,b)).map(([key,ids])=>{const [native,roman]=key.split("\t");return [native,roman,[...ids].sort(byId)];});
 if(values.length<10000||seen[lang]<100000)throw Error("Unexpected attested-form coverage: "+lang+" "+values.length);
 // Keep the CC BY-SA morphology-derived data distinct from lexicon records.
 writeFileSync("data/strongs-search-"+lang+".json",JSON.stringify(entries)+"\n");
 writeFileSync("data/strongs-search-forms-"+lang+".json",JSON.stringify(values)+"\n");
 console.log(lang,entries.length,valid[lang].size,"IDs;",values.length,"attested form keys;",seen[lang],"aligned tokens");
}

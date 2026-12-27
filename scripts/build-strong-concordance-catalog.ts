// Offline, reproducible #173 catalog. No DB access, no network, no text imports.
// Usage: node --import tsx scripts/build-strong-concordance-catalog.ts <hebrew.xml> <dodson.xml> <morphhb checkout> <morphgnt checkout> [output dir]
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import path from "node:path";
import { XMLParser } from "fast-xml-parser";
import { TANAKH_BOOKS, NT_BOOKS } from "./catalog";
import { parseHebrewStrongXml, parseDodsonXml, foldGreek } from "./lexicon-sources";
import { parseOshbReadings } from "./parse-sources";
import { parseMorphgntLines, tokensFromGreek, tokensFromHebrew } from "./token-draft";
import { normalizeStrongId, strongIdsForLanguage } from "../lib/strongs-lookup";
import { transliterate } from "../lib/transliterate";
import { normalizeConcordanceSpelling, type ConcordanceLexeme } from "../lib/strong-concordance-search";
import type { BookFile } from "./text-types";

const [hebrewFile, greekFile, morphhbDir, morphgntDir, output = "data/concordance"] = process.argv.slice(2);
if (!hebrewFile || !greekFile || !morphhbDir || !morphgntDir) throw new Error("Expected four pinned source inputs and optional output directory");
const sha = (s: Buffer | string) => createHash("sha256").update(s).digest("hex");
const sources = {
  hebrew: { repo: "https://github.com/openscriptures/HebrewLexicon", archive: "d6a76a5ba070587e3891e9bf3805571f9881e281:lexicon.xml", sha256: "b2dfe6c061f4adfa01fa4743667b764aab5d718adfd0a6e705d49ffd1efbd94b", license: "CC BY 4.0", credit: "Open Scriptures Hebrew Bible Project; Strong's underlying dictionary public domain" },
  greek: { repo: "https://github.com/biblicalhumanities/Dodson-Greek-Lexicon", commit: "74f70358d4acfaf2f980bf2feb58ab7115cbbcbc", sha256: "39c6cb8053ef0adeffac7bbec1d1bc4f96c69424f8e6668f19b4244d3f234639", license: "CC0 1.0", credit: "John Jeffrey Dodson's public-domain Greek lexicon, Biblical Humanities XML conversion" },
  heForms: { repo: "https://github.com/openscriptures/morphhb", commit: "db6c5c9b46b8f39346f10915ddb1a70dcd429901", license: "CC BY 4.0", credit: "Original work of the Open Scriptures Hebrew Bible available at https://github.com/openscriptures/morphhb" },
  grcForms: { repo: "https://github.com/morphgnt/sblgnt", commit: "a2afca0e96e367fb2ca113395bae978115942dfb", version: "6.12", license: "CC BY-SA 3.0 (derived parsing and lemmatization; SBLGNT text CC BY 4.0)", credit: "Tauber, J. K., ed. (2017), MorphGNT: SBLGNT Edition 6.12, DOI 10.5281/zenodo.376200; SBLGNT text © 2010 Society of Biblical Literature and Logos Bible Software" },
} as const;
function pinnedXml(file: string, expected: string) {
  const bytes = readFileSync(file);
  if (sha(bytes) !== expected) throw new Error("Source hash does not match " + file);
  return bytes.toString("utf8");
}
function pinnedCheckout(dir: string, expected: string) {
  const head = execFileSync("git", ["-C", dir, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  if (head !== expected || execFileSync("git", ["-C", dir, "status", "--porcelain", "--untracked-files=no"], { encoding: "utf8" }).trim()) throw new Error("Source checkout is not clean and pinned: " + dir);
}
const hebrewXml = pinnedXml(hebrewFile, sources.hebrew.sha256);
const greekXml = pinnedXml(greekFile, sources.greek.sha256);
pinnedCheckout(morphhbDir, sources.heForms.commit);
pinnedCheckout(morphgntDir, sources.grcForms.commit);
const heLexicon = parseHebrewStrongXml(hebrewXml);
const grcLexicon = parseDodsonXml(greekXml);
const shortLabels = JSON.parse(readFileSync("data/interlinear-hebrew-labels.json", "utf8")) as Record<string, string>;

type XmlNode = Record<string, unknown>;
const parser = new XMLParser({preserveOrder:true,ignoreAttributes:false,attributeNamePrefix:"@_",textNodeName:"#text",trimValues:false,parseTagValue:false,parseAttributeValue:false,removeNSPrefix:true});
const nodes = (v: unknown): XmlNode[] => Array.isArray(v) ? v.filter(x => x && typeof x === "object") : [];
function attr(n: XmlNode, name: string) {
  const a = n[":@"] as Record<string, unknown> | undefined;
  return typeof a?.["@_" + name] === "string" ? a["@_" + name] as string : null;
}
function flatten(v: unknown): string {
  if (typeof v === "string") return v;
  return nodes(v).map(n => Object.entries(n).filter(([k]) => k !== ":@").map(([,x]) => flatten(x)).join("")).join("");
}
const clean = (s: string) => s.replace(/\s+/g, " ").trim() || null;
function entries(xml: string) {
  const out: XmlNode[] = [];
  function visit(items: XmlNode[]) {
    for (const node of items) {
      if ("entry" in node) out.push(node);
      else for (const [k,v] of Object.entries(node)) if (k !== ":@") visit(nodes(v));
    }
  }
  visit(nodes(parser.parse(xml)));
  return out;
}
function section(entry: XmlNode, tag: string, role?: string) {
  const node = nodes(entry.entry).find(n => tag in n && (!role || attr(n,"role")===role));
  return node ? clean(flatten(node[tag])) : null;
}
const lexemes: ConcordanceLexeme[] = [];
for (const entry of entries(hebrewXml)) {
  const id = normalizeStrongId(attr(entry,"id"));
  const data = id ? heLexicon.get(id) : null;
  if (!id?.startsWith("H") || !data?.lemma) continue;
  const word = nodes(entry.entry).find(n => "w" in n);
  const sourceRoman = word ? attr(word,"xlit") : null;
  const derived = transliterate(data.lemma,"he");
  const definition = section(entry,"meaning") ?? data.gloss;
  const usage = section(entry,"usage");
  // The reader's existing reviewed short label is separate from the exact longer source wording.
  lexemes.push({id,language:"he",lemma:data.lemma,transliteration:sourceRoman ?? (derived || null),transliterationAliases:derived ? [derived] : [],gloss:shortLabels[id] ?? data.gloss,definition:[definition,usage && usage!==definition ? "Usage: "+usage : null].filter(Boolean).join(" ") || null,forms:[]});
}
for (const entry of entries(greekXml)) {
  const label = attr(entry,"n")?.split("|").map(s => s.trim());
  const id = label?.[1] ? normalizeStrongId("G"+label[1]) : null, lemma = label?.[0];
  if (!id?.startsWith("G") || !lemma) continue;
  const brief=section(entry,"def","brief"), full=section(entry,"def","full");
  if (!brief && !full) continue;
  lexemes.push({id,language:"grc",lemma:lemma.normalize("NFC"),transliteration:transliterate(lemma,"grc")||null,gloss:brief??full,definition:full,forms:[]});
}
const compare = (a: string,b: string) => a < b ? -1 : a > b ? 1 : 0;
lexemes.sort((a,b)=>compare(a.language,b.language)||Number(a.id.slice(1))-Number(b.id.slice(1))||compare(a.lemma,b.lemma));
const byId = new Map<string,ConcordanceLexeme[]>();
for (const entry of lexemes) {
  const same = byId.get(entry.id)??[];
  same.push(entry);
  byId.set(entry.id,same);
}
const key = (entry: ConcordanceLexeme) => entry.id+"\u0000"+entry.lemma;
const formSets = new Map<string,Set<string>>();

const counts = {books:0,verses:0,tokens:0,mapped:0,ambiguous:0};
function indexToken(token: {lexiconId:string|null;lemma:string|null;surface:string}, language: "he"|"grc") {
  counts.tokens++;
  const ids=strongIdsForLanguage(token.lexiconId,language);
  // Compound lexical tokens are not misrepresented as an inflected form of either separate entry.
  if (ids.length!==1) { if(ids.length>1) counts.ambiguous++; return; }
  const entries=byId.get(ids[0])??[];
  const matching=language==="grc" ? entries.filter(e=>token.lemma&&foldGreek(e.lemma)===foldGreek(token.lemma)) : entries;
  if (matching.length!==1) { if(matching.length>1) counts.ambiguous++; return; }
  const entry=matching[0], form=normalizeConcordanceSpelling(token.surface);
  if(!form||form.length>100)return;
  const forms=formSets.get(key(entry))??new Set<string>();
  forms.add(form);formSets.set(key(entry),forms);counts.mapped++;
}
for (const book of [...TANAKH_BOOKS,...NT_BOOKS]) {
  const he=!!book.morphhb;
  const file=JSON.parse(readFileSync(path.join("data/texts",he?"tanakh":"nt",book.slug+".json"),"utf8")) as BookFile;
  const bookIndex=NT_BOOKS.findIndex(b=>b.osis===book.osis);
  const greekFileName=he?null:String(61+bookIndex)+"-"+["Mt","Mk","Lk","Jn","Ac","Ro","1Co","2Co","Ga","Eph","Php","Col","1Th","2Th","1Ti","2Ti","Tit","Phm","Heb","Jas","1Pe","2Pe","1Jn","2Jn","3Jn","Jud","Re"][bookIndex]+"-morphgnt.txt";
  const readings=he?parseOshbReadings(readFileSync(path.join(morphhbDir,"wlc",book.morphhb+".xml"),"utf8"),book.osis):null;
  const greekRows=greekFileName?parseMorphgntLines(readFileSync(path.join(morphgntDir,greekFileName),"utf8")):null;
  for (const verse of file.verses) {
    if(!verse.original.trim())continue;
    counts.verses++;
    const address=verse.chapter+"."+verse.number;
    const build=he?tokensFromHebrew(verse.original,readings?.get(address)??[],heLexicon):tokensFromGreek(verse.original,greekRows?.get(address)??[],grcLexicon);
    for(const token of build.tokens)indexToken(token,he?"he":"grc");
  }
  counts.books++;
}
mkdirSync(output,{recursive:true});
const files:Record<string,{bytes:number;rawBytes:number;sha256:string;rawSha256:string}>={};
function write(name:string,bundle:unknown) {
  const json=JSON.stringify(bundle)+"\n",compressed=gzipSync(json,{level:9});
  const filename=name+".gz";
  writeFileSync(path.join(output,filename),compressed);
  files[filename]={bytes:compressed.length,rawBytes:Buffer.byteLength(json),sha256:sha(compressed),rawSha256:sha(json)};
  console.log(filename,JSON.stringify(files[filename]));
}
// Separate datasets preserve the provenance and share-alike terms of the derived form mappings.
write("lexemes.json",{sources:[sources.hebrew,sources.greek],entries:lexemes.map(({forms,...entry})=>{void forms;return entry;})});
for(const language of ["he","grc"] as const){
  const forms=lexemes.filter(e=>e.language===language).flatMap(e=>{const found=formSets.get(key(e));return found?.size?[[e.id,e.lemma,[...found].sort(compare)]]:[]});
  write("forms-"+language+".json",{source:language==="he"?sources.heForms:sources.grcForms,derived:"Accent/vowel-insensitive forms aligned to DrashX native reading text; compound or ambiguous lexical mappings omitted.",forms});
}
writeFileSync(path.join(output,"manifest.json"),JSON.stringify({schemaVersion:1,files},null,2)+"\n");
console.log(JSON.stringify({lexemes:lexemes.length,hebrew:lexemes.filter(e=>e.language==="he").length,greek:lexemes.filter(e=>e.language==="grc").length,keysWithForms:formSets.size,...counts}));

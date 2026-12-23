/** Deterministic offline extraction of pinned CC BY data. Raw sources stay
 * outside the repository (STEP requests redistribution of adapted data,
 * not a second raw copy). No network calls or database writes. */
import {createHash} from "node:crypto";
import {readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {gzipSync} from "node:zlib";
import {canonicalVerseAddresses} from "../lib/verse-numbering";
import {catalogText,validatePeoplePlaces} from "../lib/research-catalog-metadata";
import type {BookFile,TextCatalog} from "./text-types";
import type {EntityKind,EntityReference,EntityForm,ResearchCatalog,ResearchEntity,ResearchSource,PlaceGeography,PlaceLocation} from "../lib/research-entities";

const STEP="5de0a47f35f0fc13dfe1430d104e5db8a4285f9c",GEO="7eb18a5ee62f27b9b93bd6689ea272d76dd23b8f";
const expected={tipnr:"d595b9163d32a400bb0ef96b27a6de58335a63da840b82531fe9f5e1d16a318c",ancient:"b8187aa4737e8517ccc090f765d2be11da4c548cd2a59d3cdcb62e952cb8c0f2",modern:"da731f6e110bac4ea66a9f037a0a31cfb11c4f1efc1206aa9e109092b2c60087",source:"b93709cfd947430a3befe3a02a82787ef589c3223c903f4f234adaa46727856a"};
const step:ResearchSource={title:"STEPBible TIPNR — Translators Individualised Proper Names",version:STEP,attribution:"Data created by STEPBible.org based on work at Tyndale House Cambridge",license:"CC BY 4.0",url:"https://github.com/STEPBible/STEPBible-Data/blob/"+STEP+"/Proper%20Nouns/TIPNR%20-%20Translators%20Individualised%20Proper%20Names%20with%20all%20References%20-%20STEPBible.org%20CC%20BY.txt",rightsEvidence:"Pinned file opening license notice explicitly permits adaptation under CC BY 4.0 with attribution and changes disclosed. Private-marked tail excluded.",sha256:expected.tipnr};
const geography:ResearchSource={title:"OpenBible.info Bible Geocoding Data",version:GEO,attribution:"OpenBible.info Bible Geocoding Data",license:"CC BY 4.0",url:"https://github.com/openbibleinfo/Bible-Geocoding-Data/tree/"+GEO,rightsEvidence:"Pinned readme license; only structured ancient place crosswalk and modern coordinate-source records used. OSM and media excluded.",sha256:expected.ancient};
const coordinates:ResearchSource={title:"Wikidata structured coordinates, as cited by OpenBible.info",version:GEO+" (OpenBible snapshot)",attribution:"Wikidata contributors via OpenBible.info",license:"CC0 1.0; OpenBible adaptation CC BY 4.0",url:"https://www.wikidata.org/wiki/Wikidata:Licensing",rightsEvidence:"Wikidata structured data is CC0; retain only modern coordinates explicitly attributed to Wikidata source ID, exact resolution match, no OSM geometry.",sha256:expected.modern};
const sourceDir=process.argv[2];if(!sourceDir)throw Error("Usage: tsx scripts/import-research-entities.ts /path/to/pinned-source-files");
const sha=(bytes:Buffer|string)=>createHash("sha256").update(bytes).digest("hex");
function file(name:string,hash:string){const bytes=readFileSync(join(sourceDir,name));if(sha(bytes)!==hash)throw Error("Pinned source hash mismatch: "+name);return bytes.toString("utf8");}
const raw=file("tipnr.txt",expected.tipnr);
if(!raw.slice(0,8000).includes("Data created by www.STEPBible.org based on work at Tyndale House Cambridge (CC BY 4.0)"))throw Error("Missing source license notice");
const boundary=raw.indexOf("1 = below this, is PRIVATE");if(boundary<0)throw Error("Missing source private-tail boundary");
const ancient=file("ancient.jsonl",expected.ancient),modern=file("modern.jsonl",expected.modern),sources=file("geo-source.jsonl",expected.source);
const sourcesRows=sources.trim().split(/\r?\n/).map(line=>JSON.parse(line));
if(!sourcesRows.some((row)=>row.id==="s3b25cf"&&row.friendly_id==="tipnr")||!sourcesRows.some(row=>row.id==="s7cc8b2"&&row.friendly_id==="wikidata"))throw Error("Source crosswalk IDs changed");
const catalog=JSON.parse(readFileSync("data/texts/catalog.json","utf8")) as TextCatalog;
const byOsis=new Map(catalog.books.map(book=>[book.osis,book]));
const canon=new Map<string,boolean>();
for(const book of catalog.books){
 const data=JSON.parse(readFileSync("data/texts/"+book.work+"/"+book.slug+".json","utf8")) as BookFile;
 for(const verse of data.verses)canon.set(verse.osisId,!verse.omittedInBase);
}
// TIPNR uses USFM-style English reference abbreviations (not DrashX OSIS).
const aliases:Record<string,string>={Exo:"Exod",Deu:"Deut",Jos:"Josh",Jdg:"Judg",Rut:"Ruth","1Sa":"1Sam","2Sa":"2Sam","1Ki":"1Kgs","2Ki":"2Kgs","1Ch":"1Chr","2Ch":"2Chr",Ezr:"Ezra",Est:"Esth",Psa:"Ps",Pro:"Prov",Ecc:"Eccl",Sng:"Song",Ezk:"Ezek",Jol:"Joel",Amo:"Amos",Oba:"Obad",Jon:"Jonah",Nam:"Nah",Zep:"Zeph",Zec:"Zech",Mat:"Matt",Mrk:"Mark",Luk:"Luke",Jhn:"John",Act:"Acts","1Co":"1Cor","2Co":"2Cor",Php:"Phil","1Th":"1Thess","2Th":"2Thess","1Ti":"1Tim","2Ti":"2Tim",Tit:"Titus",Phm:"Phlm","1Pe":"1Pet","2Pe":"2Pet","1Jn":"1John","2Jn":"2John","3Jn":"3John",Jud:"Jude"};
function parseRef(input:string){
 const match=/^([1-3]?[A-Za-z]{2,6})\.(\d{1,3})\.(\d{1,3})([a-z])?$/.exec(input);
 if(!match)return null;
 const osis=aliases[match[1]]??match[1];
 if(!byOsis.has(osis))return null;
 return {osis,chapter:Number(match[2]),verse:Number(match[3]),suffix:match[4]??""};
}
function canonicalRef(source:string):EntityReference|null{
 const parsed=parseRef(source);if(!parsed||!parsed.chapter)return null;
 const addresses=canonicalVerseAddresses("english",parsed.osis,parsed);
 if(addresses.length!==1)return null;
 const a=addresses[0],id=`${parsed.osis}.${a.chapter}.${a.verse}`;
 return canon.get(id)===true?[source,id]:null;
}
function crosswalkKey(raw:string){
 const match=/^(.+?)@([1-3]?[A-Za-z]{2,6}\.\d{1,3}\.\d{1,3}[a-z]?)(?:-[1-3]?[A-Za-z]{2,6})?$/.exec(raw);
 if(!match)return null;const ref=parseRef(match[2]);if(!ref)return null;
 return match[1].normalize("NFC")+"@"+ref.osis+"."+ref.chapter+"."+ref.verse+ref.suffix;
}
type GeoModern={id:string;friendly_id:string;lonlat:string;coordinates_source?:{id?:string;source_id?:string;type?:string}};
type GeoAncient={id:string;friendly_id:string;url_slug:string;linked_data?:Record<string,{id?:string}>;modern_associations?:Record<string,{score?:number;name?:string}>;identifications?:{id?:string;id_source?:string;resolutions?:{lonlat?:string;lonlat_type?:string;modern_basis_id?:string}[]}[]};
const modernById=new Map<string,GeoModern>();
for(const line of modern.trim().split(/\r?\n/)){const value=JSON.parse(line) as GeoModern;modernById.set(value.id,value);}
const geoByCrosswalk=new Map<string,GeoAncient[]>();
for(const line of ancient.trim().split(/\r?\n/)){
 const value=JSON.parse(line) as GeoAncient,sourceId=value.linked_data?.s3b25cf?.id;
 if(typeof sourceId!=="string")continue;
 const key=crosswalkKey(sourceId);if(key)geoByCrosswalk.set(key,[...(geoByCrosswalk.get(key)??[]),value]);
}
function coords(raw:string|undefined):[number,number]|null{
 const m=/^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(raw??"");if(!m)return null;
 const longitude=Number(m[1]),latitude=Number(m[2]);
 return Number.isFinite(longitude)&&Number.isFinite(latitude)&&Math.abs(longitude)<=180&&Math.abs(latitude)<=90?[longitude,latitude]:null;
}
function geographyFor(value:GeoAncient):PlaceGeography|null{
 if(!/^a[0-9a-f]{6,12}$/.test(value.id)||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value.url_slug)||!catalogText(value.friendly_id,200))return null;
 const points:PlaceLocation[]=[],seen=new Set<string>(),associations=value.modern_associations??{};
 for(const identification of value.identifications??[])for(const resolution of identification.resolutions??[]){
  const id=resolution.modern_basis_id;if(!id||seen.has(id)||resolution.lonlat_type!=="point"||!/^m[a-f0-9]{6,12}$/.test(id))continue;
  const modern=modernById.get(id),source=modern?.coordinates_source;
  if(!modern||source?.type!=="wikidata"||source.source_id!=="s7cc8b2"||!/^Q[1-9][0-9]*$/.test(source.id??"")||!catalogText(modern.friendly_id,200))continue;
  const coordinate=coords(resolution.lonlat),sourceCoordinate=coords(modern.lonlat);
  if(!coordinate||!sourceCoordinate||coordinate.some((v,i)=>v!==sourceCoordinate[i]))continue;
  const score=associations[id]?.score;
  seen.add(id);points.push({modernId:id,name:modern.friendly_id,longitude:coordinate[0],latitude:coordinate[1],wikidataId:source.id!,score:Number.isFinite(score)?score!:null});
 }
 points.sort((a,b)=>(b.score??-100000)-(a.score??-100000)||a.modernId.localeCompare(b.modernId,"en"));
 return {id:value.id,slug:value.url_slug,name:value.friendly_id,identificationCount:Object.keys(associations).length,locations:points};
}
type Pending={kind:EntityKind;sourceKey:string;name:string;aliases:Set<string>;forms:Map<string,EntityForm>;description:string|null;region:string|null;sourceType:string|null;openBibleHint:string|null;references:Map<string,EntityReference>;unmapped:Set<string>};
const entries:ResearchEntity[]=[],seenIds=new Set<string>();
const placeCrossCounts=new Map<string,number>();
const placeHints=new Map<string,string>();
let pending:Pending|null=null,excludedAmbiguousRecords=0;
const plain=(value:string|undefined,max=200)=>value&&catalogText(value.trim(),max)&&!/[<>]/.test(value)&&value.trim()!==">"&&value.trim()!=="+"?value.trim():null;
function addAlias(raw:string){
 const val=plain(raw,120);
 if(pending&&val&&!/^[\[\]()]+$/.test(val)&&val!==pending.name&&pending.aliases.size<35)pending.aliases.add(val);
}
function finish(){
 if(!pending)return;
 const p=pending;pending=null;
 const id=p.kind+":"+sha(p.kind+"\0"+p.sourceKey).slice(0,24);
 if(seenIds.has(id))throw Error("Duplicate entity ID");seenIds.add(id);
 entries.push({id,kind:p.kind,sourceKey:p.sourceKey,name:p.name,aliases:[...p.aliases],forms:[...p.forms.values()],description:p.description,region:p.region,sourceType:p.sourceType,references:[...p.references.values()],unmappedReferences:p.unmapped.size,unmappedSourceReferences:[...p.unmapped].filter(ref=>catalogText(ref,100)&&/^[A-Za-z0-9. ,;?()–-]+$/.test(ref))});
 if(p.kind==="place"){const key=crosswalkKey(p.sourceKey);if(key)placeCrossCounts.set(key,(placeCrossCounts.get(key)??0)+1);if(p.openBibleHint)placeHints.set(id,p.openBibleHint);}
}
const lines=raw.slice(0,boundary).split(/\r?\n/);
for(let i=0;i<lines.length;i++){
 const f=lines[i].split("\t"),marker=f[0].trim();
 if(marker.startsWith("$==========")){
  finish();
  if(marker==="$========== PLACE+PERSON"){excludedAmbiguousRecords++;continue;}
  const kind=marker==="$========== PERSON(s)"?"person":marker==="$========== PLACE"?"place":null;
  if(!kind)continue;
  const fields=lines[++i]?.split("\t")??[],id=fields[0]?.trim();
  const equals=id.lastIndexOf("="),sourceKey=id.slice(0,equals),name=plain(sourceKey.split("@")[0],200);
  if(!name||!sourceKey.includes("@")||equals<0||!catalogText(sourceKey,250))throw Error("Malformed source header "+i+": "+id);
  pending={kind,sourceKey,name,aliases:new Set(),forms:new Map(),description:kind==="person"?plain(fields[1],300):null,region:kind==="place"?plain(fields[6],200):null,sourceType:plain(fields[8],100),openBibleHint:kind==="place"?plain(fields[1],200):null,references:new Map(),unmapped:new Set()};
  continue;
 }
 if(!pending||!marker.startsWith("–")||marker==="– Total")continue;
 // The source has ESV/KJV/NIV variants and LXX-only rows. Retain explicit
 // source-recorded references, not an inference about exact WLC/SBLGNT words.
 if(marker.includes("LXX"))continue;
 for(const name of (f[1]??"").split("@")[0].split("|"))addAlias(name);
 for(const item of (f[3]??"").split(";"))addAlias(item.split("=")[0].trim());
 const form=plain((f[2]??"").split("=").slice(1).join("="),160);
 if(form){
  const he=/\p{Script=Hebrew}/u.test(form),grc=/\p{Script=Greek}/u.test(form);
  if(he!==grc){const lang=he?"he":"grc";pending.forms.set(lang+"\0"+form,{lang,text:form});}
 }
 for(const field of [f[4],f[5]]){
  for(const part of (field??"").split(";")){
   const ref=part.trim();if(!ref)continue;
   const canonical=canonicalRef(ref);
   if(canonical){if(!pending.references.has(canonical[1]))pending.references.set(canonical[1],canonical);}
   else if(ref.length<=100)pending.unmapped.add(ref);
  }
 }
}
finish();
// OpenBible's older STEP IDs sometimes name an earlier/later first reference.
// An exact STEP name+reference match plus the public TIPNR "OpenBible name"
// hint (underscores are source spaces) may resolve one of several explicit
// crosswalk entries. Never fuzzy-match a place name or Google Maps URL.
const entitiesByRef=new Map<string,Set<string>>();
function register(key:string|null,id:string){
 if(!key)return;
 const set=entitiesByRef.get(key)??new Set<string>();set.add(id);entitiesByRef.set(key,set);
}
for(const entity of entries.filter(e=>e.kind==="place")){
 register(crosswalkKey(entity.sourceKey),entity.id);
 for(const [reference] of entity.references)register(crosswalkKey(entity.name+"@"+reference),entity.id);
}
const geoCandidates=new Map<string,GeoAncient[]>();
for(const [key,geoRows] of geoByCrosswalk){
 const ids=entitiesByRef.get(key);if(!ids||ids.size!==1)continue;
 const id=[...ids][0];geoCandidates.set(id,[...(geoCandidates.get(id)??[]),...geoRows]);
}
for(const entity of entries){
 if(entity.kind!=="place")continue;
 const unique=[...new Map((geoCandidates.get(entity.id)??[]).map(row=>[row.id,row])).values()];
 const hint=placeHints.get(entity.id)?.replaceAll("_"," ").normalize("NFC");
 const explicit=hint?unique.filter(row=>row.friendly_id.normalize("NFC")===hint):[];
 const directKey=crosswalkKey(entity.sourceKey);
 const matched=explicit.length===1?explicit[0]:
   directKey&&placeCrossCounts.get(directKey)===1&&entitiesByRef.get(directKey)?.size===1&&geoByCrosswalk.get(directKey)?.length===1?geoByCrosswalk.get(directKey)![0]:null;
 if(matched){const geo=geographyFor(matched);if(geo)entity.geography=geo;}
}
const bookOrder=new Map(catalog.books.map((book,index)=>[book.osis,index]));
function refOrder(a:EntityReference,b:EntityReference){
 const [ab,ac,av]=a[1].split("."),[bb,bc,bv]=b[1].split(".");
 return (bookOrder.get(ab)??999)-(bookOrder.get(bb)??999)||Number(ac)-Number(bc)||Number(av)-Number(bv);
}
for(const entity of entries)entity.references.sort(refOrder);
entries.sort((a,b)=>a.name.localeCompare(b.name,"en")||a.id.localeCompare(b.id,"en"));
const errors=validatePeoplePlaces(entries.map(entry=>({...entry,citation:step})));
if(errors.length)throw Error("Invalid generated metadata: "+JSON.stringify(errors.slice(0,5)));
const data:ResearchCatalog={schemaVersion:1,sources:{step,geography,coordinates},stats:{
 people:entries.filter(e=>e.kind==="person").length,places:entries.filter(e=>e.kind==="place").length,
 exactReferences:entries.reduce((n,e)=>n+e.references.length,0),unmappedReferences:entries.reduce((n,e)=>n+e.unmappedReferences,0),
 placesLinked:entries.filter(e=>e.geography).length,placesWithPoints:entries.filter(e=>e.geography?.locations.length).length,excludedAmbiguousRecords
},entities:entries};
if(data.stats.people<3000||data.stats.places<900||data.stats.exactReferences<28000)throw Error("Unexpected extraction coverage "+JSON.stringify(data.stats));
const out=gzipSync(JSON.stringify(data),{level:9});writeFileSync("data/research/entities.json.gz",out);
console.log(JSON.stringify({stats:data.stats,bytes:out.length,sha256:sha(out)},null,2));

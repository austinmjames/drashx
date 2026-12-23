import {createHash} from "node:crypto";
import {readFileSync,statSync} from "node:fs";
import path from "node:path";
import {parseOriginalEdition,parseOriginalRows,publicOriginalChoice,type OriginalEdition,type PublicOriginalChoice} from "./public-original-source";
import type {CatalogBook} from "@/scripts/text-types";

const utf8=new TextDecoder("utf-8",{fatal:true});
const sourceRoot=path.join(process.cwd(),"data","source-editions");
type SourceBundle={edition:PublicOriginalChoice;bodies:Map<string,string>};
function readBounded(file:string,max:number){if(statSync(file).size>max)throw new Error("Oversized edition file");return readFileSync(file);}
export function readReviewedOriginalManifest(root=sourceRoot):OriginalEdition[]{
 try{
  const manifest=JSON.parse(utf8.decode(readBounded(path.join(root,"manifest.json"),256_000)));
  if(manifest?.schemaVersion!==1||!Array.isArray(manifest.editions)||manifest.editions.length>20)return [];
  const entries:unknown[]=manifest.editions;
  const slugs=entries.map(row=>row&&typeof row==="object"?(row as {slug?:unknown}).slug:null);
  return entries.map(parseOriginalEdition).filter((row):row is OriginalEdition=>row!==null&&slugs.filter(slug=>slug===row.slug).length===1);
 }catch{return [];}
}
export function readOriginalBundles(book:CatalogBook,canonical:ReadonlySet<string>,manifest:readonly OriginalEdition[],root=sourceRoot):SourceBundle[]{
 const available:SourceBundle[]=[];
 for(const edition of manifest){
  const digest=edition.books.find(row=>row.slug===book.slug)?.sha256;if(!digest)continue;
  try{
   const bytes=readBounded(path.join(root,edition.slug,`${book.slug}.json`),2_000_000);
   if(createHash("sha256").update(bytes).digest("hex")!==digest)continue;
   const bodies=parseOriginalRows(JSON.parse(utf8.decode(bytes)),canonical);
   if(bodies?.size)available.push({edition:publicOriginalChoice(edition),bodies});
  }catch{/* Absent or invalid edition never affects the canonical reader. */}
 }
 return available;
}
let manifest:OriginalEdition[]|undefined;
const bookCache=new Map<string,{bundles:SourceBundle[];weight:number}>();
const cacheBudget=16_000_000;let cachedWeight=0;
export function bundledOriginalEditions(book:CatalogBook,canonical:()=>ReadonlySet<string>){
 const cached=bookCache.get(book.slug);if(cached){bookCache.delete(book.slug);bookCache.set(book.slug,cached);return cached.bundles;}
 const reviewed=(manifest??=readReviewedOriginalManifest()).filter(edition=>edition.books.some(row=>row.slug===book.slug));
 const available=reviewed.length?readOriginalBundles(book,canonical(),reviewed):[];
 const weight=available.reduce((total,item)=>total+[...item.bodies].reduce((size,[osis,text])=>size+2*(osis.length+text.length)+64,0),0);
 if(weight<=cacheBudget){
   while(cachedWeight+weight>cacheBudget&&bookCache.size){const oldest=bookCache.keys().next().value!;cachedWeight-=bookCache.get(oldest)!.weight;bookCache.delete(oldest);}
   bookCache.set(book.slug,{bundles:available,weight});cachedWeight+=weight;
 }
 return available;
}

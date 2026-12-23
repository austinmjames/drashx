import "server-only";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {join} from "node:path";
import {gunzipSync} from "node:zlib";
export const hadeethEncTitle="Prophetic Hadith Encyclopedia";
export const hadeethEncPath="/research/hadith";
export const hadeethEncDataDirectory=join(process.cwd(),"data","hadeethenc");
const indexDigest="e17f72f178dc3c7c675903bf27dd8903d508b33c4fa64a3cbe5e4312adf607fa";
const idPattern=/^[1-9][0-9]{0,7}$/;
export const safeHadithId=(x:unknown):x is string=>typeof x==="string"&&idPattern.test(x);
type Language="ar"|"en";
type Category={id:number;title:string;num:number;parent_id:number};
type Member={id:number;category_id:number;hadeeth_id:number};
type Edition={version:string;csv:{notice:string[];headers:string[]};sqlite:{categories:Category[];category_hadeeth:Member[]}};
type Chunk={file:string;sha256:string;bytes:number};
type Entry={ar?:string;en?:string;chunk:number};
type Catalog={schemaVersion:1;source:string;versionChecked:string;languages:Record<Language,Edition>;unpairedArabicVersions:string[];entries:Record<string,Entry>;chunks:Chunk[]};
let index:Catalog|null=null;
export function hadeethEncHash(raw:Buffer){return createHash("sha256").update(raw).digest("hex");}
export function loadHadeethEncIndex(){
 if(process.env.DRASHX_HADEETHENC_ENABLED!=="1")return null;
 if(index)return index;
 try{
 const raw=readFileSync(join(hadeethEncDataDirectory,"catalog.json.gz"));
 if(raw.length>2_000_000||hadeethEncHash(raw)!==indexDigest)return null;
 const value=JSON.parse(gunzipSync(raw,{maxOutputLength:8_000_000}).toString("utf8")) as Catalog;
 if(value.schemaVersion!==1||value.source!=="HadeethEnc.com"||value.languages.ar.version!=="1.8.0"||value.languages.en.version!=="1.25.0"||Object.keys(value.entries).length!==3582||value.chunks.length!==45)return null;
 if(value.chunks.some((c,i)=>c.file!==`records-${String(i).padStart(3,"0")}.json.gz`||!Number.isSafeInteger(c.bytes)||c.bytes<1||c.bytes>1_000_000||!/^[a-f0-9]{64}$/.test(c.sha256)))return null;
 index=value;return index;
 }catch{return null;}
}
/** Explicitly enabled only with validated local catalog index; all shards verified in release preparation and on detail read. */
export function hadeethEncAvailable(){return loadHadeethEncIndex()!==null;}
export function hadeethEncEditions(){return loadHadeethEncIndex()?.languages??null;}
export type HadithListItem={id:string;ar?:string;en?:string};
export function hadithSearch(raw:string,category:string|null,page:number){
 const catalog=loadHadeethEncIndex();if(!catalog)return null;
 if(raw.length>120||!Number.isSafeInteger(page)||page<1||page>99999||category!==null&&!safeHadithId(category))return null;
 const categories=catalog.languages.ar.sqlite.categories;
 const englishCategories=new Map(catalog.languages.en.sqlite.categories.map(c=>[c.id,c.title]));
 const selected=category?categories.find(c=>String(c.id)===category):null;
 if(category&&!selected)return null;
 const categoryIds=new Set<number>();
 if(selected){categoryIds.add(selected.id);for(let i=0;i<categories.length;i++){let changed=false;for(const c of categories)if(categoryIds.has(c.parent_id)&&!categoryIds.has(c.id)){categoryIds.add(c.id);changed=true;}if(!changed)break;}}
 const members=selected?new Set(catalog.languages.ar.sqlite.category_hadeeth.filter(m=>categoryIds.has(m.category_id)).map(m=>String(m.hadeeth_id))):null;
 const query=raw.trim().toLocaleLowerCase();
 const items=Object.entries(catalog.entries).filter(([id,value])=>(!members||members.has(id))&&(!query||id===query||value.ar?.toLocaleLowerCase().includes(query)||value.en?.toLocaleLowerCase().includes(query))).sort(([a],[b])=>Number(a)-Number(b));
 if(page>1&&(page-1)*30>=items.length)return null;
 const children=categories.filter(c=>c.parent_id===(selected?.id??0)).map(c=>({id:String(c.id),title:c.title,english:englishCategories.get(c.id)??null}));
 const parent=selected&&selected.parent_id?String(selected.parent_id):null;
 return {selected:selected?{id:String(selected.id),title:selected.title,english:englishCategories.get(selected.id)??null}:null,parent,children,total:items.length,items:items.slice((page-1)*30,page*30).map(([id,v])=>({id,ar:v.ar,en:v.en})),more:items.length>page*30};
}

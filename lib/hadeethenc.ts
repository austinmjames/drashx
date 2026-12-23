import "server-only";
import {readFileSync} from "node:fs";
import {join} from "node:path";
import {gunzipSync} from "node:zlib";
import {hadeethEncDataDirectory,hadeethEncHash,loadHadeethEncIndex,safeHadithId} from "./hadeethenc-catalog";
type Language="ar"|"en";
type CsvRecord=Record<string,string>;
type SourceRecord={csv:CsvRecord;sqlite:Record<string,unknown>};
const caches=new Map<number,Record<string,Partial<Record<Language,SourceRecord>>>>();
export function readHadith(id:string){
 if(!safeHadithId(id))return null;
 const catalog=loadHadeethEncIndex(),entry=catalog?.entries[id];if(!catalog||!entry)return null;
 try{
 let chunk=caches.get(entry.chunk);
 if(!chunk){
  const info=catalog.chunks[entry.chunk],raw=readFileSync(join(hadeethEncDataDirectory,info.file));
  if(raw.length!==info.bytes||hadeethEncHash(raw)!==info.sha256)return null;
  chunk=JSON.parse(gunzipSync(raw,{maxOutputLength:5_000_000}).toString("utf8"));
  if(!chunk)return null;
  if(caches.size>=3)caches.delete(caches.keys().next().value!);
  caches.set(entry.chunk,chunk);
 }
 const result=chunk[id];if(!result?.ar||result.ar.csv.id!==id||(result.en&&result.en.csv.id!==id))return null;
 const categoryIds=catalog.languages.ar.sqlite.category_hadeeth.filter(m=>String(m.hadeeth_id)===id).map(m=>m.category_id);
 const categories=catalog.languages.ar.sqlite.categories.filter(c=>categoryIds.includes(c.id)).map(c=>({id:String(c.id),title:c.title,english:catalog.languages.en.sqlite.categories.find(e=>e.id===c.id)?.title??null}));
 return {...result,unpaired:catalog.unpairedArabicVersions.includes(id),categories};
 }catch{return null;}
}

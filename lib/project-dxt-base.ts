import type {SupabaseClient} from "@supabase/supabase-js";
import type {EditionFootnote} from "./scripture-edition";

export type CanonicalDxtExpectedVerse = {id:number;osis_id:string};
export type CanonicalDxtVerse = {verseId:number;osisId:string;sourceUnitKey:string;sourceRef:string;body:string;notes:EditionFootnote[]};
export type CanonicalDxtChapter = {chapterId:number;editionSlug:"dxt-2026";verses:CanonicalDxtVerse[]};
const object=(value:unknown):value is Record<string,unknown>=>Boolean(value&&typeof value==="object"&&!Array.isArray(value));
const text=(value:unknown,max=50000):value is string=>typeof value==="string"&&value.trim().length>0&&value.length<=max&&!value.includes("\0");
const nullable=(value:unknown,max:number):value is string|null=>value===null||text(value,max);
const positive=(value:unknown):value is number=>typeof value==="number"&&Number.isSafeInteger(value)&&value>0;

/** Source projection must match the exact expected canonical chapter. Never
 * substitute the standard base after a missing, mismatched, or partial reply. */
export function decodeCanonicalDxtChapter(raw:unknown,chapterId:number,expected:readonly CanonicalDxtExpectedVerse[]):CanonicalDxtChapter|null{
  if(!positive(chapterId)||!object(raw)||raw.chapterId!==chapterId||raw.editionSlug!=="dxt-2026"||!Array.isArray(raw.verses)||
     !expected.length||raw.verses.length!==expected.length||raw.verses.length>2000)return null;
  const expectedById=new Map<number,string>();
  for(const v of expected){if(!positive(v.id)||!text(v.osis_id,100)||expectedById.has(v.id))return null;expectedById.set(v.id,v.osis_id);}
  if(new Set(expectedById.values()).size!==expected.length)return null;
  const ids=new Set<number>(),keys=new Set<string>(),noteKeys=new Set<string>(),verses:CanonicalDxtVerse[]=[];
  for(const v of raw.verses){
    if(!object(v)||!positive(v.verseId)||ids.has(v.verseId)||v.osisId!==expectedById.get(v.verseId)||!text(v.osisId,100)||
       !text(v.sourceUnitKey,240)||keys.has(v.sourceUnitKey)||!text(v.sourceRef,500)||!text(v.body,20000)||!Array.isArray(v.notes)||v.notes.length>500)return null;
    const notes:EditionFootnote[]=[];
    for(const n of v.notes){
      if(!object(n)||!text(n.id,260)||noteKeys.has(n.id)||n.ordinal!==notes.length+1||!nullable(n.label,500)||!nullable(n.title,500)||
         !nullable(n.anchor,2000)||!nullable(n.sourceId,260)||!text(n.type,100)||!text(n.body)||!Array.isArray(n.sources)||
         n.sources.length>200||!n.sources.every(s=>text(s,4000)))return null;
      noteKeys.add(n.id);notes.push({id:n.id,ordinal:n.ordinal,label:n.label,title:n.title,anchor:n.anchor,sourceId:n.sourceId,type:n.type,body:n.body,sources:n.sources});
    }
    ids.add(v.verseId);keys.add(v.sourceUnitKey);
    verses.push({verseId:v.verseId,osisId:v.osisId,sourceUnitKey:v.sourceUnitKey,sourceRef:v.sourceRef,body:v.body,notes});
  }
  return {chapterId,editionSlug:"dxt-2026",verses};
}
export async function readProjectDxtBaseChapter(db:SupabaseClient,project:number,chapterId:number,expected:readonly CanonicalDxtExpectedVerse[]){
  const {data,error}=await db.rpc("project_dxt_base_chapter",{p_project:project,p_chapter:chapterId});
  return error?null:decodeCanonicalDxtChapter(data,chapterId,expected);
}

/** Original DXT apparatus remains distinct from project-authored notes. For a
 * print format that needs sequential marker IDs, append verse-level references
 * without inventing an exact word anchor or changing the saved translation. */
export function appendDxtPrintFootnotes(body:string,projectNotes:readonly {sort_order:number;body:string}[],source:CanonicalDxtVerse){
  let next=Math.max(0,...projectNotes.map(n=>n.sort_order),
    ...Array.from(body.matchAll(/\{\{fn:(\d+)\}\}/gu),m=>Number(m[1])));
  const notes=projectNotes.map(n=>({...n}));
  let marked=body;
  for(const n of source.notes){
    if(!Number.isSafeInteger(next)||next>=Number.MAX_SAFE_INTEGER-1)throw new Error("Invalid project note numbering.");
    next++;
    const content=[`DXT 2026 · ${source.sourceRef}${n.title?` · ${n.title}`:n.label?` · ${n.label}`:""}`,
      n.anchor?`Source edition anchor: ${n.anchor}`:"",n.body,n.sources.length?`Sources: ${n.sources.join("; ")}`:""].filter(Boolean).join("\n");
    notes.push({sort_order:next,body:content});
    marked+=`{{fn:${next}}}`;
  }
  return {body:marked,notes};
}

import "server-only";
import {createHash} from "node:crypto";
import type {SupabaseClient} from "@supabase/supabase-js";
import {findCatalogBook,loadChapter} from "./scripture";
import {validateReadingMark,type PersonalReadingMark,type ReadingSourceChapter} from "./personal-reading-marks";

export const personalMarksEnabled=()=>process.env.DRASHX_PERSONAL_READING_MARKS_ENABLED==="1";
/** Both deployment and database gates must be open. Missing schema fails closed. */
export async function personalMarksAvailable(db:SupabaseClient|null|undefined):Promise<boolean>{
  if(!personalMarksEnabled()||!db)return false;
  try{const {data,error}=await db.rpc("personal_reading_marks_available");return !error&&data===true;}catch{return false;}
}
const sha=(value:string)=>createHash("sha256").update(value,"utf8").digest("hex");
const sourceBody=(body:string)=>body.trim()?{ body,digest:sha(body) }:null;
export type MarkChapter={ source:ReadingSourceChapter;chapterId:number;ids:Map<string,number>;refs:Map<number,string> };

export async function loadMarkChapter(db:SupabaseClient,slug:unknown,number:unknown):Promise<MarkChapter|null>{
  if(typeof slug!=="string"||slug.length>120||typeof number!=="number"||!Number.isSafeInteger(number)||number<1)return null;
  const book=findCatalogBook(slug);
  if(!book||book.slug!==slug||!book.chapters.includes(number))return null;
  // The initial feature anchors to the public canonical/base rendering only.
  // Do not load project-specific working translations or an arbitrary source ID.
  const [chapter,query]=await Promise.all([loadChapter(slug,number),db.from("books").select("id").eq("slug",slug).maybeSingle()]);
  if(query.error)throw Error("book-unavailable");
  if(!chapter||!query.data||chapter.slug!==slug||chapter.chapter!==number)return null;
  const row=await db.from("chapters").select("id").eq("book_id",query.data.id).eq("number",number).maybeSingle();
  if(row.error)throw Error("chapter-unavailable");
  if(!row.data)return null;
  const vs=await db.from("verses").select("id,osis_id").eq("chapter_id",row.data.id);
  if(vs.error)throw Error("anchor-unavailable");
  const ids=new Map<string,number>(),refs=new Map<number,string>();
  for(const v of vs.data??[]){
    if(typeof v.osis_id!=="string"||!Number.isSafeInteger(v.id)||ids.has(v.osis_id)||refs.has(v.id))throw Error("anchor-integrity");
    ids.set(v.osis_id,v.id);refs.set(v.id,v.osis_id);
  }
  if(chapter.verses.some(v=>!ids.has(v.osisId)))throw Error("anchor-integrity");
  const source:ReadingSourceChapter={book:slug,osisPrefix:book.osis,chapter:number,edition:"standard",
    verses:chapter.verses.map(v=>({id:v.osisId,original:v.omittedInBase?null:sourceBody(v.original),translation:sourceBody(v.translation)}))};
  return {source,chapterId:row.data.id,ids,refs};
}

export const MARK_FIELDS="id,kind,start_verse_id,end_verse_id,edition_slug,layer,source_digest,start_offset,end_offset,color";
export function markToInsert(mark:PersonalReadingMark,chapter:MarkChapter){
  return {chapter_id:chapter.chapterId,start_verse_id:chapter.ids.get(mark.start),end_verse_id:chapter.ids.get(mark.end),kind:mark.kind,
    ...(mark.kind==="highlight"?{edition_slug:mark.edition,layer:mark.layer,source_digest:mark.sourceDigest,start_offset:mark.startOffset,end_offset:mark.endOffset,color:mark.color}:{})};
}
export function decodeStoredMark(row:Record<string,unknown>,chapter:MarkChapter){
  if(typeof row.id!=="string"||!MARK_UUID.test(row.id)||typeof row.start_verse_id!=="number"||typeof row.end_verse_id!=="number")return null;
  const common={kind:row.kind,book:chapter.source.book,chapter:chapter.source.chapter,start:chapter.refs.get(row.start_verse_id),end:chapter.refs.get(row.end_verse_id)};
  const raw=row.kind==="highlight"?{...common,edition:row.edition_slug,layer:row.layer,sourceDigest:row.source_digest,startOffset:row.start_offset,endOffset:row.end_offset,color:row.color}:common;
  const result=validateReadingMark(raw,chapter.source);
  // A changed public source must never paint a highlight at the old offsets.
  // Keep the ID and reference for explicit removal; do not re-anchor silently.
  if(!result.ok)return result.reason==="stale-source"||result.reason==="invalid-selection"
    ? {id:row.id,status:"stale" as const,reference:common.start}:null;
  return {id:row.id,status:"saved" as const,mark:result.mark};
}

export const MARK_UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MARK_LIST_SIZE=30;
/** Bounded account-only list, without copying source text or private manuscript data. */
export async function listReadingMarks(db:SupabaseClient,userId:string,page:number){
  const start=(page-1)*MARK_LIST_SIZE;
  const result=await db.from("personal_reading_marks").select("id,kind,chapter_id,start_verse_id,end_verse_id,color,created_at")
    .eq("user_id",userId).order("created_at",{ascending:false}).order("id",{ascending:true}).range(start,start+MARK_LIST_SIZE);
  if(result.error)throw Error("marks-unavailable");
  const records=(result.data??[]).slice(0,MARK_LIST_SIZE);
  if(!records.length)return {items:[],nextPage:null};
  const chapterIds=[...new Set(records.map(r=>r.chapter_id))];
  const verseIds=[...new Set(records.flatMap(r=>[r.start_verse_id,r.end_verse_id]))];
  const [chapters,verses]=await Promise.all([
    db.from("chapters").select("id,number,books!inner(slug)").in("id",chapterIds),
    db.from("verses").select("id,chapter_id,osis_id,number,suffix").in("id",verseIds)
  ]);
  if(chapters.error||verses.error)throw Error("anchors-unavailable");
  const cs=new Map((chapters.data??[]).map(c=>[c.id,c])),vs=new Map((verses.data??[]).map(v=>[v.id,v]));
  const items=records.flatMap(r=>{
    const c=cs.get(r.chapter_id),a=vs.get(r.start_verse_id),b=vs.get(r.end_verse_id);
    const relation=c?.books as unknown;
    const book=relation&&typeof relation==="object"&&"slug" in relation&&typeof relation.slug==="string"?findCatalogBook(relation.slug):null;
    if(!c||!book||!a||!b||a.chapter_id!==c.id||b.chapter_id!==c.id||!MARK_UUID.test(r.id)||!["bookmark","highlight"].includes(r.kind))return [];
    return [{id:r.id,kind:r.kind,color:r.color,book:book.slug,title:book.title,chapter:c.number,start:a.osis_id,end:b.osis_id,startNumber:a.number,endNumber:b.number,startLabel:String(a.number)+(a.suffix??""),endLabel:String(b.number)+(b.suffix??"")}];
  });
  return {items,nextPage:(result.data?.length??0)>MARK_LIST_SIZE&&page<1000?page+1:null};
}

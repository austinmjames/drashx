import "server-only";
import {createClient} from "@supabase/supabase-js";
import {supabaseEnv} from "@/lib/supabase/env";
import {decodeEditionChapter,type EditionChapter} from "@/lib/scripture-edition";
import {isTranslationSlug,type PublicTranslationChoice} from "@/lib/public-translation-choice";
import type {CatalogBook} from "@/scripts/text-types";

export const scriptureEditionsEnabled=()=>process.env.DRASHX_SCRIPTURE_EDITIONS_ENABLED==="1";

function publicEditionClient(){
  if(!scriptureEditionsEnabled()) return null;
  const {url,key,configured}=supabaseEnv();
  if(!configured)return null;
  // Never a service key or authenticated request. RLS must exclude draft editions.
  return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
}
const budget=2500;
const object=(x:unknown):x is Record<string,unknown>=>Boolean(x&&typeof x==="object"&&!Array.isArray(x));
function one(x:unknown){return Array.isArray(x)?x.length===1?x[0]:null:x;}

/** Read only published chapter choices, and only when the user opens Reader options. */
export async function publishedEditionChoices(book:CatalogBook,chapter:number):Promise<PublicTranslationChoice[]|null>{
  if(!book.chapters.includes(chapter))return [];
  const db=publicEditionClient();if(!db)return [];
  const {data,error}=await db.from("scripture_edition_chapters")
    .select("source_chapter_key,edition:scripture_edition_collections!inner(edition_slug,edition_title,work:works!inner(slug))")
    .eq("source_book_key",book.slug).eq("chapter_number",chapter).eq("edition.work.slug",book.work)
    .abortSignal(AbortSignal.timeout(budget)).retry(false);
  if(error)return null;
  const choices:PublicTranslationChoice[]=[];
  for(const row of data??[]){
    const edition=one(row.edition);
    if(!object(edition)||!isTranslationSlug(edition.edition_slug)||typeof edition.edition_title!=="string"||
       !edition.edition_title.trim()||edition.edition_title.length>160)return null;
    if(choices.some(other=>other.slug===edition.edition_slug))return null;
    choices.push({slug:edition.edition_slug,title:edition.edition_title===book.translationTitle?edition.edition_title+" · with notes":edition.edition_title,kind:"source-edition",
      editionHref:`/read/${book.slug}/${chapter}/edition/${edition.edition_slug}`});
  }
  return choices.sort((a,b)=>a.title.localeCompare(b.title));
}
export type PublishedEditionResult={status:"loaded";chapter:EditionChapter}|{status:"missing"}|{status:"unavailable"};

/** Convert the validated PostgREST join, including native witness data, to the
 * shared edition parser. Never substitute source or translation text on errors. */
export function decodeDatabaseEditionChapter(row:unknown):EditionChapter|null {
  if(!object(row)||!Array.isArray(row.units))return null;
  const edition=one(row.edition);
  if(!object(edition))return null;
  const units=row.units.map(unit=>{
    if(!object(unit)||!Array.isArray(unit.anchors)||!Array.isArray(unit.notes))return null;
    return {id:unit.source_unit_key,number:unit.unit_number,ref:unit.source_ref,body:unit.body,
      alignment:unit.alignment_state,variantNote:unit.variant_note,
      anchors:unit.anchors.map(anchor=>{
        if(!object(anchor))return null;
        const verse=one(anchor.verse);
        if(!object(verse))return null;
        return {osisId:verse.osis_id,ordinal:anchor.ordinal,original:verse.original_text,omitted:verse.omitted_in_base};
      }),
      notes:unit.notes.map(note=>{
        if(!object(note))return null;
        return {id:note.source_note_key,ordinal:note.ordinal,label:note.label,title:note.title,anchor:note.anchor,sourceId:note.supplied_note_id,type:note.note_type,body:note.body,sources:note.sources};
      })};
  });
  return decodeEditionChapter({edition:{slug:edition.edition_slug,title:edition.edition_title,license:edition.license,attribution:edition.attribution,sourceUrl:edition.source_url},
    chapter:{key:row.source_chapter_key,label:row.label,heading:row.heading,headingAnchors:Array.isArray(row.headingAnchors)?row.headingAnchors.map(a=>{
      if(!object(a))return null;const verse=one(a.verse);if(!object(verse))return null;
      return {osisId:verse.osis_id,ordinal:a.ordinal,original:verse.original_text,omitted:verse.omitted_in_base};
    }):undefined},units});
}

export async function loadPublishedEditionChapter(book:CatalogBook,chapter:number,slug:string):Promise<PublishedEditionResult>{
  if(!book.chapters.includes(chapter)||!isTranslationSlug(slug))return {status:"missing"};
  const db=publicEditionClient();if(!db)return {status:"missing"};
  const {data,error}=await db.from("scripture_edition_chapters")
    .select("source_chapter_key,label,heading,headingAnchors:scripture_edition_heading_anchors(ordinal,verse:verses(osis_id,original_text,omitted_in_base)),edition:scripture_edition_collections!inner(edition_slug,edition_title,license,attribution,source_url,work:works!inner(slug)),units:scripture_edition_units(source_unit_key,unit_number,source_ref,body,alignment_state,variant_note,anchors:scripture_edition_unit_anchors(ordinal,verse:verses(osis_id,original_text,omitted_in_base)),notes:scripture_edition_footnotes(source_note_key,ordinal,label,title,anchor,supplied_note_id,note_type,body,sources))")
    .eq("source_book_key",book.slug).eq("chapter_number",chapter).eq("edition.edition_slug",slug).eq("edition.work.slug",book.work)
    .abortSignal(AbortSignal.timeout(budget)).retry(false).maybeSingle();
  if(error)return {status:"unavailable"};
  if(!data)return {status:"missing"};
  const result=decodeDatabaseEditionChapter(data);
  return result&&result.edition.slug===slug?{status:"loaded",chapter:result}:{status:"unavailable"};
}

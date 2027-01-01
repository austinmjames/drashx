import "server-only";
import type {SupabaseClient} from "@supabase/supabase-js";
import type {ImportVerse} from "./project-import-csv";
import type {NoteVerse} from "./photo-note-verse";

export const NOTE_PLACES=2_000;
/** The project import's own catalog decides which verses may be used; their text is read afterward. */
export async function readNotePassages(db:SupabaseClient,project:number,raw:unknown):Promise<NoteVerse[]|null>{
 if(!Array.isArray(raw)||!raw.length||raw.length>NOTE_PLACES)return null;
 const wanted=new Set<string>(),chapters=new Map<string,{book:string;chapter:number}>();
 for(const place of raw as Partial<ImportVerse>[]){
  if(!place||typeof place.book!=="string"||!/^[1-4]?[A-Za-z][A-Za-z0-9]{1,15}$/.test(place.book)||!Number.isSafeInteger(place.chapter)||!Number.isSafeInteger(place.verse)||place.chapter!<1||place.verse!<1)return null;
  wanted.add(`${place.book}.${place.chapter}.${place.verse}`);chapters.set(`${place.book}.${place.chapter}`,{book:place.book,chapter:place.chapter!});
 }
 const catalog=await db.rpc("project_import_catalog",{p_project:project,p_kind:"commentary",p_chapters:[...chapters.values()]});
 if(catalog.error||!Array.isArray(catalog.data))return null;
 const found=(catalog.data as ImportVerse[]).filter(row=>wanted.has(`${row.book}.${row.chapter}.${row.verse}`)),ids=found.map(row=>row.id),parts:number[][]=[];
 for(let at=0;at<ids.length;at+=200)parts.push(ids.slice(at,at+200));
 const reads=await Promise.all(parts.map(part=>db.from("verses").select("id,original_text,verse_translations(body,translations!inner(slug))").in("id",part).in("verse_translations.translations.slug",["jps-1917","web"])));
 if(reads.some(read=>read.error))return null;
 const text=new Map(reads.flatMap(read=>(read.data??[]) as unknown as {id:number;original_text:string;verse_translations:{body:string}[]}[]).map(row=>[row.id,row]));
 // A catalog ID alone is not a reviewed passage. The requested text may be
 // absent/hidden after the catalog lookup; preserve the paste and fail closed.
 const reviewed=found.map(({book,chapter,verse,id})=>({book,chapter,verse,id,original:text.get(id)?.original_text??"",english:text.get(id)?.verse_translations?.[0]?.body??""}));
 if(reviewed.some(row=>!row.original.trim()&&!row.english.trim()))return null;
 return reviewed;
}

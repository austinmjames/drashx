"use server";
import { commentaryReaderContext, type CommentaryRoute } from "./context";
import { decodeReaderReceiptIds } from "@/lib/reader-coverage";

export async function markVisibleCommentariesRead(route: CommentaryRoute, verseId:number, ids:number[]):Promise<number[]|null> {
  if(!Number.isSafeInteger(verseId)||verseId<1||!decodeReaderReceiptIds(ids,100)||!ids.length)return null;
  try{
    const {supabase,project,chapter}=await commentaryReaderContext(route);
    if(!chapter)return null;
    const result=await supabase.rpc("mark_reader_commentaries_read",{p_project:project.id,p_chapter:chapter.id,p_verse:verseId,p_commentary_ids:ids});
    const marked=decodeReaderReceiptIds(result.data,100);
    return !result.error&&marked&&marked.length===ids.length&&marked.every(id=>ids.includes(id))?marked:null;
  }catch{return null;}
}

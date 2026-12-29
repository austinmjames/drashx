import {currentUser} from "@/lib/supabase/server";
import {MARK_COLORS,validateReadingMark} from "@/lib/personal-reading-marks";
import {decodeStoredMark,listReadingMarks,loadMarkChapter,markToInsert,MARK_FIELDS,MARK_UUID,personalMarksEnabled,personalMarksAvailable} from "@/lib/personal-reading-marks-server";
import {isJsonRequest,readSmallJson,RequestBodyTooLarge} from "@/lib/request-json";
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
const plain=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==="object"&&!Array.isArray(value);
async function session(){
  if(!personalMarksEnabled())return {error:json({error:"Personal marks are unavailable."},404)} as const;
  const {supabase,user}=await currentUser();
  if(!supabase||!user||user.is_anonymous)return {error:json({error:"Sign in to use personal marks."},401)} as const;
  if(!await personalMarksAvailable(supabase))return {error:json({error:"Personal marks are unavailable."},404)} as const;
  return {supabase,user} as const;
}
function sameOrigin(request:Request){
  const site=request.headers.get("sec-fetch-site"),origin=request.headers.get("origin"),url=new URL(request.url);
  const host=request.headers.get("host")??url.host,protocol=request.headers.get("x-forwarded-proto")==="https"?"https:":url.protocol;
  return (!site||site==="same-origin"||site==="none")&&(!origin||origin===protocol+"//"+host);
}
async function payload(request:Request){
  if(!sameOrigin(request))return {error:json({error:"Origin not allowed."},403)} as const;
  if(!isJsonRequest(request))return {error:json({error:"Expected JSON."},415)} as const;
  try{const value=await readSmallJson(request,4096);return {value} as const;}
  catch(e){return {error:json({error:"Invalid request."},e instanceof RequestBodyTooLarge?413:400)} as const;}
}
export async function GET(request:Request){
  const auth=await session();if("error" in auth)return auth.error;
  const params=new URL(request.url).searchParams,book=params.get("book"),n=params.get("chapter");
  if(params.has("page")){
    const page=params.get("page");
    if(book!==null||n!==null||!page||!/^\d{1,4}$/.test(page)||Number(page)<1||Number(page)>1000)return json({error:"Invalid page."},400);
    try{return json(await listReadingMarks(auth.supabase,auth.user.id,Number(page)));}catch{return json({error:"Couldn’t load saved passages."},503);}
  }
  if(!n||!/^\d{1,6}$/.test(n))return json({error:"Invalid chapter."},400);
  try{
    const chapter=await loadMarkChapter(auth.supabase,book,Number(n));if(!chapter)return json({error:"Passage unavailable."},404);
    const result=await auth.supabase.from("personal_reading_marks").select(MARK_FIELDS).eq("user_id",auth.user.id).eq("chapter_id",chapter.chapterId).limit(2001);
    if(result.error)return json({error:"Couldn’t load personal marks."},503);
    if((result.data?.length??0)>2000)return json({error:"Too many marks for this chapter."},409);
    const marks=(result.data??[]).map(row=>decodeStoredMark(row,chapter)).filter(Boolean);
    return json({marks,edition:chapter.source.edition,verses:chapter.source.verses.map(v=>({id:v.id,original:v.original?{digest:v.original.digest,length:v.original.body.length}:null,translation:v.translation?{digest:v.translation.digest,length:v.translation.body.length}:null}))});
  }catch{return json({error:"Couldn’t load personal marks."},503);}
}
export async function POST(request:Request){
  const auth=await session();if("error" in auth)return auth.error;
  const body=await payload(request);if("error" in body)return body.error;
  if(!plain(body.value))return json({error:"Invalid mark."},400);
  try{
    const chapter=await loadMarkChapter(auth.supabase,body.value.book,body.value.chapter);if(!chapter)return json({error:"Passage unavailable."},404);
    const parsed=validateReadingMark(body.value,chapter.source);
    if(!parsed.ok)return json({error:parsed.reason==="stale-source"?"Source changed. Reopen the passage before highlighting.":"Invalid selection."},parsed.reason==="stale-source"?409:400);
    const result=await auth.supabase.from("personal_reading_marks").insert(markToInsert(parsed.mark,chapter)).select(MARK_FIELDS).single();
    if(result.error)return json({error:result.error.code==="23505"?"This mark is already saved.":"Couldn’t save personal mark."},result.error.code==="23505"?409:503);
    const decoded=decodeStoredMark(result.data,chapter);if(!decoded||decoded.status!=="saved")return json({error:"Couldn’t confirm mark. Reload saved marks."},503);
    return json(decoded,201);
  }catch{return json({error:"Couldn’t save personal mark."},503);}
}
export async function PATCH(request:Request){
  const auth=await session();if("error" in auth)return auth.error;
  const body=await payload(request);if("error" in body)return body.error;
  const value=body.value;
  if(!plain(value)||Object.keys(value).length!==2||typeof value.id!=="string"||!MARK_UUID.test(value.id)||typeof value.color!=="string"||!(MARK_COLORS as readonly string[]).includes(value.color))return json({error:"Invalid highlight."},400);
  const result=await auth.supabase.from("personal_reading_marks").update({color:value.color}).eq("id",value.id).eq("kind","highlight").eq("user_id",auth.user.id).select("id,color").maybeSingle();
  if(result.error)return json({error:"Couldn’t update highlight."},503);
  return result.data?json(result.data):json({error:"Highlight unavailable."},404);
}
export async function DELETE(request:Request){
  const auth=await session();if("error" in auth)return auth.error;
  const body=await payload(request);if("error" in body)return body.error;
  const value=body.value;
  if(!plain(value)||Object.keys(value).length!==1||typeof value.id!=="string"||!MARK_UUID.test(value.id))return json({error:"Invalid mark."},400);
  const result=await auth.supabase.from("personal_reading_marks").delete().eq("id",value.id).eq("user_id",auth.user.id).select("id").maybeSingle();
  if(result.error)return json({error:"Couldn’t remove personal mark."},503);
  // Identical behavior for missing and inaccessible rows.
  return result.data?json({removed:true}):json({error:"Mark unavailable."},404);
}

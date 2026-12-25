import { isPublicWorkId,publicWorkPath } from "./public-work-publication";

/** No private slugs, source IDs, title/body, fragment, or query are shared. */
export function publishedCommentaryShareUrl(publicId:unknown,siteOrigin:string):string|null{
 if(!isPublicWorkId(publicId))return null;
 try{
  const origin=new URL(siteOrigin);
  if(!["http:","https:"].includes(origin.protocol)||origin.username||origin.password)return null;
  return new URL(publicWorkPath(publicId),origin.origin).href;
 }catch{return null;}
}
export function decodePublishedCommentaryLinks(value:unknown,siteOrigin:string):Map<number,string>{
 const result=new Map<number,string>(),duplicates=new Set<number>();
 if(!Array.isArray(value))return result;
 for(const entry of value){
  if(!entry||typeof entry!=="object"||!Number.isSafeInteger(entry.commentary_id)||entry.commentary_id<1)continue;
  const url=publishedCommentaryShareUrl(entry.public_id,siteOrigin);
  if(!url)continue;
  if(result.has(entry.commentary_id)){duplicates.add(entry.commentary_id);continue;}
  result.set(entry.commentary_id,url);
 }
 for(const id of duplicates)result.delete(id);
 return result;
}

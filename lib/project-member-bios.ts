/** Decode only the two project-scoped RPC fields. Invalid rows are ignored;
 * absent/ineligible member bios never fall back to a public or private draft. */
export function memberBioMap(value:unknown):Map<string,string>{
  const result=new Map<string,string>();
  if(!Array.isArray(value))return result;
  const seen=new Set<string>();
  for(const row of value){
    if(!row||typeof row!=="object"||Array.isArray(row))continue;
    const {user_id,bio}=row as Record<string,unknown>;
    if(typeof user_id!=="string"||!(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/).test(user_id)||
      typeof bio!=="string"||!bio.trim()||Array.from(bio).length>2000)continue;
    if(seen.has(user_id)){result.delete(user_id);continue;}
    seen.add(user_id);result.set(user_id,bio);
  }
  return result;
}
/** Emoji and non-Latin text stay intact in the compact preview. */
export function compactMemberBio(bio:string,max=180):{text:string;more:boolean}{
  const chars=Array.from(new Intl.Segmenter(undefined,{granularity:"grapheme"}).segment(bio),entry=>entry.segment);
  return chars.length>max?{text:chars.slice(0,max).join("").trimEnd()+"…",more:true}:{text:bio,more:false};
}

export type ProjectBioVisibility={enabled:boolean;visible:boolean;publicVisible:boolean};
export function decodeProjectBioVisibility(value:unknown):ProjectBioVisibility|null{
 const row=value as Record<string,unknown>|null;
 return row&&typeof row==="object"&&!Array.isArray(row)&&typeof row.enabled==="boolean"&&typeof row.visible==="boolean"&&typeof row.public_visible==="boolean"?{enabled:row.enabled,visible:row.visible,publicVisible:row.public_visible}:null;
}

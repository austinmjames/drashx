// Resources a reader pins to the desktop sidebar (AUS-294). Kept in this browser only.
export const pinnedResourcesKey="drashx:pinned-resources";
/** Enough for shortcuts, few enough to keep the sidebar calm. */
export const pinnedResourcesLimit=5;
export const pinnableResources=[
 {id:"two-passages",label:"Two passages",href:"/research/panels"},
 {id:"related-passages",label:"Related passages",href:"/research/passages"},
 {id:"topics",label:"Topics",href:"/research/topics"},
 {id:"encyclopedia",label:"Encyclopedia",href:"/research/people-places"},
 {id:"maps",label:"Maps",href:"/research/maps"},
 {id:"timeline",label:"Timeline",href:"/research/timeline"},
 {id:"concordance",label:"Strong’s concordance",href:"/search/concordance"},
] as const;
export type PinnedResource=(typeof pinnableResources)[number];
export type PinnedResourceId=PinnedResource["id"];

/** Saved pins in the list's own order. Anything unknown, repeated or over the limit is ignored. */
export function parsePinnedResources(raw:string|null):PinnedResource[]{
 let saved:unknown;try{saved=JSON.parse(raw??"[]");}catch{return [];}
 return Array.isArray(saved)?pinnableResources.filter(item=>saved.includes(item.id)).slice(0,pinnedResourcesLimit):[];
}
/** Pins or unpins one. A full list stays as it is. */
export function togglePinnedResource(raw:string|null,id:PinnedResourceId):string{
 const ids:PinnedResourceId[]=parsePinnedResources(raw).map(item=>item.id);
 return JSON.stringify(ids.includes(id)?ids.filter(pinned=>pinned!==id):ids.length<pinnedResourcesLimit?[...ids,id]:ids);
}
export const atResource=(href:string,pathname:string)=>pathname===href||pathname.startsWith(href+"/");

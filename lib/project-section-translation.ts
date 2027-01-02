import {canonicalLanguageTag} from "./language-availability";
export type SectionTranslation={language:string;body:string;revision:number};
export type SectionTranslationState={editable:boolean;items:SectionTranslation[]};
const slug=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export function parseSectionTarget(work:unknown,path:unknown){
 if(typeof work!=="string"||work.length>120||!slug.test(work)||typeof path!=="string"||path.length>2000)return null;
 const segments=path.split("/");
 if(!segments.length||segments.length>100||segments.some(s=>s.length>120||!slug.test(s)))return null;
 return {work,segments};
}
export function sectionProjectHref(project:string,work:string,segments:string[]=[]){
 return `/projects/${encodeURIComponent(project)}/sections/${[work,...segments].map(encodeURIComponent).join("/")}`;
}
export function sectionProjectCreationHref(work:string,segments:string[],error?:string){
 const query=new URLSearchParams({sectionWork:work,sectionPath:segments.join("/")});if(error)query.set("error",error);
 // The page brings this one message into view, as it does when a project starts from a passage.
 if(error==="save")query.set("saveFailed","1");
 return "/projects/new?"+query;
}
export function decodeSectionTranslation(value:unknown):SectionTranslationState|null{
 if(!value||typeof value!=="object")return null;
 const row=value as {editable?:unknown;items?:unknown};
 if(typeof row.editable!=="boolean"||!Array.isArray(row.items)||row.items.length>20)return null;
 const items:SectionTranslation[]=[];
 for(const item of row.items){
   const language=canonicalLanguageTag(item?.language);
   if(!language||typeof item?.body!=="string"||!item.body.trim()||item.body.length>40000||!Number.isSafeInteger(item.revision)||item.revision<1||items.some(x=>x.language===language))return null;
   items.push({language,body:item.body,revision:item.revision});
 }
 return {editable:row.editable,items};
}

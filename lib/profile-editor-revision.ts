import { emptyDraft, type ProfileDraft } from "./public-profile";

export type ProfileEditorSnapshot={draft:ProfileDraft;revision:string};
const textFields=["public_name","bio","status","religion","denomination","primary_language","author_url","organization_name","organization_url"] as const;
const flagFields=["show_religion","show_denomination","published","show_projects"] as const;
const strings=(value:unknown):value is string[]=>Array.isArray(value)&&value.every(v=>typeof v==="string");
/** A missing row means a new profile. A partial/failed read is never editable. */
export function profileEditorSnapshot(value:unknown,hasDiscovery:boolean):ProfileEditorSnapshot|null{
 if(value===null)return {draft:{...emptyDraft,search_discoverable:false},revision:"new"};
 if(!value||typeof value!=="object"||Array.isArray(value))return null;
 const r=value as Record<string,unknown>;
 if(!textFields.every(k=>typeof r[k]==="string")||!flagFields.every(k=>typeof r[k]==="boolean")||
   (r.handle!==null&&typeof r.handle!=="string")||(r.image_data!==null&&typeof r.image_data!=="string")||
   (r.publication_consent_at!==null&&typeof r.publication_consent_at!=="string")||!strings(r.interests)||!strings(r.project_titles)||
   typeof r.updated_at!=="string"||!Number.isFinite(Date.parse(r.updated_at))||(hasDiscovery&&typeof r.search_discoverable!=="boolean"))return null;
 const {updated_at,...draft}=r;
 const bookstore_url=typeof r.bookstore_url==="string"?r.bookstore_url:r.bookstore_url==null?"":null;
 if(bookstore_url===null)return null;
 return {draft:{...draft,bookstore_url,search_discoverable:hasDiscovery?r.search_discoverable:false} as ProfileDraft,revision:updated_at};
}
export function profileRevisionMatches(form:FormData,current:{updated_at?:unknown}|null){
 const submitted=form.getAll("profile_revision");if(submitted.length!==1||typeof submitted[0]!=="string")return false;
 return current===null?submitted[0]==="new":typeof current.updated_at==="string"&&Number.isFinite(Date.parse(current.updated_at))&&submitted[0]===current.updated_at;
}

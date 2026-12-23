import { creditRoleFromText,normalizeCreditRole,contributorIdPattern, EXPORT_LINKED_CREDIT_LIMIT, legacyExportCredits, type ExportCredit } from "./export-credits";
import type { ExportOptions } from "./project-export-options";

export type PublicationCredit={enabled:boolean;credit:string;allowUsername:boolean;revision:number;username:string|null;preferencesEnabled?:boolean;useName?:boolean;defaultRole?:string;customRole?:string};
export type CreditCandidate={id:string;name:string|null;label:string|null;editor:boolean;translator:boolean;preferredRole?:string};
export type CreditCatalog={enabled:boolean;candidates:CreditCandidate[];unknownArticles:number;overflow:number;unavailable?:true};
const stringOrNull=(value:unknown):value is string|null=>value===null||typeof value==="string";
export function normalizePublicationRole(value:unknown):string|null{
 if(typeof value!=="string"||value.length>80||/[\p{Cc}\p{Cf}]/u.test(value))return null;
 return normalizeCreditRole(value);
}
const smallCount=(value:unknown):value is number=>Number.isSafeInteger(value)&&Number(value)>=0;

export function parsePublicationCredit(value:unknown):PublicationCredit|null{
 if(!value||typeof value!=="object")return null;
 const v=value as Record<string,unknown>;
 if(typeof v.enabled!=="boolean"||typeof v.credit!=="string"||typeof v.allow_username!=="boolean"||!smallCount(v.revision)||!stringOrNull(v.username))return null;
 const legacy={enabled:v.enabled,credit:v.credit,allowUsername:v.allow_username,revision:v.revision,username:v.username};
 if(v.preferences_enabled===undefined)return legacy;
 const d=normalizePublicationRole(v.default_role),c=normalizePublicationRole(v.custom_role);
 if(typeof v.preferences_enabled!=="boolean"||typeof v.use_name!=="boolean"||d===null||c===null)return null;
 return {...legacy,preferencesEnabled:v.preferences_enabled,useName:v.use_name,defaultRole:d,customRole:c};
}
export function decodeCreditCatalog(value:unknown):CreditCatalog|null{
 if(!value||typeof value!=="object")return null;
 const v=value as Record<string,unknown>;
 if(v.enabled===false)return {enabled:false,candidates:[],unknownArticles:0,overflow:0};
 if(v.enabled!==true||!Array.isArray(v.candidates)||v.candidates.length>EXPORT_LINKED_CREDIT_LIMIT||!smallCount(v.unknown_articles)||!smallCount(v.overflow))return null;
 const seen=new Set<string>(); const candidates:CreditCandidate[]=[];
 for(const raw of v.candidates){
  if(!raw||typeof raw!=="object")return null;
  const {user_id,name,label,editor,translator}=raw;
  if(typeof user_id!=="string"||!contributorIdPattern.test(user_id)||seen.has(user_id)||!stringOrNull(name)||!stringOrNull(label)||typeof editor!=="boolean"||typeof translator!=="boolean"||(!editor&&!translator))return null;
  const preferred=raw.preferred_role==null?"":normalizePublicationRole(raw.preferred_role);
  if(preferred===null)return null;
  seen.add(user_id);candidates.push({id:user_id,name:typeof name==="string"&&name.trim()?name:null,label,editor,translator,...(name&&preferred?{preferredRole:preferred}:{})});
 }
 return {enabled:true,candidates,unknownArticles:v.unknown_articles,overflow:v.overflow};
}
export function defaultContributorCredit(c:CreditCandidate):ExportCredit{
 if(c.name&&c.preferredRole)return {contributorId:c.id,name:c.name,...creditRoleFromText(c.preferredRole,true)};
 return {contributorId:c.id,name:c.name??"",role:c.editor&&c.translator?"other":c.translator?"translator":"editor",...(c.editor&&c.translator?{customRole:"Editor & Translator"}:{})};
}

/** Restore names from the current approved projection, append newly eligible
 * contributors, preserve owner ordering/role changes and intentional exclusions. */
export function restoreContributorCredits(options:ExportOptions,catalog:CreditCatalog|null):ExportOptions{
 if(!catalog?.enabled||catalog.unavailable){
  if(!options.credits?.some(row=>row.contributorId))return options;
  return {...options,credits:options.credits.map(row=>row.contributorId?{...row,name:""}:row)};
 }
 const excluded=new Set(options.creditExclusions??[]);
 const byId=new Map(catalog.candidates.map(c=>[c.id,c]));
 const seen=new Set<string>();
 const ordered=(options.credits??legacyExportCredits(options.fields)).flatMap(row=>{
  if(!row.contributorId)return [row];
  if(excluded.has(row.contributorId))return [];
  const c=byId.get(row.contributorId);if(!c)return catalog.overflow?[{...row,name:""}]:[];
  seen.add(c.id);return [{...row,name:c.name??""}];
 });
 for(const c of catalog.candidates)if(!seen.has(c.id)&&!excluded.has(c.id))ordered.push(defaultContributorCredit(c));
 return {...options,credits:ordered,creditExclusions:[...excluded]};
}
export function removeContributorCredit(options:ExportOptions,index:number):ExportOptions{
 const rows=options.credits??legacyExportCredits(options.fields);
 const id=rows[index]?.contributorId;
 return {...options,credits:rows.filter((_,i)=>i!==index),...(id?{creditExclusions:[...new Set([...(options.creditExclusions??[]),id])]}:{})};
}
export function stripLinkedCreditNames(options:ExportOptions):ExportOptions{
 return options.credits?{...options,credits:options.credits.map(row=>row.contributorId?{...row,name:""}:row)}:options;
}
export function sameCreditChoices(a:ExportOptions,b:ExportOptions):boolean{
 const selection=(options:ExportOptions)=>JSON.stringify({rows:stripLinkedCreditNames(options).credits??legacyExportCredits(options.fields),excluded:[...(options.creditExclusions??[])].sort()});
 return selection(a)===selection(b);
}

/** Validate every selected link against current contributions and consent.
 * A name changed since preview is a visible review failure, never silent print. */
export function resolveCurrentCredits(options:ExportOptions,catalog:CreditCatalog|null,forPrint:boolean):ExportOptions|string{
 const linked=options.credits?.filter(row=>row.contributorId)??[];
 if(catalog?.unavailable)return "Contributor credits could not be checked. Try again before exporting.";
 if(catalog?.enabled){
  const selected=new Set(linked.map(row=>row.contributorId));
  const excluded=new Set(options.creditExclusions??[]);
  if(catalog.candidates.some(c=>!selected.has(c.id)&&!excluded.has(c.id)))return "The contributor list changed. Reload and review newly included contributors before saving or building.";
 }
 if(!linked.length)return options;
 if(!catalog?.enabled)return "Contributor credits are unavailable. Reload or remove the linked rows before building.";
 const byId=new Map(catalog.candidates.map(c=>[c.id,c]));
 for(const row of linked){
  const c=byId.get(row.contributorId!);
  if(!c)return "Contributor credits changed. Reload and review the current contributors.";
  if(forPrint&&(!c.name||c.name!==row.name))return "A contributor has not approved this credit name or changed it. Reload, review, or remove that credit before building.";
 }
 if(!forPrint)return stripLinkedCreditNames(options);
 return {...options,credits:options.credits?.map(row=>row.contributorId?{...row,name:byId.get(row.contributorId)!.name!}:row)};
}

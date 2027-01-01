import {scriptureCollection,EXPANSION_COLLECTIONS,type ScriptureWork} from "@/data/scripture-collections";
import {editableCatalogRights} from "./catalog-rights";
import {parseProjectTranslationBase,standardTranslationSlug,type ProjectTranslationBase} from "./project-translation-base";

export type NamedProjectTranslation = {
  workId:number; workSlug:ScriptureWork; workTitle:string;
  editionId:number|null; name:string|null; revision:number;
  baseEdition:ProjectTranslationBase; /** The edition it was edited from, fixed per work. */ originalSlug:string;
  legacy:boolean; consistent:boolean;
  /** Optional explicitly saved metadata for this work edition. */
  abbreviation?:string|null; editionYear?:number|null; metadataAvailable?:boolean;
};
export type NamedTranslationState={state:"off"|"unavailable"}|{state:"ready";editable:boolean;items:NamedProjectTranslation[]};

const bible=(work:unknown):work is "tanakh"|"nt"=>work==="tanakh"||work==="nt";
/** A text whose license forbids changes is refused here even if the server offered it. */
const editableWork=(work:unknown):work is ScriptureWork=>bible(work)||EXPANSION_COLLECTIONS.some(collection=>collection.id===work&&editableCatalogRights(collection.translation));
/** The American Standard Version covers the Bible only; another collection always keeps its own base. */
const expectedOriginal=(work:ScriptureWork,base:ProjectTranslationBase)=>base==="dxt-2026"?"dxt-2026":bible(work)&&base==="asv-1901"?"asv-1901":standardTranslationSlug(work);

/** The texts the server has switched on, or null when its answer cannot be trusted. */
export function editableWorkSlugs(raw:unknown):ScriptureWork[]|null{
  if(!Array.isArray(raw)||raw.length>2+EXPANSION_COLLECTIONS.length)return null;
  const slugs=raw.map(item=>item&&typeof item==="object"?(item as {work?:unknown}).work:null);
  return slugs.every(editableWork)&&new Set(slugs).size===slugs.length?slugs:null;
}

export function normalizeNamedTranslation(raw:unknown):string|null{
  if(typeof raw!=="string")return null;
  const name=raw.trim();
  return name&&[...name].length<=120&&!/[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/u.test(name)?name:null;
}
export const MAX_TRANSLATION_ABBREVIATION=24;
export type NamedTranslationMetadata={abbreviation:string|null;editionYear:number|null};
/** Blank input clears an optional value; invalid input is not silently discarded. */
export function parseNamedTranslationMetadata(abbreviation:unknown,editionYear:unknown):NamedTranslationMetadata|null{
  let short:string|null=null,year:number|null=null;
  if(abbreviation!==null&&abbreviation!==undefined){
    if(typeof abbreviation!=="string"||/[\u0000-\u001f\u007f-\u009f\u061c\u200b\u200e\u200f\u2028-\u202e\u2060\u2066-\u2069\ufeff]/u.test(abbreviation))return null;
    const trimmed=abbreviation.trim();
    if(trimmed){if([...trimmed].length>MAX_TRANSLATION_ABBREVIATION||!/[\p{L}\p{N}]/u.test(trimmed))return null;short=trimmed;}
  }
  if(editionYear!==null&&editionYear!==undefined&&editionYear!==""){
    const value=typeof editionYear==="string"&&/^[1-9][0-9]{0,3}$/u.test(editionYear)?Number(editionYear):editionYear;
    if(typeof value!=="number"||!Number.isInteger(value)||value<1||value>9999)return null;year=value;
  }
  return {abbreviation:short,editionYear:year};
}
type IdentityLabel=Pick<NamedProjectTranslation,"name"|"workTitle"|"abbreviation"|"editionYear">;
export function fullNamedTranslationLabel(edition:IdentityLabel):string{
  const name=edition.name??"",short=edition.abbreviation&&edition.abbreviation!==name?edition.abbreviation:null;
  return [name,short?("(" + short + (edition.editionYear?" "+edition.editionYear:"") + ")"):edition.editionYear?String(edition.editionYear):""].filter(Boolean).join(" ");
}
export function compactNamedTranslationLabel(edition:IdentityLabel):string{
  return [edition.abbreviation||edition.name||"",edition.editionYear?String(edition.editionYear):""].filter(Boolean).join(" ");
}
/** Include work context even when names/abbreviations are identical; no label is an ID. */
export function namedTranslationCitationLabel(edition:IdentityLabel):string{
  return [compactNamedTranslationLabel(edition),edition.workTitle].filter(Boolean).join(" · ");
}
/** Publication credits keep full name, optional abbreviation/year and scope; source attribution remains separate. */
export function namedTranslationPublicationCredit(edition:IdentityLabel):string{
  return `Project translation (${edition.workTitle}): ${fullNamedTranslationLabel(edition)}.`;
}
export function positiveNamedId(value:unknown):number|null{
  if(typeof value==="number")return Number.isSafeInteger(value)&&value>0?value:null;
  if(typeof value!=="string"||!/^[1-9]\d{0,15}$/.test(value))return null;
  const number=Number(value);return Number.isSafeInteger(number)&&number>0?number:null;
}
export function decodeNamedTranslations(raw:unknown):NamedTranslationState{
  if(!raw||typeof raw!=="object")return {state:"off"};
  const root=raw as Record<string,unknown>;
  if(typeof root.editable!=="boolean"||!Array.isArray(root.items)||root.items.length>2+EXPANSION_COLLECTIONS.length)return {state:"unavailable"};
  const items:NamedProjectTranslation[]=[];
  for(const item of root.items){
    if(!item||typeof item!=="object")return {state:"unavailable"};
    const {workId,workSlug,workTitle,editionId,name,revision,baseEdition,originalSlug,legacy,consistent,abbreviation,editionYear}=item as Record<string,unknown>;
    const normalizedWork=positiveNamedId(workId),normalizedEdition=editionId===null?null:positiveNamedId(editionId);
    const base=parseProjectTranslationBase(baseEdition);
    const metadataAvailable=root.metadataAvailable===true;
    const metadata=parseNamedTranslationMetadata(abbreviation,editionYear);
    if(!normalizedWork||!editableWork(workSlug)||typeof workTitle!=="string"||!workTitle.trim()
      ||(editionId!==null&&normalizedEdition===null)||typeof revision!=="number"||!Number.isSafeInteger(revision)||revision<0
      ||(normalizedEdition===null?(name!==null||revision!==0):(!normalizeNamedTranslation(name)||revision<1))
      ||!metadata||metadataAvailable&&(abbreviation===undefined||editionYear===undefined||abbreviation!==metadata.abbreviation||editionYear!==metadata.editionYear)||!normalizedEdition&&(metadata.abbreviation!==null||metadata.editionYear!==null)
      ||!base||originalSlug!==expectedOriginal(workSlug,base)
      ||typeof legacy!=="boolean"||typeof consistent!=="boolean"||items.some(x=>x.workId===normalizedWork||x.workSlug===workSlug))return {state:"unavailable"};
    items.push({workId:normalizedWork,workSlug,workTitle,editionId:normalizedEdition,name:name as string|null,revision,baseEdition:base,originalSlug:originalSlug as string,legacy,consistent,...(metadataAvailable?{...metadata,metadataAvailable:true}:{})});
  }
  return {state:"ready",editable:root.editable,items};
}
export function originalNamedTranslationLabel(edition:NamedProjectTranslation){
  if(edition.originalSlug==="web")return "World English Bible";
  if(edition.originalSlug==="jps-1917")return "JPS 1917";
  if(edition.originalSlug==="asv-1901")return "American Standard Version (1901)";
  if(edition.originalSlug==="dxt-2026")return "DrashX Translation (DXT 2026)";
  return scriptureCollection(edition.workSlug)?.translationTitle??edition.workTitle;
}

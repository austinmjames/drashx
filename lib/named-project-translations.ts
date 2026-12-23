import {parseProjectTranslationBase,type ProjectTranslationBase} from "./project-translation-base";

export type NamedProjectTranslation = {
  workId:number; workSlug:"tanakh"|"nt"; workTitle:string;
  editionId:number|null; name:string|null; revision:number;
  baseEdition:ProjectTranslationBase; originalSlug:"jps-1917"|"web"|"asv-1901";
  legacy:boolean; consistent:boolean;
};
export type NamedTranslationState={state:"off"|"unavailable"}|{state:"ready";editable:boolean;items:NamedProjectTranslation[]};

export function normalizeNamedTranslation(raw:unknown):string|null{
  if(typeof raw!=="string")return null;
  const name=raw.trim();
  return name&&[...name].length<=120&&!/[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/u.test(name)?name:null;
}
export function positiveNamedId(value:unknown):number|null{
  if(typeof value==="number")return Number.isSafeInteger(value)&&value>0?value:null;
  if(typeof value!=="string"||!/^[1-9]\d{0,15}$/.test(value))return null;
  const number=Number(value);return Number.isSafeInteger(number)&&number>0?number:null;
}
export function decodeNamedTranslations(raw:unknown):NamedTranslationState{
  if(!raw||typeof raw!=="object")return {state:"off"};
  const root=raw as Record<string,unknown>;
  if(typeof root.editable!=="boolean"||!Array.isArray(root.items)||root.items.length>2)return {state:"unavailable"};
  const items:NamedProjectTranslation[]=[];
  for(const item of root.items){
    if(!item||typeof item!=="object")return {state:"unavailable"};
    const {workId,workSlug,workTitle,editionId,name,revision,baseEdition,originalSlug,legacy,consistent}=item as Record<string,unknown>;
    const normalizedWork=positiveNamedId(workId),normalizedEdition=editionId===null?null:positiveNamedId(editionId);
    const base=parseProjectTranslationBase(baseEdition);
    if(!normalizedWork||(workSlug!=="tanakh"&&workSlug!=="nt")||typeof workTitle!=="string"||!workTitle.trim()
      ||(editionId!==null&&normalizedEdition===null)||typeof revision!=="number"||!Number.isSafeInteger(revision)||revision<0
      ||(normalizedEdition===null?(name!==null||revision!==0):(!normalizeNamedTranslation(name)||revision<1))
      ||!base||originalSlug!==(base==="asv-1901"?"asv-1901":workSlug==="tanakh"?"jps-1917":"web")
      ||typeof legacy!=="boolean"||typeof consistent!=="boolean"||items.some(x=>x.workId===normalizedWork||x.workSlug===workSlug))return {state:"unavailable"};
    items.push({workId:normalizedWork,workSlug,workTitle,editionId:normalizedEdition,name:name as string|null,revision,baseEdition:base,originalSlug:originalSlug as NamedProjectTranslation["originalSlug"],legacy,consistent});
  }
  return {state:"ready",editable:root.editable,items};
}
export function originalNamedTranslationLabel(edition:NamedProjectTranslation){
  return edition.originalSlug==="web"?"World English Bible":edition.originalSlug==="jps-1917"?"JPS 1917":"American Standard Version (1901)";
}

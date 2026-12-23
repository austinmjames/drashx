/** BCP 47 language tags, not country codes. Existing storage normalizes to
 * lower case; UI uses canonical casing (e.g. es-MX) and full language names. */
export function canonicalLanguageTag(value:unknown):string|null{
 if(typeof value!=="string"||value.length>63||!/^([a-z]{2,8})(-[a-z0-9]{1,8})*$/i.test(value))return null;
 try{
  const tag=Intl.getCanonicalLocales(value)[0];if(!tag)return null;
  const base=tag.split("-")[0];
  // Reject common country-code substitutions such as MX. A valid rare
  // three-letter language can predate its CLDR full-name entry.
  if(base.length===2&&!new Intl.DisplayNames(["en"],{type:"language",fallback:"none"}).of(base))return null;
  return tag;
 }catch{return null;}
}
export function languageName(tag:string):string{
 const canonical=canonicalLanguageTag(tag);if(!canonical)return "Unknown language";
 if(canonical==="hbo")return "Ancient Hebrew";
 if(canonical==="grc")return "Ancient Greek";
 try{return new Intl.DisplayNames(["en"],{type:"language"}).of(canonical)??canonical;}catch{return canonical;}
}
export function englishLanguage(tag:string){return canonicalLanguageTag(tag)?.split("-")[0]==="en";}
export function languageDirection(tag:string,stored?:"rtl"|"ltr"):"rtl"|"ltr"{
 const canonical=canonicalLanguageTag(tag);
 if(!canonical)return stored??"ltr";
 const parts=canonical.split("-");
 if(parts.includes("Latn"))return "ltr";
 if(parts.includes("Arab")||parts.includes("Hebr")||["he","hbo","ar","fa","ur","yi","arc","syr","dv","ps"].includes(parts[0]))return "rtl";
 return parts[0]==="grc"?"ltr":stored??"ltr";
}
export type LanguageAvailability={original:string;languages:{tag:string;name:string}[];readableUnits:number;englishUnits:number;english:"none"|"partial"|"complete"|"unknown";badge:{text:string;label:string}|null};
export function languageAvailability(original:unknown,languages:readonly unknown[],readableUnits:number,englishUnits:number):LanguageAvailability|null{
 const originalTag=canonicalLanguageTag(original);
 if(!originalTag||!Number.isSafeInteger(readableUnits)||readableUnits<0||!Number.isSafeInteger(englishUnits)||englishUnits<0||englishUnits>readableUnits)return null;
 if(languages.some(tag=>!canonicalLanguageTag(tag)))return null;
 const tags=[...new Set(languages.flatMap(value=>{const tag=canonicalLanguageTag(value);return tag?[tag]:[];}))].sort((a,b)=>Number(b===originalTag)-Number(a===originalTag)||a.localeCompare(b));
 // Do not infer that a manifest's declared language is actually loaded.
 if((readableUnits>0)!==(tags.length>0))return null;
 const hasEnglish=tags.some(englishLanguage);
 const english=readableUnits===0?"unknown":englishUnits===0?"none":englishUnits===readableUnits?"complete":"partial";
 if((englishUnits>0)!==hasEnglish)return null;
 const availableTag=tags.includes(originalTag)?originalTag:tags[0];
 const badge=english==="none"&&availableTag?{text:availableTag.toUpperCase(),label:`${languageName(availableTag)}${availableTag===originalTag?" original":" available"}; no English translation available`}:null;
 return {original:originalTag,languages:tags.map(tag=>({tag,name:languageName(tag)})),readableUnits,englishUnits,english,badge};
}
export function passageLanguageAvailability(original:unknown,texts:readonly {language_code:unknown;body:unknown}[]){
 const languages=texts.filter(t=>typeof t.body==="string"&&t.body.trim()).map(t=>t.language_code);
 return languageAvailability(original,languages,languages.length?1:0,languages.some(tag=>englishLanguage(String(tag)))?1:0);
}

function validSourceUrl(value:unknown):value is string{
 if(typeof value!=="string"||value.length>2000||/[\u0000-\u0020\u007f\\]/u.test(value)||!value.startsWith("https://"))return false;
 try{const url=new URL(value);return url.protocol==="https:"&&!!url.hostname&&!url.username&&!url.password;}catch{return false;}
}
/** Validate an import manifest before any public rows are written. The source
 * version, licensing and attribution must be independently verified by the
 * importer; this rejects missing/ambiguous metadata, not a rights certificate. */
export function validateSectionSourceImport(value:unknown){
 if(!value||typeof value!=="object")return null;
 const row=value as {language?:unknown;direction?:unknown;license?:unknown;sourceUrl?:unknown;sourceVersion?:unknown;attribution?:unknown;texts?:unknown};
 const language=canonicalLanguageTag(row.language);
 if(!language||["und","mul","zxx"].includes(language.split("-")[0])||(row.direction!=="rtl"&&row.direction!=="ltr")||languageDirection(language,row.direction)!==row.direction||
   !["public-domain","cc-by-4.0"].includes(String(row.license))||typeof row.sourceVersion!=="string"||!row.sourceVersion.trim()||
   !validSourceUrl(row.sourceUrl)||typeof row.attribution!=="string"||!row.attribution.trim()||
   !Array.isArray(row.texts)||!row.texts.length)return null;
 const seen=new Set<string>(),texts:{language_code:string;direction:"rtl"|"ltr";body:string}[]=[];
 for(const text of row.texts){
  const tag=canonicalLanguageTag(text?.language_code);
  if(!tag||seen.has(tag)||typeof text.body!=="string"||!text.body.trim()||(text.direction!=="rtl"&&text.direction!=="ltr")||
   languageDirection(tag,text.direction)!==text.direction)return null;
  seen.add(tag);texts.push({language_code:tag.toLowerCase(),direction:text.direction,body:text.body});
 }
 if(!seen.has(language))return null;
 return {language:language.toLowerCase(),direction:row.direction,license:row.license,sourceUrl:row.sourceUrl,sourceVersion:row.sourceVersion,attribution:row.attribution,texts};
}

/** A section text is original only when its actual language matches the declared source. */
export function sectionTextRole(original:unknown,language:unknown):"original"|"translation" {
 const source=canonicalLanguageTag(original), actual=canonicalLanguageTag(language);
 return source!==null&&actual===source?"original":"translation";
}

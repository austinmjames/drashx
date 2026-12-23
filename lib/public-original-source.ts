import {canonicalLanguageTag, languageDirection} from "./language-availability";
export type PublicOriginalChoice={slug:string;title:string;version:string;language:string;direction:"ltr"|"rtl";license:"public-domain"|"cc-by-4.0";sourceUrl:string;licenseUrl:string;attribution:string};
export type PublicOriginalTexts=Record<string,string>;
export type OriginalEdition=PublicOriginalChoice&{evidenceUrl:string;reviewedAt:string;books:{slug:string;sha256:string}[]};
export function isOriginalEditionSlug(value:unknown):value is string{return typeof value==="string"&&value.length<=80&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)&&!["default","canonical"].includes(value);}
export function originalSourcePreferenceKey(book:string,project?:string){return isOriginalEditionSlug(book)&&(!project||/^[a-z0-9-]{1,100}$/.test(project))?`drashx-original-source:${project?`project:${project}`:"public"}:${book}`:null;}
export function sourceEditionText(texts:PublicOriginalTexts|undefined,slug:string){return isOriginalEditionSlug(slug)&&texts&&Object.hasOwn(texts,slug)?texts[slug]:undefined;}
function safeText(value:unknown,max:number):value is string{return typeof value==="string"&&value.trim().length>0&&value.length<=max&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(value);}
function httpsUrl(value:unknown):value is string{if(typeof value!=="string"||value.length>2000||!value.startsWith("https://")||/[\u0000-\u0020\u007f\\]/u.test(value))return false;try{const url=new URL(value);return url.protocol==="https:"&&!!url.hostname&&!url.username&&!url.password;}catch{return false;}}
/** Only committed, independently reviewed public-display editions are accepted.
 * A passing manifest is a structural check, not legal clearance. */
export function parseOriginalEdition(value:unknown):OriginalEdition|null{
 if(!value||typeof value!=="object"||Array.isArray(value))return null;
 const v=value as Record<string,unknown>,language=canonicalLanguageTag(v.language);
 if(!isOriginalEditionSlug(v.slug)||!safeText(v.title,200)||!safeText(v.version,160)||!language||["und","mul","zxx"].includes(language.split("-")[0])||
    (v.direction!=="ltr"&&v.direction!=="rtl")||languageDirection(language,v.direction)!==v.direction||
    (v.license!=="public-domain"&&v.license!=="cc-by-4.0")||v.rights!=="public-display-reviewed"||v.territory!=="worldwide-reviewed"||v.alignment!=="canonical-osis-reviewed"||
    !httpsUrl(v.sourceUrl)||!httpsUrl(v.licenseUrl)||!httpsUrl(v.evidenceUrl)||!safeText(v.attribution,1000)||
    typeof v.reviewedAt!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v.reviewedAt)||!Number.isFinite(Date.parse(v.reviewedAt))||new Date(v.reviewedAt).toISOString().slice(0,10)!==v.reviewedAt||
    !Array.isArray(v.books)||!v.books.length||v.books.length>100)return null;
 const books:OriginalEdition["books"]=[],seen=new Set<string>();
 for(const book of v.books){if(!book||!isOriginalEditionSlug(book.slug)||typeof book.sha256!=="string"||! /^[a-f0-9]{64}$/.test(book.sha256)||seen.has(book.slug))return null;seen.add(book.slug);books.push({slug:book.slug,sha256:book.sha256});}
 return {slug:v.slug,title:v.title,version:v.version,language,direction:v.direction,license:v.license,sourceUrl:v.sourceUrl,licenseUrl:v.licenseUrl,attribution:v.attribution,evidenceUrl:v.evidenceUrl,reviewedAt:v.reviewedAt,books};
}
export function publicOriginalChoice(edition:OriginalEdition):PublicOriginalChoice{
 const {slug,title,version,language,direction,license,sourceUrl,licenseUrl,attribution}=edition;return {slug,title,version,language,direction,license,sourceUrl,licenseUrl,attribution};
}
/** A complete file is rejected rather than guessing at duplicates or mismatched coordinates. */
export function parseOriginalRows(value:unknown,canonical:ReadonlySet<string>):Map<string,string>|null{
 if(!Array.isArray(value)||!value.length||value.length>canonical.size)return null;
 const rows=new Map<string,string>();
 for(const item of value){if(!item||typeof item!=="object"||typeof item.osisId!=="string"||!canonical.has(item.osisId)||rows.has(item.osisId)||!safeText(item.text,10000))return null;rows.set(item.osisId,item.text);}
 return rows;
}

import {isPublicWorkId,isWorkKind,publicWorkPath,type PublishedWork,type WorkKind} from "./public-work-publication";
const graphemes=new Intl.Segmenter(undefined,{granularity:"grapheme"});
const plain=(value:string)=>value.replace(/\p{Cc}/gu," ").replace(/\p{Cf}/gu,c=>c==="\u200d"||c==="\u200c"?c:"").replace(/\s+/gu," ").trim();
export function clipShareText(value:string,max:number){
 const text=plain(value);const units=Array.from(graphemes.segment(text),x=>x.segment);
 if(units.length<=max)return text;
 const prefix=units.slice(0,Math.max(1,max-1)).join("");
 const boundary=prefix.lastIndexOf(" ");
 return (boundary>prefix.length*0.65?prefix.slice(0,boundary):prefix).trimEnd()+"…";
}
/** Snapshot body is plain manuscript text; strip the editor's reserved inline
 * footnote markers and formatting delimiters rather than copying footnote text. */
export const plainWorkText=(body:string)=>body.replace(/\{\{fn:[0-9]+\}\}/g,"").replace(/\*\*([^*]+)\*\*/g,"$1").replace(/__([^_]+)__/g,"$1").replace(/\*([^*]+)\*/g,"$1");
export function publicWorkExcerpt(body:string,max=140){
 return clipShareText(plainWorkText(body),max);
}
export function publicWorkShareTitle(kind:WorkKind,title:string,reference:string){
 const clean=plain(title);return clean||(kind==="commentary"&&plain(reference)?"Commentary on "+plain(reference):kind==="commentary"?"Untitled commentary":"Untitled article");
}
export function publicShareHashtag(value:string|null|undefined){
 if(!value)return null;
 const clean=value.normalize("NFKC").replace(/[^\p{L}\p{N}\p{M}_]/gu,"");
 if(!/[\p{L}\p{N}]/u.test(clean))return null;
 return "#"+Array.from(graphemes.segment(clean),x=>x.segment).slice(0,40).join("");
}
export type ShareVerseText={english:string|null;original:string|null;reference:string;translationTitle:string};
export type ShareVerseChoice="none"|"english"|"original"|"both";
export type ShareKind=WorkKind|"map"|"timeline";
export const isShareKind=(value:unknown):value is ShareKind=>value==="map"||value==="timeline"||isWorkKind(value);
export type PublicShareData={url:string;title:string;kind:ShareKind;reference:string;excerpt:string;projectTag:string|null;religionTag?:string|null;verseText?:ShareVerseText|null};
export function approvedWorkShareData(work:PublishedWork,origin:string,approvedProjectTitle?:string|null):PublicShareData|null{
 if(!isPublicWorkId(work.id))return null;
 let url:URL;try{const parsed=new URL(origin);if(!["https:","http:"].includes(parsed.protocol)||parsed.username||parsed.password)return null;url=new URL(publicWorkPath(work.id),parsed.origin);}catch{return null;}
 return{url:url.href,title:publicWorkShareTitle(work.kind,work.title,work.reference),kind:work.kind,reference:plain(work.reference),excerpt:publicWorkExcerpt(work.body,140),projectTag:publicShareHashtag(approvedProjectTitle)};
}
/** The hashtags a share starts with: those its author approved, or an already public project's name.
 * Nothing is inferred from a private profile or a book. */
export const shareHashtags=(data:PublicShareData)=>[data.religionTag,data.projectTag?.slice(1)].filter((tag):tag is string=>!!tag);
export function composePublicWorkShare(data:PublicShareData,options:{tags?:readonly string[];verse?:ShareVerseChoice}={}){
 const tags=[...(options.tags??[]).map(publicShareHashtag),"#drashx"].filter((v):v is string=>!!v);
 const verse=data.kind==="commentary"?data.verseText:null;
 const quote=verse&&options.verse&&options.verse!=="none"?[
  (options.verse==="english"||options.verse==="both")&&verse.english?`${verse.reference} (${verse.translationTitle}): ${verse.english}`:null,
  (options.verse==="original"||options.verse==="both")&&verse.original?`${verse.reference} (original): ${verse.original}`:null
 ].filter(Boolean).join("\n"):null;
 return [data.kind==="commentary"?`A deeper look at ${data.reference}`:data.title,data.excerpt,quote,"Read more on DrashX.",[...new Set(tags.map(t=>t.toLowerCase()))].map(t=>tags.find(x=>x.toLowerCase()===t)).join(" ")].filter(Boolean).join("\n\n");
}
export function xPublicWorkShareUrl(data:PublicShareData,text:string){
 const url=new URL("https://twitter.com/intent/tweet");url.searchParams.set("url",data.url);
 // Keep useful content and tags within the usual 280-character text budget,
 // reserving 24 characters for the separately supplied URL + separator.
 const normalized=text.replace(/\r\n/g,"\n").trim();const chars=Array.from(graphemes.segment(normalized),x=>x.segment);
 const cta="\n\nRead more on DrashX.";
 const clipped=chars.length<=256?normalized:normalized.includes(cta)?clipShareText(normalized.replace(cta,""),256-[...graphemes.segment(cta)].length)+cta:clipShareText(normalized,256);
 url.searchParams.set("text",clipped);
 return url.href;
}
export async function nativePublicWorkShare(share:((value:ShareData)=>Promise<void>)|undefined,data:PublicShareData,text:string):Promise<"shared"|"cancelled"|"fallback">{
 if(!share)return "fallback";
 try{await share({title:data.title,text,url:data.url});return "shared";}catch(e){return e&&typeof e==="object"&&"name" in e&&e.name==="AbortError"?"cancelled":"fallback";}
}

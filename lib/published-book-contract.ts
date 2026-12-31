/** AUS-284: provider-free public book listing contract, not an affiliate integration.
 * Only direct US Amazon product links. Never fetch URLs or keep query/fragment.
 * Callers must obtain fresh explicit owner consent to the normalized link. */
export const PUBLISHED_BOOK_URL_MAX=1000;
export const SHOWCASE_MIN_BOOKS=3;
const canonical=/^https:\/\/www\.amazon\.com\/dp\/[A-Z0-9]{10}$/;
export function normalizePublishedBookUrl(input:unknown):string|null{
 if(typeof input!=="string"||input.length>PUBLISHED_BOOK_URL_MAX||!/^[!-~]+$/.test(input)||input.includes("\\"))return null;
 // Parse literal authority/path, not browser-normalized dot segments, ports,
 // credentials or Unicode hosts. Slug is optional, never stored.
 const match=input.match(/^https:\/\/(?:www\.)?amazon\.com\/(?:(?:[A-Za-z0-9_-]+\/)?dp|gp\/product)\/([A-Za-z0-9]{10})\/?(?:[?#].*)?$/i);
 if(!match)return null;
 return "https://www.amazon.com/dp/"+match[1].toUpperCase();
}
export function isCanonicalPublishedBookUrl(input:unknown):input is string{
 return typeof input==="string"&&input.length===36&&canonical.test(input);
}
const text=(x:unknown,max:number,min=1):x is string=>typeof x==="string"&&[...x].length<=max&&[...x.trim()].length>=min&&!/[\p{Cc}\p{Cs}]/u.test(x);
const revision=(x:unknown):x is number=>typeof x==="number"&&Number.isSafeInteger(x)&&x>=0;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==="object"&&!Array.isArray(x);
export type PublishedBookCard={publicId:string;url:string;title:string;authorName:string;blurb:string};
export function decodePublishedBookCard(raw:unknown):PublishedBookCard|null{
 if(!record(raw)||typeof raw.public_id!=="string"||raw.public_id.length!==36||!uuid.test(raw.public_id)||!isCanonicalPublishedBookUrl(raw.url)
  ||!text(raw.title,200)||!text(raw.author_name,160)||!text(raw.blurb,600,0))return null;
 return {publicId:raw.public_id,url:raw.url,title:raw.title,authorName:raw.author_name,blurb:raw.blurb};
}
export function decodePublishedBookShowcase(raw:unknown):PublishedBookCard[]|null{
 if(!Array.isArray(raw)||raw.length<SHOWCASE_MIN_BOOKS||raw.length>100)return null;
 const result:PublishedBookCard[]=[];
 const ids=new Set<string>(),urls=new Set<string>();
 for(const item of raw){
  const card=decodePublishedBookCard(item);
  if(!card||ids.has(card.publicId)||urls.has(card.url))return null;
  ids.add(card.publicId);urls.add(card.url);result.push(card);
 }
 return result;
}
export type PublishedBookOwnerState={enabled:boolean;published:boolean;revision:number;url:string|null;title:string|null;authorName:string|null;blurb:string|null;showcaseRequested:boolean;reviewed:boolean};
export function decodePublishedBookOwnerState(raw:unknown):PublishedBookOwnerState|null{
 if(!record(raw)||typeof raw.enabled!=="boolean"||typeof raw.published!=="boolean"||!revision(raw.revision)||typeof raw.showcase_requested!=="boolean"||typeof raw.reviewed!=="boolean")return null;
 if(raw.url===null){
  if(raw.title!==null||raw.author_name!==null||raw.blurb!==null||raw.showcase_requested||raw.reviewed)return null;
  return {enabled:raw.enabled,published:raw.published,revision:raw.revision,url:null,title:null,authorName:null,blurb:null,showcaseRequested:false,reviewed:false};
 }
 if(!isCanonicalPublishedBookUrl(raw.url)||raw.revision===0||!raw.published||!text(raw.title,200)||!text(raw.author_name,160)||!text(raw.blurb,600,0))return null;
 return {enabled:raw.enabled,published:raw.published,revision:raw.revision,url:raw.url,title:raw.title,authorName:raw.author_name,blurb:raw.blurb,showcaseRequested:raw.showcase_requested,reviewed:raw.reviewed};
}

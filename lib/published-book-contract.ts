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
export type PublishedBookOwnerState={enabled:boolean;published:boolean;revision:number;url:string|null;title:string|null;authorName:string|null;blurb:string|null;showcaseRequested:boolean;reviewed:boolean;declinedReason:string|null};
export function decodePublishedBookOwnerState(raw:unknown):PublishedBookOwnerState|null{
 if(!record(raw)||typeof raw.enabled!=="boolean"||typeof raw.published!=="boolean"||!revision(raw.revision)||typeof raw.showcase_requested!=="boolean"||typeof raw.reviewed!=="boolean")return null;
 if(raw.declined_reason!==null&&!text(raw.declined_reason,300)||raw.reviewed&&raw.declined_reason!==null)return null;
 if(raw.url===null){
  if(raw.title!==null||raw.author_name!==null||raw.blurb!==null||raw.showcase_requested||raw.reviewed||raw.declined_reason!==null)return null;
  return {enabled:raw.enabled,published:raw.published,revision:raw.revision,url:null,title:null,authorName:null,blurb:null,showcaseRequested:false,reviewed:false,declinedReason:null};
 }
 if(!isCanonicalPublishedBookUrl(raw.url)||raw.revision===0||!raw.published||!text(raw.title,200)||!text(raw.author_name,160)||!text(raw.blurb,600,0))return null;
 return {enabled:raw.enabled,published:raw.published,revision:raw.revision,url:raw.url,title:raw.title,authorName:raw.author_name,blurb:raw.blurb,showcaseRequested:raw.showcase_requested,reviewed:raw.reviewed,declinedReason:raw.declined_reason as string|null};
}
/** What a reviewer sees. The revision is the exact one their decision applies to. */
export type PublishedBookReview=PublishedBookCard&{projectId:number;revision:number;showcaseRequested:boolean;workKey:string|null;declinedReason:string|null;reviewEvidence:PublishedBookEvidence|null};
export const PUBLISHED_BOOK_REVIEW_CHECKS=[
 {key:"product",label:"The live product is a book"},
 {key:"title_author",label:"The title and credited author match"},
 {key:"owner_authority",label:"The project owner has authority to list it"},
 {key:"project_match",label:"The book is associated with this project"},
 {key:"same_work",label:"The same work key is used across editions"},
] as const;
export type PublishedBookEvidence=Record<(typeof PUBLISHED_BOOK_REVIEW_CHECKS)[number]["key"],true>&{note:string};
export function decodePublishedBookEvidence(raw:unknown):PublishedBookEvidence|null{
 if(!record(raw)||Object.keys(raw).length!==6||PUBLISHED_BOOK_REVIEW_CHECKS.some(({key})=>raw[key]!==true)||!text(raw.note,500,10))return null;
 return {...Object.fromEntries(PUBLISHED_BOOK_REVIEW_CHECKS.map(({key})=>[key,true])),note:raw.note.trim()} as PublishedBookEvidence;
}
export type PublishedBookDecision={action:"approve";workKey:string;evidence:PublishedBookEvidence}|{action:"decline";reason:string}|{action:"reopen"};
export function validatePublishedBookDecision(raw:unknown):PublishedBookDecision|null{
 if(!record(raw))return null;
 if(raw.action==="approve"&&isPublishedBookWorkKey(raw.workKey)){
  const evidence=decodePublishedBookEvidence(raw.evidence);return evidence?{action:"approve",workKey:raw.workKey,evidence}:null;
 }
 if(raw.action==="decline"&&text(raw.reason,300))return {action:"decline",reason:raw.reason.trim()};
 return raw.action==="reopen"?{action:"reopen"}:null;
}
export const PUBLISHED_BOOK_REVIEW_PAGE=50;
const workKey=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const isPublishedBookWorkKey=(x:unknown):x is string=>typeof x==="string"&&x.length<=120&&workKey.test(x);
/** A first suggestion only. The reviewer reuses one key for every edition of the same book. */
export function suggestWorkKey(title:string,author:string):string{
 return `${title} ${author}`.normalize("NFKD").toLowerCase().replace(/\p{M}/gu,"").replace(/[^a-z0-9]+/g,"-").slice(0,120).replace(/^-+|-+$/g,"");
}
export function decodePublishedBookReviews(raw:unknown):PublishedBookReview[]|null{
 if(!Array.isArray(raw)||raw.length>PUBLISHED_BOOK_REVIEW_PAGE+1)return null;
 const result:PublishedBookReview[]=[];
 for(const item of raw){
  const card=decodePublishedBookCard(item);if(!card)return null;
  const {project_id:id,revision:at,showcase_requested:showcase,reviewed,work_key:key,declined_reason:reason,review_evidence:evidence}=item as Record<string,unknown>;
  if(!revision(id)||id<1||!revision(at)||at<1||typeof showcase!=="boolean"||typeof reviewed!=="boolean"||(reviewed?!isPublishedBookWorkKey(key):key!==null)||reason!==null&&!text(reason,300)||reviewed&&reason!==null)return null;
  const safeEvidence=decodePublishedBookEvidence(evidence);if(reviewed?!safeEvidence:evidence!==null)return null;
  result.push({...card,projectId:id,revision:at,showcaseRequested:showcase,workKey:reviewed?key as string:null,declinedReason:reason as string|null,reviewEvidence:safeEvidence});
 }
 return result;
}
export type PublishedBookInput={url:string;title:string;authorName:string;blurb:string;showcase:boolean};
/** The exact values that will be saved, or null. The description is one paragraph. The database checks them again. */
export function validatePublishedBookInput(raw:unknown):PublishedBookInput|null{
 if(!record(raw)||typeof raw.showcase!=="boolean"||typeof raw.title!=="string"||typeof raw.authorName!=="string"||typeof raw.blurb!=="string")return null;
 const url=normalizePublishedBookUrl(typeof raw.url==="string"?raw.url.trim():raw.url),title=raw.title.trim(),authorName=raw.authorName.trim(),blurb=raw.blurb.trim().replace(/\s*[\r\n]+\s*/g," ");
 return url&&text(title,200)&&text(authorName,160)&&text(blurb,600,0)?{url,title,authorName,blurb,showcase:raw.showcase}:null;
}
export const sameBook=(state:PublishedBookOwnerState,book:PublishedBookInput)=>state.url===book.url&&state.title===book.title&&state.authorName===book.authorName&&state.blurb===book.blurb&&state.showcaseRequested===book.showcase;

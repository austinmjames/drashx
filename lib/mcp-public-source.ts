import {createHash} from "node:crypto";
import {offlinePublicBook} from "./offline-public-catalog";
import {parseReference} from "./references";
import {parseMcpToolCall,type McpToolCall} from "./mcp-tool-contract";

/** Only the independently reviewed public, distributable 66-book corpus.
 * Future catalog additions never automatically become MCP sources. */
const CORE_BOOKS:Readonly<Record<string,readonly string[]>>={
 tanakh:["Gen","Exod","Lev","Num","Deut","Josh","Judg","1Sam","2Sam","1Kgs","2Kgs","Isa","Jer","Ezek","Hos","Joel","Amos","Obad","Jonah","Mic","Nah","Hab","Zeph","Hag","Zech","Mal","Ps","Prov","Job","Song","Ruth","Lam","Eccl","Esth","Dan","Ezra","Neh","1Chr","2Chr"],
 nt:["Matt","Mark","Luke","John","Acts","Rom","1Cor","2Cor","Gal","Eph","Phil","Col","1Thess","2Thess","1Tim","2Tim","Titus","Phlm","Heb","Jas","1Pet","2Pet","1John","2John","3John","Jude","Rev"]
};
const MAX_BYTES=48_000;
type PublicBook=NonNullable<ReturnType<typeof offlinePublicBook>>;
type Verse=PublicBook["verses"][number];
export type PublicMcpVerse={osis:string;chapter:number;verse:number;original:string;sourceTextHash:string};
export type PublicMcpResult={book:{slug:string;title:string;work:string;languageCode:string;direction:"rtl"|"ltr"};source:{title:string;license:string;sourceUrl:string;credit:string};verses:PublicMcpVerse[];hasMore:boolean};
const byteLength=(value:unknown)=>Buffer.byteLength(JSON.stringify(value),"utf8");
const sourceHash=(original:string)=>"sha256:"+createHash("sha256").update(original,"utf8").digest("hex");
function bookFor(slug:string):PublicBook|null{
 const b=offlinePublicBook(slug);
 if(!b||!Object.hasOwn(CORE_BOOKS,b.book.work)||!CORE_BOOKS[b.book.work].includes(b.book.osis)||b.attributions[0]?.license!=="cc-by-4.0"||
  !b.attributions[0].credit||!b.attributions[0].sourceUrl.startsWith("https://"))return null;
 return b;
}
function eligible(v:Verse):boolean{
 return !v.omittedInBase&&typeof v.original==="string"&&!!v.original.trim()&&Number.isSafeInteger(v.number)&&v.number>0&&
  /^[1-4]?[A-Za-z][A-Za-z0-9]{0,15}\.[1-9][0-9]{0,2}\.[1-9][0-9]{0,2}$/u.test(v.osisId);
}
function projection(book:PublicBook,rows:Verse[],limit:number,more=false):PublicMcpResult{
 const result:PublicMcpResult={book:{slug:book.book.slug,title:book.book.title,work:book.book.work,
   languageCode:book.book.languageCode,direction:book.book.direction},source:{...book.attributions[0]},verses:[],hasMore:more};
 for(const v of rows){
  if(result.verses.length>=limit){result.hasMore=true;break;}
  const row={osis:v.osisId,chapter:v.chapter,verse:v.number,original:v.original,sourceTextHash:sourceHash(v.original)};
  if(byteLength({...result,verses:[...result.verses,row]})>MAX_BYTES){result.hasMore=true;break;}
  result.verses.push(row);
 }
 return result;
}
/** Exact original text only. Refuse a requested range with any missing,
 * omitted, split or ambiguous verse instead of silently substituting an edition. */
function exact(book:PublicBook,chapter:number,start:number,end:number):Verse[]|null{
 const result:Verse[]=[];
 for(let n=start;n<=end;n++){
  const matches=book.verses.filter(v=>v.chapter===chapter&&v.number===n);
  if(matches.length!==1||!eligible(matches[0]))return null;
  result.push(matches[0]);
 }
 return result;
}
const fold=(value:string)=>value.normalize("NFD").replace(/\p{M}/gu,"").replace(/ς/g,"σ").toLocaleLowerCase("en").replace(/\s+/gu," ").trim();
export function runMcpPublicSource(input:McpToolCall):PublicMcpResult|null{
 const call=parseMcpToolCall(input?.name,input?.args,["scripture:read"]);if(!call)return null;
 if(call.name==="get_verse_original"){
  const a=call.args,b=bookFor(a.bookSlug);if(!b)return null;
  const rows=exact(b,a.chapter,a.verseStart,a.verseEnd??a.verseStart);
  return rows?projection(b,rows,20):null;
 }
 if(call.name!=="search_passages")return null;
 const a=call.args,limit=a.limit??10;
 if(a.mode==="reference"){
  // Explicit numeric single-chapter reference; shared parser resolves book alias.
  // Never use its reversed-range clamping or infer English numbering.
  const match=/^(.{1,100}?)\s+(\d{1,3})\s*:\s*(\d{1,3})(?:\s*[-–—]\s*(\d{1,3}))?$/u.exec(a.query.trim());
  if(!match)return null;
  const [_,name,ch,start,end]=match;
  const c=Number(ch),s=Number(start),e=end?Number(end):s;
  if(c<1||c>200||s<1||e<s||e>300||e-s>=20)return null;
  const ref=parseReference(`${name} ${c}:${s}${end?"-"+e:""}`);
  if(!ref||ref.chapter!==c||ref.verseStart!==s||ref.verseEnd!==e||(a.bookSlug&&a.bookSlug!==ref.slug))return null;
  const b=bookFor(ref.slug);if(!b)return null;const rows=exact(b,c,s,e);
  return rows?projection(b,rows,limit):null;
 }
 if(!a.bookSlug)return null;
 const b=bookFor(a.bookSlug);if(!b)return null;
 const needle=fold(a.query);if(Array.from(needle).length<2)return null;
 const matches:Verse[]=[];
 // Search only a selected bounded book; no global user-content scan.
 for(const v of b.verses){if(eligible(v)&&fold(v.original).includes(needle)){matches.push(v);if(matches.length>limit)break;}}
 return projection(b,matches,limit);
}

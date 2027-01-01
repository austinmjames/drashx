import {parseHebrewNumber,parseReference,referenceLabel,type ParsedReference} from "./references";
import {canonicalVerseAddresses,type VerseNumbering} from "./verse-numbering";
import type {ImportVerse} from "./project-import-csv";

/** Stage 1 only: local, plain-text extraction review. No image or provider access. */
export const PHOTO_NOTE_LIMITS={codePoints:80_000,lines:500,rows:200,body:20_000,range:100} as const;
export const PHOTO_NOTE_EXTRACTION_PROMPT=
  "Transcribe only my handwritten scripture notes from the photo. Preserve exactly the words, original-language letters, Hebrew pointing, Greek accents, punctuation, and verse references you can actually see. Do not add commentary, translate, correct spelling, invent a verse reference, or supply missing words. Mark illegible text as [unclear]. Use one Markdown bullet per note in the form 'Genesis 1:1 — note text' or 'Genesis 1:1-3 — note text'. If no complete book, chapter and verse is visible, use '[unanchored] — note text'. If the numbering system is explicitly identified, prefix the reference with 'Hebrew:' or 'English:'; otherwise leave it unmarked. Keep two notes at the same verse as separate bullets. Return only the transcribed notes, not JSON. The author will review the transcription before importing it.";
export type PhotoNoteReason="missing-reference"|"malformed-reference"|"ambiguous-range"|"outside-catalog"|"missing-body"|"body-too-long"|"unresolved-transcription"|"inherited-heading"|"unresolved-footnote";
export type PhotoNoteRow={
  lineStart:number;lineEnd:number;raw:string;sourceReference:string|null;
  sourceNumbering:VerseNumbering|null;body:string;reference:ParsedReference|null;
  canonical:{start:ImportVerse;end:ImportVerse|null}|null;
  /** Even a resolved candidate is unverified and cannot auto-save. */
  status:"candidate"|"needs-review";reasons:PhotoNoteReason[];
};
export type PhotoNotePreview={ok:true;rows:PhotoNoteRow[];unverified:true;numbering:VerseNumbering}|
  {ok:false;error:"too-large"|"too-many-lines"|"too-many-rows"|"invalid-input"};
type ReferencePrefix={ref:string;numbering:VerseNumbering;parsed:ParsedReference|null;body:string;heading:boolean;reason:PhotoNoteReason|null};
const codePoints=(v:string)=>Array.from(v).length;
const HNUM=String.raw`[א-ת](?:[׳״"'’]?[א-ת]){0,4}[׳״"'’]?`;
const NUM=String.raw`(?:\d{1,3}|${HNUM})`;
// A Hebrew word after a dash is the note itself, so only a Hebrew verse can be joined to a Hebrew number.
const PREFIX=new RegExp(String.raw`^(?:(Hebrew|English)\s*:\s*)?([\p{L}\p{M}\p{N} ._'’׳״-]{1,120}?)\s+(${NUM})\s*:\s*(${NUM})(?:\s*[-–—]\s*(\d{1,3})|(?<=[א-ת׳״"'’])[-–](${HNUM})(?![\p{L}\p{M}]))?`,"iu");
const numberValue=(s:string)=>/^\d+$/u.test(s)?Number(s):parseHebrewNumber(s);
const addressKey=(book:string,chapter:number,verse:number)=>`${book}|${chapter}|${verse}`;
/** Remove presentation syntax only from the reference prefix, never from note contents. */
function referencePrefix(line:string,defaultNumbering:VerseNumbering):ReferencePrefix|null {
  const stripped=line.trim().replace(/^#{1,6}\s+/u,"").replace(/^(?:[-*+•]\s+|\d{1,3}[.)]\s+)/u,"");
  const open=stripped.startsWith("**")?"**":stripped.startsWith("__")?"__":stripped.startsWith("[")?"]":null;
  const text=open?stripped.slice(open==="]"?1:2):stripped;
  const match=PREFIX.exec(text);
  if(!match)return null;
  const [full,explicit,book,ch,start,digits,letters]=match,end=digits??letters;
  let rest=text.slice(full.length);
  if(open){
    if(!rest.startsWith(open))return {ref:full,numbering:defaultNumbering,parsed:null,body:stripped,heading:false,reason:"malformed-reference"};
    rest=rest.slice(open.length);
  }
  const numbering:VerseNumbering=explicit?.toLowerCase()==="hebrew"?"hebrew":explicit?.toLowerCase()==="english"?"english":defaultNumbering;
  // Cross-chapter, suffixes, reverse spans, and malformed tails must not be
  // converted to an apparent first-verse match by the generic search parser.
  const numeric=[ch,start,end??start].map(numberValue);
  const heading=!rest.trim();
  const delimiter=/^(?:\s+[-–—|]\s+|\s*[:|]\s+|\t+|\s*[–—]\s*)/u.exec(rest);
  const body=heading?"":delimiter?rest.slice(delimiter[0].length):stripped;
  const tailInvalid=!heading&&!delimiter || /^\s*:\s*\d/u.test(rest) ||
    /^[-–—]\s*\d+\s*:/u.test(rest);
  if(tailInvalid||numeric.some(n=>n===null||n<1)||Number(numeric[2])<Number(numeric[1])){
    return {ref:full,numbering,parsed:null,body,heading:false,reason:"malformed-reference"};
  }
  const parsed=parseReference(`${book} ${ch}:${start}${end?"-"+end:""}`);
  const exact=parsed&&parsed.chapter===numeric[0]&&parsed.verseStart===numeric[1]&&parsed.verseEnd===numeric[2]?parsed:null;
  // A spaced dash followed by digits may start a numbered note, not a range.
  const ambiguousDash=Boolean(end&&/\s[-–—]\s*[^\s]+$/u.test(full));
  return {ref:full,numbering,parsed:exact,body,heading,reason:exact?(ambiguousDash?"ambiguous-range":null):"malformed-reference"};
}
/** What still has to be corrected in a note's own text. */
export function photoNoteBodyReasons(body:string):PhotoNoteReason[]{
  const reasons:PhotoNoteReason[]=[];
  if(!body.trim())reasons.push("missing-body");
  if(codePoints(body)>PHOTO_NOTE_LIMITS.body)reasons.push("body-too-long");
  if(/\[\s*(?:unclear|illegible|unanchored|\?)\s*\]/iu.test(body))reasons.push("unresolved-transcription");
  if(/\{\{fn:\d+\}\}/u.test(body))reasons.push("unresolved-footnote");
  return reasons;
}
/** One corrected reference, checked exactly like a pasted one. */
export function resolvePhotoNoteReference(reference:string,numbering:VerseNumbering,catalog:readonly ImportVerse[]):Pick<PhotoNoteRow,"reference"|"sourceNumbering"|"canonical"|"reasons">{
  const failed={reference:null,sourceNumbering:null,canonical:null,reasons:["malformed-reference" as const]};
  if(!reference.trim())return {...failed,reasons:["missing-reference"]};
  const result=/[\r\n]/u.test(reference)?null:parsePhotoNotes(`${reference.trim()} — note`,numbering,catalog);
  const row=result?.ok&&result.rows.length===1?result.rows[0]:null;
  return row&&row.sourceReference===reference.trim()?{reference:row.reference,sourceNumbering:row.sourceNumbering,canonical:row.canonical,reasons:row.reasons}:failed;
}
/** Where a reference points in the stored text, before anything is known about those verses. */
export function photoNotePlaces(row:Pick<PhotoNoteRow,"reference"|"sourceNumbering">):{book:string;chapter:number;verse:number}[]{
  const at=row.reference;
  if(!at||!row.sourceNumbering||at.chapter===null||at.verseStart===null||at.verseEnd===null||at.verseEnd<at.verseStart||at.verseEnd-at.verseStart>=PHOTO_NOTE_LIMITS.range)return [];
  const {chapter,verseStart}=at,numbering=row.sourceNumbering;
  return Array.from({length:at.verseEnd-verseStart+1},(_,i)=>canonicalVerseAddresses(numbering,at.osis,{chapter,verse:verseStart+i})).flat().map(place=>({book:at.osis,...place}));
}
export function parsePhotoNotes(input:unknown,numbering:VerseNumbering,catalog:readonly ImportVerse[]):PhotoNotePreview {
  if(typeof input!=="string"||!["hebrew","english"].includes(numbering)||input.includes("\u0000"))return {ok:false,error:"invalid-input"};
  if(input.length>PHOTO_NOTE_LIMITS.codePoints*2||codePoints(input)>PHOTO_NOTE_LIMITS.codePoints)return {ok:false,error:"too-large"};
  const lines=input.split(/\r\n|\n|\r/u);
  if(lines.length>PHOTO_NOTE_LIMITS.lines)return {ok:false,error:"too-many-lines"};
  const scoped=new Map<string,ImportVerse|null>();
  for(const v of catalog){
    if(!v.book||!Number.isSafeInteger(v.id)||v.id<1||!Number.isSafeInteger(v.chapter)||v.chapter<1||!Number.isSafeInteger(v.verse)||v.verse<1)continue;
    const key=addressKey(v.book,v.chapter,v.verse);scoped.set(key,scoped.has(key)?null:v);
  }
  const rows:PhotoNoteRow[]=[];
  let heading:{line:number;raw:string;ref:ReferencePrefix}|null=null;
  const append=(body:string,raw:string,lineStart:number,lineEnd:number,prefix:ReferencePrefix|null,reason?:PhotoNoteReason)=>{
    const parsed=prefix?.parsed??null;
    const reasons:PhotoNoteReason[]=[];
    if(reason)reasons.push(reason);
    if(prefix?.reason)reasons.push(prefix.reason);
    if(!prefix)reasons.push("missing-reference");
    reasons.push(...photoNoteBodyReasons(body));
    let canonical:PhotoNoteRow["canonical"]=null;
    if(parsed&&parsed.chapter!==null&&parsed.verseStart!==null&&parsed.verseEnd!==null){
      const span=parsed.verseEnd-parsed.verseStart+1;
      if(span<1||span>PHOTO_NOTE_LIMITS.range)reasons.push("ambiguous-range");
      else{
        const resolved:ImportVerse[]=[];
        for(let i=0;i<span;i++){
          const matches=canonicalVerseAddresses(prefix!.numbering,parsed.osis,{chapter:parsed.chapter,verse:parsed.verseStart+i});
          if(matches.length!==1){reasons.push("ambiguous-range");break;}
          const v=scoped.get(addressKey(parsed.osis,matches[0].chapter,matches[0].verse));
          if(!v){reasons.push("outside-catalog");break;}
          if(i>0&&(v.chapter!==resolved[0].chapter||v.verse!==resolved[0].verse+i||resolved.some(x=>x.id===v.id))){
            reasons.push("ambiguous-range");break;
          }
          resolved.push(v);
        }
        if(resolved.length===span)canonical={start:resolved[0],end:span>1?resolved[span-1]:null};
      }
    }
    rows.push({lineStart,lineEnd,raw,sourceReference:prefix?.ref??null,sourceNumbering:prefix?.numbering??null,
      body,reference:parsed,canonical,status:reasons.length?"needs-review":"candidate",reasons:[...new Set(reasons)]});
  };
  const nonempty=lines.map((v,i)=>v.trim()?i:-1).filter(i=>i>=0);
  const first=nonempty[0],last=nonempty.at(-1);
  const fenced=first!==undefined&&last!==undefined&&first<last&&/^\s*```(?:markdown|md|text)?\s*$/iu.test(lines[first])&&/^\s*```\s*$/u.test(lines[last]);
  const flushHeading=()=>{if(heading){append("",heading.raw,heading.line,heading.line,heading.ref);heading=null;}};
  for(let i=0;i<lines.length;i++){
    const raw=lines[i],trim=raw.trim();
    if(fenced&&(i===first||i===last))continue;
    if(!trim)continue;
    const prefix=referencePrefix(raw,numbering);
    if(prefix){
      flushHeading();
      if(prefix.heading&&prefix.parsed){heading={line:i+1,raw,ref:prefix};continue;}
      append(prefix.body,raw,i+1,i+1,prefix);
    }else if(heading&&/^(?:\s*[-*+•]\s+|\s*\d{1,3}[.)]\s+)/u.test(raw)&&
      !/\d\s*:\s*\d|\[\s*unanchored\s*\]/iu.test(trim)){
      // An explicit heading immediately followed by a bullet is a possible
      // association; mark it as needing human confirmation, never a candidate.
      append(trim.replace(/^(?:[-*+•]\s+|\d{1,3}[.)]\s+)/u,""),heading.raw+"\n"+raw,heading.line,i+1,heading.ref,"inherited-heading");
      heading=null;
    }else{
      flushHeading();
      append(raw,raw,i+1,i+1,null);
    }
    if(rows.length>PHOTO_NOTE_LIMITS.rows)return {ok:false,error:"too-many-rows"};
  }
  flushHeading();
  if(rows.length>PHOTO_NOTE_LIMITS.rows)return {ok:false,error:"too-many-rows"};
  return {ok:true,rows,unverified:true,numbering};
}
export function photoNoteCanonicalLabel(row:PhotoNoteRow):string|null{
  return row.canonical&&row.reference?referenceLabel({...row.reference,chapter:row.canonical.start.chapter,
    verseStart:row.canonical.start.verse,verseEnd:row.canonical.end?.verse??row.canonical.start.verse}):null;
}

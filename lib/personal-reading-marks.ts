// #180: Stable personal research anchors. Pure validation, not authorization.
// Callers must supply the exact, authorized reader chapter and independently
// calculated digest; never trust client-provided verse content or ownership.
export const MARK_COLORS = ["yellow", "green", "blue", "pink"] as const;
export type MarkColor = typeof MARK_COLORS[number];

export type ReadingAnchor = { book: string; chapter: number; start: string; end: string };
export type Bookmark = ReadingAnchor & { kind: "bookmark" };
export type Highlight = ReadingAnchor & {
  kind: "highlight"; edition: string; layer: "original" | "translation";
  startOffset: number; endOffset: number; sourceDigest: string; color: MarkColor;
};
export type PersonalReadingMark = Bookmark | Highlight;
export type ReadingSourceVerse = {
  id: string;
  original: { body: string; digest: string } | null;
  translation: { body: string; digest: string } | null;
};
export type ReadingSourceChapter = {
  book: string; osisPrefix: string; chapter: number; edition: string; verses: readonly ReadingSourceVerse[];
};
export type MarkValidation = { ok: true; mark: PersonalReadingMark } |
  { ok: false; reason: "invalid" | "not-in-chapter" | "duplicate-source" | "stale-source" | "invalid-selection" };

const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const reference = /^[A-Za-z0-9-]{1,40}\.[1-9][0-9]{0,5}\.(?:0|[1-9][0-9]{0,5})[a-z]{0,8}$/;
const digest = /^[0-9a-f]{64}$/;
const segmenter = new Intl.Segmenter("und", { granularity: "grapheme" });
function plainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}
function exactKeys(record:Record<string,unknown>, keys:readonly string[]) {
  const actual=Object.keys(record);
  return actual.length===keys.length && keys.every(key=>Object.hasOwn(record,key));
}
function stableId(value:unknown):value is string {
  return typeof value==="string" && value.length<=120 && reference.test(value);
}
function isSlug(value:unknown):value is string {
  return typeof value==="string" && value.length<=120 && slug.test(value);
}
function isChapter(value:unknown):value is number {
  return Number.isSafeInteger(value) && typeof value==="number" && value>0 && value<=999999;
}
function graphemeBoundary(body:string, offset:number) {
  if(offset===0||offset===body.length)return true;
  return segmenter.segment(body).containing(offset)?.index===offset;
}

export function validateReadingMark(value: unknown, source: ReadingSourceChapter): MarkValidation {
  const invalid = (reason: Extract<MarkValidation, {ok:false}>["reason"]): MarkValidation => ({ok:false,reason});
  const common=["kind","book","chapter","start","end"];
  if(!plainObject(value) || (value.kind!=="bookmark"&&value.kind!=="highlight") ||
    !exactKeys(value,value.kind==="bookmark"?common:[...common,"edition","layer","startOffset","endOffset","sourceDigest","color"]) ||
    !isSlug(value.book)||!isChapter(value.chapter)||!stableId(value.start)||!stableId(value.end)) return invalid("invalid");
  if(!source||source.book!==value.book||source.chapter!==value.chapter||!Array.isArray(source.verses))return invalid("not-in-chapter");
  const ids=source.verses.map(v=>v.id);
  // A corrupt mixed-book/chapter source must not create a valid multi-passage
  // selection. Canonical numbering is used, not a translated display label.
  if(typeof source.osisPrefix!=="string"||!/^[A-Za-z0-9-]{1,40}$/.test(source.osisPrefix)||
    ids.some(id=>!stableId(id)||id.split(".")[0]!==source.osisPrefix||Number(id.split(".")[1])!==source.chapter))
    return invalid("not-in-chapter");
  if(new Set(ids).size!==ids.length)return invalid("duplicate-source");
  const parts=(id:string)=>id.split(".")[2].match(/^([0-9]+)([a-z]*)$/)!;
  if(ids.some((id,i)=>{if(i===0)return false;const a=parts(ids[i-1]),b=parts(id);return Number(a[1])>Number(b[1])||(a[1]===b[1]&&a[2]>=b[2]);}))return invalid("not-in-chapter");
  const start=ids.indexOf(value.start),end=ids.indexOf(value.end);
  if(start<0||end<start)return invalid("not-in-chapter");
  const anchor:ReadingAnchor={book:value.book,chapter:value.chapter,start:value.start,end:value.end};
  if(value.kind==="bookmark")return {ok:true,mark:{kind:"bookmark",...anchor}};
  if(!isSlug(value.edition)||(value.layer!=="original"&&value.layer!=="translation")||
    typeof value.sourceDigest!=="string"||!digest.test(value.sourceDigest)||
    typeof value.color!=="string"||!(MARK_COLORS as readonly string[]).includes(value.color))return invalid("invalid");
  // A highlight always selects text in one exact version of one verse. Bookmarks
  // may span the complete set of available verses in this chapter, not books.
  if(start!==end)return invalid("invalid-selection");
  const verse=source.verses[start], layer=verse[value.layer];
  if(value.edition!==source.edition||!layer||layer.digest!==value.sourceDigest)return invalid("stale-source");
  const body=layer.body, a=value.startOffset,b=value.endOffset;
  if(typeof a!=="number"||typeof b!=="number"||!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||
    typeof body!=="string"||body.length>100000||/[\ud800-\udfff]/u.test(body)||
    a<0||b<=a||b>body.length||b-a>4000||!graphemeBoundary(body,a)||!graphemeBoundary(body,b)||
    !body.slice(a,b).trim())return invalid("invalid-selection");
  return {ok:true,mark:{kind:"highlight",...anchor,edition:value.edition,layer:value.layer,startOffset:a,endOffset:b,
    sourceDigest:value.sourceDigest,color:value.color as MarkColor}};
}

/** Exact anchor identity, independent of chosen highlight color. No selected text,
 * note, arbitrary HTML, user ID or private manuscript content in this key. */
export function readingMarkKey(mark:PersonalReadingMark):string {
  const common=[mark.kind,mark.book,mark.chapter,mark.start,mark.end];
  return JSON.stringify(mark.kind==="bookmark"?common:[...common,mark.edition,mark.layer,mark.sourceDigest,mark.startOffset,mark.endOffset]);
}

/** Return a deterministic chapter-local order and reject duplicate identities;
 * an update to an existing highlight color is an explicit update, not creation. */
export function orderReadingMarks(marks:readonly PersonalReadingMark[],source:ReadingSourceChapter):
  {ok:true;marks:PersonalReadingMark[]}|{ok:false;reason:"invalid-mark"|"duplicate-mark"|"limit"} {
  if(marks.length>2000)return {ok:false,reason:"limit"};
  const ids=new Set<string>(),validated:PersonalReadingMark[]=[];
  const rank=new Map(source.verses.map((v,i)=>[v.id,i]));
  for(const item of marks){
    const result=validateReadingMark(item,source);
    if(!result.ok)return {ok:false,reason:"invalid-mark"};
    const id=readingMarkKey(result.mark);
    if(ids.has(id))return {ok:false,reason:"duplicate-mark"};
    ids.add(id);validated.push(result.mark);
  }
  const offset=(m:PersonalReadingMark)=>m.kind==="bookmark"?-1:m.startOffset;
  const compare=(a:string,b:string)=>a<b?-1:a>b?1:0;
  validated.sort((a,b)=>rank.get(a.start)!-rank.get(b.start)!||rank.get(a.end)!-rank.get(b.end)!||
    offset(a)-offset(b)||compare(readingMarkKey(a),readingMarkKey(b)));
  return {ok:true,marks:validated};
}

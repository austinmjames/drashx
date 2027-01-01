import type { ImportError,ImportRow,ProjectImportKind } from "./project-import-csv";
import type { PreviewStatus } from "./project-import-preview";
import type { VerseNumbering } from "./verse-numbering";

export type ImportReviewRow={line:number;book:string;source:string;canonical:string;title:string;body:string;kind:ProjectImportKind;status:PreviewStatus;replacementAvailable:boolean;previousText?:string};
export type ImportReview={kind:ProjectImportKind;numbering:VerseNumbering;projectTitle:string;totalRows:number;ready:number;needsReview:number;invalid:number;errors:ImportError[];rows:ImportReviewRow[];applyDigest?:string;commitAvailable?:boolean};
export type ImportReceipt={batchId:string;count:number;undone:boolean;undoAvailable:boolean;replaced?:number;kind?:ProjectImportKind;createdAt?:string};
export function importReceipt(value:unknown):ImportReceipt|null{
 const r=value as ImportReceipt|null;
 return r&&typeof r==="object"&&typeof r.batchId==="string"&&Number.isSafeInteger(r.count)&&r.count>0&&typeof r.undone==="boolean"&&typeof r.undoAvailable==="boolean"?r:null;
}
export const importHistory=(value:unknown):ImportReceipt[]=>Array.isArray(value)?value.flatMap(item=>importReceipt(item)??[]):[];
/** The file lines whose saved wording may be replaced, short enough for a header: "2-14,17". */
export function writeImportLines(lines:Iterable<number>):string{
 const sorted=[...new Set(lines)].sort((a,b)=>a-b),parts:string[]=[];
 for(let i=0;i<sorted.length;i++){const from=sorted[i];while(sorted[i+1]===sorted[i]+1)i++;parts.push(from===sorted[i]?String(from):`${from}-${sorted[i]}`);}
 return parts.join(",");
}
/** Null when the list is not one this app would have written, or names more than `limit` lines. */
export function readImportLines(value:string|null,limit:number):Set<number>|null{
 const lines=new Set<number>();if(!value)return lines;
 if(value.length>8000||!/^\d{1,6}(?:-\d{1,6})?(?:,\d{1,6}(?:-\d{1,6})?)*$/.test(value))return null;
 for(const part of value.split(",")){
  const [from,to=from]=part.split("-").map(Number);if(to<from||to-from>=limit)return null;
  for(let line=from;line<=to;line++)lines.add(line);
  if(lines.size>limit)return null;
 }
 return lines;
}
export const IMPORT_STATUS_LABELS:Record<PreviewStatus,string>={
 append:"Ready to append",create_translation:"Ready for a new edit",duplicate:"Duplicate — skip",source_conflict:"Conflicting source ID — skip",translation_conflict:"Existing edit — review",protected_translation:"Protected translation — skip",invalid_batch:"Correct file errors first"
};
export function importReviewReference(row:ImportRow){
 return `${row.verse.book} ${row.verse.chapter}:${row.verse.verse}${row.kind==="commentary"&&row.end?"–"+row.end.verse:""}`;
}
/** Error reports must not evaluate spreadsheet formulas, even if a future
 * parser includes user-provided snippets in an error description. */
export function importReviewErrorCsv(errors:readonly ImportError[]):string{
 const cell=(value:string)=>'"'+(/^[\s]*[=+@-]/u.test(value)?"'"+value:value).replaceAll('"','""')+'"';
 return "line,code,message\r\n"+errors.map(e=>[String(e.line),cell(e.code),cell(e.message)].join(",")).join("\r\n")+"\r\n";
}

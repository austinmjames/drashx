import type { ImportError,ImportRow,ProjectImportKind } from "./project-import-csv";
import type { PreviewStatus } from "./project-import-preview";
import type { VerseNumbering } from "./verse-numbering";

export type ImportReviewRow={line:number;book:string;source:string;canonical:string;title:string;body:string;kind:ProjectImportKind;status:PreviewStatus;replacementAvailable:boolean;previousText?:string};
export type ImportReview={kind:ProjectImportKind;numbering:VerseNumbering;projectTitle:string;totalRows:number;ready:number;needsReview:number;invalid:number;errors:ImportError[];rows:ImportReviewRow[];applyDigest?:string;commitAvailable?:boolean};
export type ImportReceipt={batchId:string;count:number;undone:boolean;undoAvailable:boolean};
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

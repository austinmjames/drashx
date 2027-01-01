"use client";
import { DisclosureSummary } from "@/app/components/disclosure-summary";
import { ButtonProgress } from "@/app/components/button-progress";
import { segmentClass, segmentTrackClass } from "@/app/components/segment-class";
import { useEffect,useRef,useState,type FormEvent } from "react";
import { Check, ChevronLeft, ChevronRight, Download, FileText, Languages, Undo2, Upload } from "lucide-react";
import Link from "next/link";
import { SelectMenu } from "@/app/components/select-menu";
import { ProOnly } from "@/app/components/pro-only";
import { StatusNotice } from "@/app/components/status-notice";
import { accountButtonClass,accountSecondaryButtonClass,accountControlClass } from "@/app/components/account-fields";
import { PROJECT_IMPORT_MAX_BYTES,PROJECT_IMPORT_MAX_COMMIT_ROWS,type ProjectImportKind } from "@/lib/project-import-csv";
import { IMPORT_STATUS_LABELS,importReceipt,importReviewErrorCsv,writeImportLines,type ImportReview,type ImportReceipt } from "@/lib/project-import-review";
import { WordingComparison } from "../tools/wording-comparison";
import type { ExchangePart } from "@/lib/scripture-exchange";
import { resolvesEnglishNumbering,VERSE_NUMBERINGS,verseNumberingName,type VerseNumbering } from "@/lib/verse-numbering";

const PAGE_SIZE=25,day=new Intl.DateTimeFormat("en",{dateStyle:"medium",timeZone:"UTC"});
const rowLabel=(count:number)=>`${count} ${count===1?"row":"rows"}`;
type Filter="all"|"ready"|"conflicts"|"duplicates"|"invalid";
const ready=(status:string)=>status==="append"||status==="create_translation";
const conflicts=(status:string)=>["source_conflict","translation_conflict","protected_translation"].includes(status);
const filters=[{value:"all",label:"All rows"},{value:"ready",label:"Ready"},{value:"conflicts",label:"Conflicts"},{value:"duplicates",label:"Duplicates"},{value:"invalid",label:"Needs correction"}] as const;
function validReview(data:unknown):data is ImportReview {
 if(!data||typeof data!=="object")return false;const r=data as ImportReview;
 return typeof r.projectTitle==="string"&&["commentary","translation"].includes(r.kind)&&["hebrew","english"].includes(r.numbering)
 &&[r.totalRows,r.ready,r.needsReview,r.invalid].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=10_000)&&Array.isArray(r.rows)&&Array.isArray(r.errors)
 &&r.rows.length<=10_000&&r.errors.length<=10_000&&r.rows.every(row=>typeof row.body==="string"&&typeof row.canonical==="string"&&typeof row.source==="string"&&Object.hasOwn(IMPORT_STATUS_LABELS,row.status));
}
export function ImportReviewClient({pro,slug,projectTitle,allowed,defaultNumbering,history=[]}:{pro:boolean|null;slug:string;projectTitle:string;allowed:ProjectImportKind[];defaultNumbering:VerseNumbering;history?:ImportReceipt[]}){
 const [kind,setKind]=useState<ProjectImportKind>(allowed[0]),[numbering,setNumbering]=useState(defaultNumbering),[file,setFile]=useState<File|null>(null),[pending,setPending]=useState(false),[review,setReview]=useState<ImportReview|null>(null),[error,setError]=useState(""),[filter,setFilter]=useState<Filter>("all"),[page,setPage]=useState(0);
 const [receipt,setReceipt]=useState<ImportReceipt|null>(null),[past,setPast]=useState(history),[replace,setReplace]=useState<ReadonlySet<number>>(new Set()),[confirm,setConfirm]=useState(false),[committing,setCommitting]=useState(false),[undoing,setUndoing]=useState<string|null>(null),[mutationError,setMutationError]=useState("");
 // A USFM or USX file becomes the same rows as the template, on this device, so every later step is shared.
 const [scripture,setScripture]=useState<{parts:ExchangePart[];notes:string[]}|null>(null),[part,setPart]=useState(0),[opening,setOpening]=useState(false),picked=useRef(0);
 const lines=scripture?.parts[part]?.lines,place=(line:number)=>lines?.get(line)??`Line ${line}`;
 const checkNumbering=numbering==="hebrew"&&scripture?.parts.some(item=>resolvesEnglishNumbering(item.book));
 const applyRequest=useRef<string|null>(null);
 const busy=pending||committing||undoing!==null||opening;
 const request=useRef<AbortController|null>(null),input=useRef<HTMLInputElement|null>(null),heading=useRef<HTMLHeadingElement|null>(null);
 useEffect(()=>()=>request.current?.abort(),[]);
 // Wait for React to commit the successful preview, then put its heading and
 // preview-only status below the sticky header, above the mobile navigation.
 // No jump on canceled/failed requests or while paging an existing review;
 // a completed review with flagged rows is still a useful preview.
 useEffect(()=>{
   if(!review||!heading.current)return;
   heading.current.focus({preventScroll:true});
   heading.current.scrollIntoView({block:"start",inline:"nearest",behavior:"instant"});
 },[review]);
 function change(pick:()=>void){if(committing||undoing)return;setConfirm(false);setReplace(new Set());applyRequest.current=null;setMutationError("");request.current?.abort();request.current=null;setPending(false);setReview(null);setError("");setFilter("all");setPage(0);pick();}
 function loadPart(parts:ExchangePart[],index:number){setPart(index);setFile(new File([parts[index].csv],"translation.csv",{type:"text/csv"}));}
 async function choose(next:File|null){
  const turn=++picked.current;change(()=>{setFile(null);setScripture(null);setPart(0);});
  if(!next)return;
  if(kind!=="translation"||/\.csv$/i.test(next.name)){setFile(next);return;}
  setOpening(true);
  try{
   const {readScriptureExchange,exchangeParts,EXCHANGE_FILE_BYTES}=await import("@/lib/scripture-exchange");
   const result=readScriptureExchange(new Uint8Array(await next.slice(0,EXCHANGE_FILE_BYTES+1).arrayBuffer()));
   if(turn!==picked.current)return;
   if(result.error!==undefined){setError(result.error);return;}
   const parts=exchangeParts(result.verses);setScripture({parts,notes:result.notes});loadPart(parts,0);
  }catch{if(turn===picked.current)setError("This file could not be read. Try again.");}
  finally{if(turn===picked.current)setOpening(false);}
 }
 async function submit(event:FormEvent){
  event.preventDefault();if(!file||pending)return;
  if(!file.size||file.size>PROJECT_IMPORT_MAX_BYTES){setError("Choose a nonempty CSV file up to 2 MiB.");return;}
  const controller=new AbortController();request.current=controller;setPending(true);setReview(null);setError("");setPage(0);setFilter("all");
  try{
   const res=await fetch(`/projects/${encodeURIComponent(slug)}/import/preview?kind=${kind}&numbering=${numbering}`,{method:"POST",headers:{"Content-Type":"application/octet-stream"},body:file,signal:controller.signal,cache:"no-store"});
   const data=await res.json().catch(()=>null);
   if(controller.signal.aborted)return;
   if(!res.ok||!validReview(data?.review)||data.review.kind!==kind||data.review.numbering!==numbering){setError(typeof data?.error==="string"?data.error:"Could not review the file. No changes were made.");return;}
   setReview(data.review);applyRequest.current=crypto.randomUUID();setReplace(new Set());setConfirm(false);setMutationError("");
  }catch{if(!controller.signal.aborted)setError("Could not review the file. Check your connection and try again.");}
  finally{if(request.current===controller){setPending(false);request.current=null;}}
 }
 const receiptFrom=(data:unknown)=>importReceipt((data as {receipt?:unknown}|null)?.receipt);
 // A different choice is a different import, so a retry can never be answered with the earlier one.
 function chooseReplace(next:ReadonlySet<number>){setReplace(next);setConfirm(false);setMutationError("");applyRequest.current=crypto.randomUUID();}
 async function apply(){
   if(!file||!review?.commitAvailable||review.invalid||!total||total>PROJECT_IMPORT_MAX_COMMIT_ROWS||!review.applyDigest||!applyRequest.current||busy)return;
   setCommitting(true);setMutationError("");
   try{
    const res=await fetch(`/projects/${encodeURIComponent(slug)}/import/apply?kind=${kind}&numbering=${numbering}`,{method:"POST",headers:{"Content-Type":"application/octet-stream","x-import-request":applyRequest.current,"x-import-review":review.applyDigest,...(replace.size?{"x-import-replace":writeImportLines(replace)}:{})},body:file,cache:"no-store"});
    const data=await res.json().catch(()=>null),result=receiptFrom(data);
    if(!res.ok||!result){setMutationError(typeof data?.error==="string"?data.error:"Import not confirmed. Retry the same request to check its result.");return;}
    if(receipt)setPast(list=>[receipt,...list]);setReceipt(result);setReview(null);setReplace(new Set());setConfirm(false);applyRequest.current=null;
   }catch{setMutationError("Import not confirmed. Retry the same request to check its result.");}
   finally{setCommitting(false);}
 }
 async function undo(target:ImportReceipt){
   if(!target.undoAvailable||target.undone||busy)return;
   setUndoing(target.batchId);setMutationError("");
   try{
    const res=await fetch(`/projects/${encodeURIComponent(slug)}/import/undo`,{method:"POST",headers:{"x-import-batch":target.batchId},cache:"no-store"});
    const data=await res.json().catch(()=>null),result=receiptFrom(data);
    if(!res.ok||!result){setMutationError(typeof data?.error==="string"?data.error:"Undo not confirmed. Try again.");return;}
    if(receipt?.batchId===result.batchId)setReceipt(result);else setPast(list=>list.map(item=>item.batchId===result.batchId?result:item));
   }catch{setMutationError("Undo not confirmed. Try again.");}
   finally{setUndoing(null);}
 }
 function downloadErrors(){
  if(!review?.errors.length)return;const href=URL.createObjectURL(new Blob([importReviewErrorCsv(lines?review.errors.map(item=>({...item,message:`${place(item.line)}: ${item.message}`})):review.errors)],{type:"text/csv;charset=utf-8"}));const anchor=document.createElement("a");anchor.href=href;anchor.download="drashx-import-errors.csv";anchor.click();setTimeout(()=>URL.revokeObjectURL(href),1000);
 }
 const replaceable=review?.commitAvailable&&!review.invalid?review.rows.filter(row=>row.replacementAvailable).map(row=>row.line):[],total=(review?.ready??0)+replace.size,allReplaced=replaceable.length>0&&replace.size===replaceable.length;
 const undoButton=(target:ImportReceipt)=><button type="button" disabled={busy} aria-busy={undoing===target.batchId||undefined} onClick={()=>void undo(target)} className={accountSecondaryButtonClass+" w-fit"}><ButtonProgress pending={undoing===target.batchId}><Undo2 aria-hidden="true" className="size-4"/>Undo import</ButtonProgress></button>;
 const rows=review?.rows.filter(row=>filter==="all"||filter==="ready"&&ready(row.status)||filter==="conflicts"&&conflicts(row.status)||filter==="duplicates"&&row.status==="duplicate"||filter==="invalid"&&row.status==="invalid_batch")??[];
 const errors=review&&(filter==="all"||filter==="invalid")?review.errors:[];
 const displayed=[...errors.map(value=>({type:"error" as const,value})),...rows.map(value=>({type:"row" as const,value}))].slice(page*PAGE_SIZE,(page+1)*PAGE_SIZE);
 const count=errors.length+rows.length,pages=Math.max(1,Math.ceil(count/PAGE_SIZE)),byBook=new Map<string,number>();for(const row of review?.rows??[])byBook.set(row.book,(byBook.get(row.book)??0)+1);
 return <div className="grid min-w-0 gap-4">
  {!pro?pro===null?<StatusNotice tone="error" retry>Your access to importing could not be checked.</StatusNotice>:<ProOnly>Pro lets you import commentary and translation from a spreadsheet, USFM or USX file.</ProOnly>:<form onSubmit={submit} aria-busy={pending} className="grid min-w-0 gap-4 rounded-2xl bg-md-surface-container p-4">
   <div><p className="text-xs text-fg-secondary">Target project</p><bdi className="text-lg font-medium wrap-anywhere">{projectTitle}</bdi></div>
   {allowed.length>1?<div role="group" aria-label="Import content type" className={`${segmentTrackClass} flex`}>{allowed.map(value=><button key={value} type="button" disabled={busy} aria-pressed={kind===value} onClick={()=>change(()=>{setKind(value);setFile(null);setScripture(null);if(input.current)input.current.value="";})} className={`${segmentClass} flex-1`}>{value==="commentary"?<FileText aria-hidden="true" className="size-4"/>:<Languages aria-hidden="true" className="size-4"/>}{value==="commentary"?"Commentary":"Translation"}</button>)}</div>:<p className="text-sm font-medium">{kind==="commentary"?"Commentary":"English translation"}</p>}
   <div className="flex flex-wrap items-center gap-2"><a href={`/templates/${kind}-v1.csv`} download className={accountSecondaryButtonClass}><Download aria-hidden="true" className="size-4"/>Download template</a><Link href="/help/import-guide" className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-medium text-fg-primary focus-visible:outline-2 focus-visible:outline-focus-ring">Import guide</Link></div>
   <div className="grid gap-1 text-sm"><span className="font-medium">File numbering</span><SelectMenu label="File numbering" value={numbering} options={VERSE_NUMBERINGS} disabled={busy} fullWidth onChange={value=>change(()=>setNumbering(value))}/><p className="text-xs text-fg-secondary">Choose the numbering used by your file, not a different source. Saved project verse IDs are unchanged.</p></div>
   {kind==="translation"&&<p className="text-xs text-fg-secondary">Target language: English (en). Other project languages are not changed.</p>}
   <label className="grid min-w-0 gap-1 text-sm font-medium">{kind==="translation"?"CSV, USFM or USX file":"CSV file"}<input ref={input} type="file" accept={kind==="translation"?".csv,.usfm,.sfm,.usx,.xml,.txt,text/csv":".csv,text/csv"} disabled={busy} className={`${accountControlClass} w-full min-w-0 py-2 file:me-2 file:rounded-full file:border-0 file:bg-md-secondary-container file:px-3 file:py-2 file:text-md-on-secondary-container`} onChange={event=>void choose(event.target.files?.[0]??null)}/></label>
   {scripture&&scripture.parts.length>1&&<div className="grid gap-1 text-sm"><span className="font-medium">Chapters</span><SelectMenu label="Chapters" value={String(part)} options={scripture.parts.map((item,index)=>({value:String(index),label:item.label}))} disabled={busy} fullWidth onChange={value=>change(()=>loadPart(scripture.parts,Number(value)))}/><p className="text-xs text-fg-secondary">Up to 1,000 verses are imported at a time.</p></div>}
   {checkNumbering&&<StatusNotice tone="warning">Most English Bible files use Standard English Bible numbering, which differs from Hebrew numbering in this book. Check File numbering, or verses can land in the wrong place.</StatusNotice>}
   {scripture&&scripture.notes.length>0&&<StatusNotice tone="warning"><ul className="grid gap-1">{scripture.notes.map(note=><li key={note}>{note}</li>)}</ul></StatusNotice>}
   {!scripture&&<p className="text-xs text-fg-secondary">CSV, up to 2 MB and 10,000 rows. Remove the example rows first.</p>}
   <div className="flex flex-wrap gap-2"><button type="submit" aria-busy={pending||undefined} disabled={!file||busy} className={accountButtonClass}><ButtonProgress pending={pending}><Upload aria-hidden="true" className="size-4"/>Review file</ButtonProgress></button>{pending&&<button type="button" onClick={()=>change(()=>{})} className={accountSecondaryButtonClass}>Cancel</button>}</div>
   {pending&&<p role="status" className="sr-only">Reviewing file…</p>}
   {error&&<StatusNotice tone="error">{error}</StatusNotice>}
  </form>}
  {receipt&&<section aria-label="Import result" className="grid gap-2 rounded-2xl bg-md-surface-container p-4">
   <p role="status" className="font-medium">{receipt.undone?`Undid ${rowLabel(receipt.count)}.`:`Imported ${rowLabel(receipt.count)}${receipt.replaced?`, replacing ${receipt.replaced} of your edits`:""}.`}</p>
   {!receipt.undone&&receipt.undoAvailable&&undoButton(receipt)}
   {!receipt.undone&&!receipt.undoAvailable&&<p className="text-xs text-fg-secondary">Undo is not available for your current access.</p>}
   {!receipt.undone&&<p className="text-xs text-fg-secondary">You can undo until an imported row is edited, answered or footnoted.</p>}
  </section>}
  {mutationError&&<StatusNotice tone="error">{mutationError}</StatusNotice>}
  {review&&<section aria-labelledby="import-review-title" className="grid min-w-0 gap-3 rounded-2xl bg-md-surface-container p-4">
   <h2 ref={heading} tabIndex={-1} id="import-review-title" className="scroll-mt-[calc(var(--site-header-height,4rem)+1rem)] text-lg font-semibold">Import review</h2>
   <p role="status" className="text-sm font-medium">Preview only. No writing has been changed.</p>
   <p className="text-xs text-fg-secondary"><bdi>{review.projectTitle}</bdi> · {review.kind==="commentary"?"Commentary":"English (en)"} · {verseNumberingName(review.numbering)}</p>
   <dl className="grid grid-cols-2 gap-2 rounded-xl bg-canvas p-3 text-sm sm:grid-cols-5">{[["Rows",review.totalRows],["Ready",review.ready],["Conflicts",review.needsReview],["Duplicates",review.rows.filter(r=>r.status==="duplicate").length],["Errors",review.invalid]].map(([label,value])=><div key={label}><dt className="text-xs text-fg-secondary">{label}</dt><dd className="font-semibold tabular-nums">{value}</dd></div>)}</dl>
   {review.invalid>0&&<StatusNotice tone="warning">Correct all file errors and review again. No surviving rows are automatically selected.{lines&&" If a verse is missing, check that File numbering matches your file."}</StatusNotice>}
   {byBook.size>0&&<p className="flex flex-wrap gap-x-2 gap-y-1 text-xs text-fg-secondary" aria-label="Rows by canonical book">{[...byBook].map(([book,n])=><span key={book}>{book}: {n}</span>)}</p>}
   <div className="flex flex-wrap items-center gap-2"><SelectMenu quiet label="Filter reviewed rows" value={filter} options={filters} onChange={value=>{setFilter(value);setPage(0);}}/>{replaceable.length>0&&<button type="button" disabled={busy} onClick={()=>chooseReplace(allReplaced?new Set():new Set(replaceable))} className={accountSecondaryButtonClass}>{allReplaced?"Keep all my edits":`Replace all ${replaceable.length} of my edits`}</button>}{review.errors.length>0&&<button type="button" className={accountSecondaryButtonClass} onClick={downloadErrors}><Download className="size-4" aria-hidden="true"/>Error report</button>}</div>
   <ul aria-label="Import review rows" className="divide-y divide-border-subtle rounded-xl bg-canvas px-3">{displayed.map(({type,value},index)=>type==="error"?<li key={"error-"+value.line+"-"+index} className="py-3 text-sm"><p className="font-medium text-status-error">{place(value.line)} · Needs correction</p><p className="wrap-anywhere text-fg-secondary">{value.message}</p></li>:<li key={"row-"+value.line} className="grid min-w-0 gap-1 py-3 text-sm">
    <p className="text-xs text-fg-secondary">{lines?value.source:`Line ${value.line} · ${value.source}`}{value.canonical!==value.source?" → "+value.canonical:""}</p>
    <p className={ready(value.status)?"font-medium text-status-confirm":conflicts(value.status)||value.status==="invalid_batch"?"font-medium text-status-warning":"font-medium text-fg-secondary"}>{IMPORT_STATUS_LABELS[value.status]}</p>
    {value.title&&<bdi className="font-medium wrap-anywhere">{value.title}</bdi>}
    {value.replacementAvailable&&value.previousText!==undefined?<><WordingComparison before={value.previousText} after={value.body}/>
     {replaceable.includes(value.line)&&<label className="flex min-h-11 w-fit items-center gap-2"><input type="checkbox" className="size-5 shrink-0" disabled={busy} checked={replace.has(value.line)} onChange={event=>{const next=new Set(replace);if(event.target.checked)next.add(value.line);else next.delete(value.line);chooseReplace(next);}}/>Replace my edit<span className="sr-only"> of {value.canonical}</span></label>}</>:
    <details><DisclosureSummary>View text</DisclosureSummary><p dir="auto" className="whitespace-pre-wrap wrap-anywhere">{value.body}</p></details>}
   </li>)}</ul>
   {!count&&<p className="text-sm text-fg-secondary">No rows match this view.</p>}
   {pages>1&&<nav aria-label="Review row pages" className="flex items-center justify-between gap-2"><button type="button" disabled={page===0} onClick={()=>setPage(p=>p-1)} className={accountSecondaryButtonClass}><ChevronLeft className="size-4 rtl:rotate-180" aria-hidden="true"/>Previous</button><span className="text-xs">Page {page+1} of {pages}</span><button type="button" disabled={page+1===pages} onClick={()=>setPage(p=>p+1)} className={accountSecondaryButtonClass}>Next<ChevronRight className="size-4 rtl:rotate-180" aria-hidden="true"/></button></nav>}
   {review.commitAvailable? <div className="grid gap-2">
    <p className="text-xs text-fg-secondary">{replaceable.length?"Your own edits are replaced only where you choose it. Other people’s are never replaced.":"Only ready rows are added. Nothing already saved is replaced."}</p>
    {total>PROJECT_IMPORT_MAX_COMMIT_ROWS&&<StatusNotice tone="warning">Import at most 1,000 rows at a time. Choose fewer, or split the file.</StatusNotice>}
    {!confirm?<button type="button" disabled={busy||!total||total>PROJECT_IMPORT_MAX_COMMIT_ROWS||review.invalid>0} onClick={()=>setConfirm(true)} className={accountButtonClass+" w-fit"}>Import {rowLabel(total)}</button>:
      <div role="group" aria-label="Confirm import" className="grid gap-2 rounded-xl bg-canvas p-3"><p>Import {rowLabel(total)} into <bdi>{review.projectTitle}</bdi>?{replace.size>0&&` ${replace.size} will replace your own ${replace.size===1?"edit":"edits"}.`}</p><div className="flex flex-wrap gap-2"><button type="button" disabled={busy} aria-busy={committing||undefined} onClick={apply} className={accountButtonClass}><ButtonProgress pending={committing}><Check aria-hidden="true" className="size-4"/>Confirm import</ButtonProgress></button><button type="button" disabled={busy} onClick={()=>setConfirm(false)} className={accountSecondaryButtonClass}>Cancel</button></div></div>}
   </div>:<p className="text-xs text-fg-secondary">Importing is not available in this read-only preview. Existing notes and translations remain unchanged.</p>}
  </section>}
  {past.length>0&&<section aria-labelledby="past-imports-title" className="grid min-w-0 gap-1 rounded-2xl bg-md-surface-container p-4">
   <h2 id="past-imports-title" className="font-semibold">Past imports</h2>
   <ul className="divide-y divide-border-subtle">{past.map(item=><li key={item.batchId} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
    <span className="min-w-0"><span className="block">{item.kind==="translation"?"Translation":"Commentary"} · {rowLabel(item.count)}</span>{item.createdAt&&<time dateTime={item.createdAt} className="text-xs text-fg-secondary">{day.format(new Date(item.createdAt))}</time>}</span>
    {item.undone?<span className="text-fg-secondary">Undone</span>:item.undoAvailable&&undoButton(item)}
   </li>)}</ul>
  </section>}
 </div>;
}

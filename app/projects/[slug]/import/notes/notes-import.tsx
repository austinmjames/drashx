"use client";
import {Copy,ListChecks,Plus,Undo2} from "lucide-react";
import Link from "next/link";
import {useEffect,useRef,useState,type FormEvent} from "react";
import {actionButtonClass} from "@/app/components/action-button";
import {showActionToast} from "@/app/components/action-toast";
import {ButtonProgress} from "@/app/components/button-progress";
import {DisclosureSummary} from "@/app/components/disclosure-summary";
import {Field,inputClass} from "@/app/components/form-field";
import {SelectMenu} from "@/app/components/select-menu";
import {StatusNotice} from "@/app/components/status-notice";
import {photoNotesCsv} from "@/lib/photo-note-csv";
import {parsePhotoNotes,PHOTO_NOTE_EXTRACTION_PROMPT,PHOTO_NOTE_LIMITS,photoNotePlaces,resolvePhotoNoteReference} from "@/lib/photo-note-parser";
import type {NoteVerse} from "@/lib/photo-note-verse";
import type {ImportReceipt,ImportReview} from "@/lib/project-import-review";
import {VERSE_NUMBERINGS,type VerseNumbering} from "@/lib/verse-numbering";
import {NoteCard,noteProblems,type DraftNote} from "./note-card";

const notes=(count:number)=>`${count} ${count===1?"note":"notes"}`;
const pasteProblems={"too-large":"This is too long. Paste it in smaller parts.","too-many-lines":`Paste up to ${PHOTO_NOTE_LIMITS.lines} lines at a time.`,"too-many-rows":`Paste up to ${PHOTO_NOTE_LIMITS.rows} notes at a time.`,"invalid-input":"This text could not be read. Copy it again."} as const;
const lost="Your notes could not be added. They are still here. Try again.";
const placeKey=(place:{book:string;chapter:number;verse:number})=>`${place.book}.${place.chapter}.${place.verse}`;
type Places=ReturnType<typeof photoNotePlaces>;

/** Paste, compare each note with its verse, then add the ones that were checked. The paste is read on this
 * device; only references are looked up, and nothing is saved before Add. */
export function NotesImport({path,projectTitle,numbering:projectNumbering}:{path:string;projectTitle:string;numbering:VerseNumbering}){
 const [text,setText]=useState(""),[numbering,setNumbering]=useState(projectNumbering),[rows,setRows]=useState<DraftNote[]|null>(null),[verses,setVerses]=useState<readonly NoteVerse[]>([]);
 const [busy,setBusy]=useState<"check"|"look"|"add"|"undo"|null>(null),[problem,setProblem]=useState(""),[receipt,setReceipt]=useState<ImportReceipt|null>(null);
 const heading=useRef<HTMLHeadingElement>(null),field=useRef<HTMLTextAreaElement>(null);
 // Known places, found or not, so one is asked for once.
 const asked=useRef(new Set<string>()),known=useRef<NoteVerse[]>([]);
 // One attempt is one request: after a lost reply the same one is asked about, never a second one made.
 const attempt=useRef<{csv:string;digest:string;request:string}|null>(null);
 const unsaved=!!text.trim()&&!receipt;
 useEffect(()=>{
  if(!unsaved)return;
  const stay=(event:BeforeUnloadEvent)=>event.preventDefault();
  addEventListener("beforeunload",stay);return()=>removeEventListener("beforeunload",stay);
 },[unsaved]);
 const shown=rows!==null;
 useEffect(()=>{if(shown)heading.current?.focus();},[shown]);

 async function load(places:Places):Promise<boolean>{
  const fresh=[...new Map(places.map(place=>[placeKey(place),place])).values()].filter(place=>!asked.current.has(placeKey(place)));
  if(!fresh.length)return true;
  try{
   for(let at=0;at<fresh.length;at+=2_000){
    const part=fresh.slice(at,at+2_000),response=await fetch(`${path}/import/notes/passages`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(part),cache:"no-store"});
    const data=response.ok?await response.json() as {verses?:NoteVerse[]}:null;
    if(!Array.isArray(data?.verses))return false;
    part.forEach(place=>asked.current.add(placeKey(place)));known.current=[...known.current,...data.verses];
   }
   setVerses(known.current);return true;
  }catch{return false;}
 }
 async function check(event:FormEvent){
  event.preventDefault();if(busy)return;setProblem("");
  const draft=parsePhotoNotes(text,numbering,[]);
  if(!draft.ok){setProblem(pasteProblems[draft.error]);return;}
  if(!draft.rows.length){setProblem("There are no notes in this text.");return;}
  setBusy("check");const loaded=await load(draft.rows.flatMap(photoNotePlaces));setBusy(null);
  if(!loaded){setProblem("The verses could not be loaded. Your text is still here. Try again.");return;}
  const found=parsePhotoNotes(text,numbering,known.current);
  if(!found.ok)return;
  setRows(found.rows.map((row,key)=>({key,raw:row.raw,reference:row.sourceReference??"",place:row.canonical,
   // The pasted line stays in view, so its bullet and tag can go from the note itself.
   body:row.sourceReference?row.body:row.body.trim().replace(/^(?:[-*+•]\s+|\d{1,3}[.)]\s+)/u,"").replace(/^\[\s*unanchored\s*\]\s*[-–—:]?\s*/iu,""),
   reasons:row.reasons.filter(reason=>!["missing-body","body-too-long","unresolved-transcription","unresolved-footnote"].includes(reason)),checked:false})));
 }
 const change=(key:number,next:Partial<DraftNote>)=>setRows(now=>now&&now.map(row=>row.key===key?{...row,...next}:row));
 async function look(row:DraftNote){
  const first=resolvePhotoNoteReference(row.reference,numbering,known.current);setProblem("");
  const places=photoNotePlaces(first);
  if(places.some(place=>!asked.current.has(placeKey(place)))){
   setBusy("look");const loaded=await load(places);setBusy(null);
   if(!loaded){setProblem("The verse could not be loaded. Try again.");return;}
  }
  const found=resolvePhotoNoteReference(row.reference,numbering,known.current);
  setRows(now=>now&&now.map(item=>item.key===row.key&&item.reference===row.reference?{...item,place:found.canonical,reasons:found.reasons,checked:false}:item));
 }
 const ready=(rows??[]).filter(row=>row.checked&&row.place&&!noteProblems(row).length);
 async function add(){
  if(busy||!ready.length)return;setBusy("add");setProblem("");
  try{
   const csv=photoNotesCsv(ready.map(row=>({start:row.place!.start,end:row.place!.end,body:row.body}))),url=(step:string)=>`${path}/import/${step}?kind=commentary&numbering=hebrew`;
   const send=(step:string,headers:Record<string,string>={})=>fetch(url(step),{method:"POST",headers:{"Content-Type":"application/octet-stream",...headers},body:csv,cache:"no-store"});
   const apply=async()=>{
    const response=await send("apply",{"x-import-request":attempt.current!.request,"x-import-review":attempt.current!.digest}),data=await response.json().catch(()=>null) as {receipt?:ImportReceipt}|null;
    if(!response.ok||!data?.receipt)return false;
    attempt.current=null;setReceipt(data.receipt);return true;
   };
   // An earlier try may have been saved with its reply lost. If not, the project is reviewed again.
   if(attempt.current?.csv===csv&&await apply())return;
   attempt.current=null;
   const response=await send("preview"),data=await response.json().catch(()=>null) as {review?:ImportReview;error?:string}|null,review=data?.review;
   if(!response.ok||!review?.applyDigest){setProblem(data?.error??lost);return;}
   if(review.invalid||review.needsReview>review.rows.filter(row=>row.status==="duplicate").length){setProblem(review.errors[0]?.message??"Some of these notes could not be added. Check them again.");return;}
   if(!review.ready){setProblem("These notes are already in this project.");return;}
   attempt.current={csv,digest:review.applyDigest,request:crypto.randomUUID()};
   if(!await apply())setProblem(lost);
  }catch{setProblem(lost);}
  finally{setBusy(null);}
 }
 async function undo(){
  if(busy||!receipt)return;setBusy("undo");setProblem("");
  try{
   const response=await fetch(`${path}/import/undo`,{method:"POST",headers:{"x-import-batch":receipt.batchId},cache:"no-store"}),data=await response.json().catch(()=>null) as {receipt?:ImportReceipt;error?:string}|null;
   if(response.ok&&data?.receipt){setReceipt(null);showActionToast("Notes removed from the project.");}else setProblem(data?.error??"That did not work. Try again.");
  }catch{setProblem("That did not work. Try again.");}
  finally{setBusy(null);}
 }
 const error=problem&&<StatusNotice tone="error">{problem}</StatusNotice>;
 if(receipt)return <section className="grid justify-items-start gap-3 rounded-2xl bg-md-surface-container p-4"><p role="status" className="font-medium">{notes(receipt.count)} added to <bdi>{projectTitle}</bdi>.</p>{error}
  <div className="flex flex-wrap gap-2"><Link href={path} className={actionButtonClass("primary")}>Open project</Link>{receipt.undoAvailable&&<button type="button" disabled={!!busy} aria-busy={busy==="undo"} className={actionButtonClass("quiet")} onClick={()=>void undo()}><ButtonProgress pending={busy==="undo"}><Undo2 aria-hidden="true" className="size-4"/>Undo</ButtonProgress></button>}
   <button type="button" disabled={!!busy} className={actionButtonClass("quiet")} onClick={()=>{setText("");setRows(null);setReceipt(null);setProblem("");}}>Add more notes</button></div></section>;
 if(rows)return <form data-dx-authoring-editor data-dx-authoring-dirty="true" className="grid min-w-0 gap-4" onSubmit={event=>{event.preventDefault();void add();}}>
  <div className="grid gap-1"><h2 ref={heading} tabIndex={-1} className="scroll-mt-24 text-lg font-semibold outline-none">Check your notes before adding them</h2><p className="text-sm text-fg-secondary">Compare each note with its verse, correct it, then tick it. Only ticked notes are added.</p></div>
  <ol className="grid min-w-0 gap-3">{rows.map((row,index)=><NoteCard key={row.key} row={row} number={index+1} verses={verses} disabled={busy==="add"} onChange={next=>change(row.key,next)} onLook={()=>void look(row)}/>)}</ol>
  {error}
  <div className="flex flex-wrap justify-between gap-2"><button type="button" disabled={!!busy} className={actionButtonClass("quiet")} onClick={()=>{setRows(null);setProblem("");requestAnimationFrame(()=>field.current?.focus());}}>Change the text</button>
   <button type="submit" disabled={!!busy||!ready.length} aria-busy={busy==="add"} className={actionButtonClass("primary")}><ButtonProgress pending={busy==="add"}><Plus aria-hidden="true" className="size-4"/>{ready.length?`Add ${notes(ready.length)}`:"Add notes"}</ButtonProgress></button></div>
 </form>;
 return <form data-dx-authoring-editor data-dx-authoring-dirty={unsaved?"true":"false"} className="grid min-w-0 gap-4" onSubmit={event=>void check(event)}>
  <div className="grid justify-items-start gap-2 rounded-2xl bg-md-surface-container p-4"><p className="text-sm">Give this prompt and a photo of your notes to an AI app you already use, then paste its answer below. Or type your notes yourself.</p>
   <button type="button" className={actionButtonClass("tonal")} onClick={()=>void navigator.clipboard.writeText(PHOTO_NOTE_EXTRACTION_PROMPT).then(()=>showActionToast("Prompt copied."),()=>showActionToast("Open the prompt below and copy it by hand.","error"))}><Copy aria-hidden="true" className="size-4"/>Copy prompt</button>
   <p className="text-[13px] leading-5 text-fg-secondary">DrashX never gets the photo. The app you choose has its own privacy policy, so leave out private details and other people’s writing.</p>
   <details className="w-full min-w-0"><DisclosureSummary>Show prompt</DisclosureSummary><p className="text-sm whitespace-pre-wrap wrap-anywhere select-all">{PHOTO_NOTE_EXTRACTION_PROMPT}</p></details></div>
  <Field label="Your notes" helpId="notes-help" help="One note on each line, starting with its verse."><textarea ref={field} dir="auto" required rows={10} aria-describedby="notes-help" placeholder="Genesis 1:1 — your note" value={text} disabled={!!busy} onChange={event=>setText(event.target.value)} className={inputClass+" resize-y rounded-xl"}/></Field>
  <div className="grid gap-1 text-sm"><span aria-hidden="true" className="font-medium">Verse numbering</span><SelectMenu label="Verse numbering" fullWidth value={numbering} options={VERSE_NUMBERINGS} disabled={!!busy} onChange={setNumbering}/></div>
  {error}
  <button type="submit" disabled={!!busy||!text.trim()} aria-busy={busy==="check"} className={actionButtonClass("primary")+" justify-self-end"}><ButtonProgress pending={busy==="check"}><ListChecks aria-hidden="true" className="size-4"/>Check notes</ButtonProgress></button>
 </form>;
}

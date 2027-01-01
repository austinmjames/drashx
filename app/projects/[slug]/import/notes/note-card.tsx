import {Field,inputClass} from "@/app/components/form-field";
import {StatusLine} from "@/app/components/status-line";
import {photoNoteBodyReasons,type PhotoNoteReason,type PhotoNoteRow} from "@/lib/photo-note-parser";
import type {NoteVerse} from "@/lib/photo-note-verse";

export type DraftNote={key:number;raw:string;reference:string;body:string;place:PhotoNoteRow["canonical"];reasons:PhotoNoteReason[];checked:boolean};
const says:Record<PhotoNoteReason,string>={
 "missing-reference":"Add the verse this note is about.",
 "malformed-reference":"This verse could not be read. Write it like Genesis 1:1 or Genesis 1:1-3.",
 "ambiguous-range":"This range is not clear. Write it like Genesis 1:1-3.",
 "outside-catalog":"This verse is not in the Hebrew Bible or New Testament here.",
 "missing-body":"This note is empty.",
 "body-too-long":"This note is too long. Split it.",
 "unresolved-transcription":"Replace the marked words that could not be read.",
 "unresolved-footnote":"Remove the footnote code. Add the footnote after importing.",
 "inherited-heading":"The verse was taken from the line above. Check that it belongs here.",
};
/** What stops a note. A verse taken from a heading only needs the person's own tick. */
export const noteProblems=(row:DraftNote)=>[...row.reasons,...photoNoteBodyReasons(row.body)].filter(reason=>reason!=="inherited-heading");

export function NoteCard({row,number,verses,disabled,onChange,onLook}:{row:DraftNote;number:number;verses:readonly NoteVerse[];disabled:boolean;onChange:(next:Partial<DraftNote>)=>void;onLook:()=>void}){
 const problems=noteProblems(row),{place}=row,id=`note-${row.key}`,first=place?.start,last=place?.end??first;
 const passage=first&&last?verses.filter(verse=>verse.book===first.book&&verse.chapter===first.chapter&&verse.verse>=first.verse&&verse.verse<=last.verse).sort((a,b)=>a.verse-b.verse):[];
 const wrong=row.reasons.find(reason=>reason!=="inherited-heading"),about=wrong?says[wrong]:row.reasons.length?says["inherited-heading"]:"",text=photoNoteBodyReasons(row.body)[0],usable=!!place&&!problems.length;
 return <li className="min-w-0"><fieldset disabled={disabled} className="grid min-w-0 gap-3 rounded-2xl bg-md-surface-container p-4 lg:grid-cols-2 lg:gap-x-6"><legend className="sr-only">Note {number}</legend>
  <div className="grid min-w-0 content-start gap-3">
   <Field label="Verse" helpId={`${id}-verse`} error={wrong&&about} help={about||undefined}><input dir="auto" autoComplete="off" maxLength={120} aria-invalid={!!wrong||undefined} aria-describedby={about?`${id}-verse`:undefined} className={inputClass} value={row.reference}
    onChange={event=>onChange({reference:event.target.value,place:null,checked:false})} onBlur={()=>{if(!place)onLook();}} onKeyDown={event=>{if(event.key==="Enter"){event.preventDefault();onLook();}}}/></Field>
   <Field label="Note" helpId={`${id}-text`} error={text&&says[text]}><textarea dir="auto" rows={3} aria-invalid={!!text||undefined} aria-describedby={text?`${id}-text`:undefined} className={inputClass+" field-sizing-content max-h-80 resize-y rounded-xl"} value={row.body} onChange={event=>onChange({body:event.target.value,checked:false})}/></Field>
  </div>
  <div className="grid min-w-0 content-start gap-3 text-sm">
   <div className="min-w-0"><p className="text-[13px] text-fg-secondary">You pasted</p><p dir="auto" className="whitespace-pre-wrap wrap-anywhere">{row.raw}</p></div>
   {passage.length>0&&<div role="group" aria-label={`Verse for note ${number}`} tabIndex={0} className="grid max-h-72 min-w-0 gap-2 overflow-y-auto rounded-xl bg-canvas p-3 focus-visible:outline-2 focus-visible:outline-focus-ring">{passage.map(verse=><div key={verse.id} className="grid min-w-0 gap-1"><p className="text-[13px] text-fg-secondary tabular-nums">{verse.chapter}:{verse.verse}</p>
    {/[\u0590-\u05FF]/u.test(verse.original)?<p lang="he" dir="rtl" className="font-hebrew text-lg leading-loose">{verse.original}</p>:verse.original&&<p lang="grc" dir="ltr" className="font-greek text-lg leading-relaxed">{verse.original}</p>}
    <p>{verse.english}</p></div>)}</div>}
  </div>
  <div className="lg:col-span-2"><label className={`flex min-h-11 w-fit items-center gap-3 text-sm font-medium ${usable?"cursor-pointer":"opacity-50"}`}><input type="checkbox" className="size-5 shrink-0" checked={row.checked&&usable} disabled={!usable} onChange={event=>onChange({checked:event.target.checked})}/>Checked, add this note</label>
   {!usable&&!about&&!text&&<StatusLine>Leave the Verse field to look it up.</StatusLine>}</div>
 </fieldset></li>;
}

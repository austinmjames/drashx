'use client';
import { actionButtonClass } from "@/app/components/action-button";
import { ButtonProgress } from "@/app/components/button-progress";
import { StatusNotice } from "@/app/components/status-notice";
import { StatusLine } from "@/app/components/status-line";
import {useState} from 'react';
import Link from 'next/link';
import { Undo2 } from 'lucide-react';
import { Field, fieldClass, inputClass } from '@/app/components/form-field';
import { SelectMenu } from '@/app/components/select-menu';
import { Switch } from '@/app/components/switch';
import {useActionConfirmation} from '@/app/components/action-confirmation';
import {DEFAULT_REPLACE_OPTIONS} from '@/lib/find-replace';
import type {NamedProjectTranslation} from '@/lib/named-project-translations';
import type {ReplaceScope} from '@/lib/manuscript-replacement';
import {previewManuscriptReplacement,commitManuscriptReplacement,undoManuscriptReplacement,type ReplaceRequest,type PreviewResult} from './actions';
const SCOPES=[{value:'translation',label:'Translation'},{value:'commentary',label:'Commentary'},{value:'article',label:'Articles'},{value:'all',label:'All three'}] as const;
type Receipt={request:Pick<ReplaceRequest,'workId'|'editionId'>;batch:string;count:number;records?:boolean};
export function FindReplaceClient({slug,editions,books,initialReceipt}:{slug:string;editions:NamedProjectTranslation[];books:{id:number;title:string;work_id:number}[];initialReceipt:Receipt|null}){
 const [editionId,setEditionId]=useState<number|null>(editions.length===1?editions[0].editionId:null),[bookId,setBookId]=useState<number|null>(null),[scope,setScope]=useState<ReplaceScope>('translation'),[query,setQuery]=useState(''),[replacement,setReplacement]=useState(''),[options,setOptions]=useState(DEFAULT_REPLACE_OPTIONS),[preview,setPreview]=useState<Extract<PreviewResult,{ok:true}>|null>(null),[selected,setSelected]=useState<string[]>([]),[busy,setBusy]=useState(false),[notice,setNotice]=useState<{error:boolean;text:string}|null>(null),[receipt,setReceipt]=useState<Receipt|null>(initialReceipt);
 const {confirm,confirmationDialog}=useActionConfirmation();
 const edition=editions.find(e=>e.editionId===editionId);const request=edition&&editionId?{workId:edition.workId,editionId,bookId,scope,query,replacement,options}:null;
 const all=!!preview&&selected.length===preview.matches.length;
 const reset=()=>{setPreview(null);setSelected([]);setNotice(null);};
 async function review(){if(!request)return;setBusy(true);reset();try{const result=await previewManuscriptReplacement(slug,request);if(result.ok){setPreview(result);setSelected([]);}else setNotice({error:true,text:result.error});}catch{setNotice({error:true,text:'The matches could not be loaded. Try again.'});}finally{setBusy(false);}}
 async function apply(trigger:HTMLElement){if(!request||!preview)return;const ok=await confirm({title:`Replace ${selected.length} ${selected.length===1?'match':'matches'}?`,description:'You can undo this until someone edits the same text.',action:`Replace ${selected.length}`},trigger);if(!ok)return;setBusy(true);try{const result=await commitManuscriptReplacement(slug,request,preview.digest,selected);if(result.ok){setReceipt({request,batch:result.batch,count:result.count});reset();setNotice({error:false,text:`${result.count} replacements applied.`});}else{reset();setNotice({error:true,text:result.error});}}catch{reset();setNotice({error:true,text:'The answer was lost. Reload this page to see whether it was replaced.'});}finally{setBusy(false);}}
 async function undo(){if(!receipt)return;setBusy(true);try{const result=await undoManuscriptReplacement(slug,receipt.request,receipt.batch);setNotice(result.ok?{error:false,text:'Replacement undone.'}:{error:true,text:result.error});if(result.ok)setReceipt(null);}catch{setNotice({error:true,text:'The answer was lost. Reload this page to check.'});}finally{setBusy(false);}}
 if(!editions.length)return <p className="text-sm text-fg-secondary">Name a translation first, then you can find and replace in it.</p>;
 return <div className="grid min-w-0 gap-4">
  <fieldset disabled={busy} className="grid min-w-0 gap-3 rounded-2xl bg-md-surface-container p-3 sm:p-4"><legend className="sr-only">Find and replace</legend>
   <div className="grid min-w-0 gap-3 sm:grid-cols-2">
    <Field label="Find"><input className={inputClass} dir="auto" autoComplete="off" maxLength={500} value={query} onChange={e=>{setQuery(e.target.value);reset();}}/></Field>
    <Field label="Replace with" help="Leave empty to remove it." helpId="replace-help"><input className={inputClass} dir="auto" autoComplete="off" maxLength={500} aria-describedby="replace-help" value={replacement} onChange={e=>{setReplacement(e.target.value);reset();}}/></Field>
   </div>
   <div className="grid min-w-0 gap-3 sm:grid-cols-3">
    <div className={fieldClass}><span>Translation</span><SelectMenu fullWidth label="Translation" placeholder="Choose a translation" disabled={busy} value={editionId?String(editionId):""} options={editions.map(e=>({value:String(e.editionId),label:`${e.workTitle} · ${e.name}`}))} onChange={value=>{setEditionId(Number(value));setBookId(null);reset();}}/></div>
    <div className={fieldClass}><span>Book</span><SelectMenu fullWidth label="Book" disabled={busy||!edition} value={bookId?String(bookId):""} options={[{value:"",label:"All books"},...books.filter(b=>b.work_id===edition?.workId).map(b=>({value:String(b.id),label:b.title}))]} onChange={value=>{setBookId(value?Number(value):null);reset();}}/></div>
    <div className={fieldClass}><span>Look in</span><SelectMenu<ReplaceScope> fullWidth label="Look in" disabled={busy} value={scope} options={SCOPES} onChange={value=>{setScope(value);reset();}}/></div>
   </div>
   <div className="grid min-w-0 gap-x-4 sm:grid-cols-3">{([['matchCase','Match case'],['wholeWord','Whole words'],['preserveCase','Keep capital letters']] as const).map(([key,label])=><Switch key={key} label={label} checked={options[key]} onChange={checked=>{setOptions({...options,[key]:checked});reset();}}/>)}</div>
   <p className="text-[13px] leading-5 text-fg-secondary">Footnotes and replies are not searched.</p>
   <button type="button" className={actionButtonClass(preview?.matches.length?"tonal":"primary")+" justify-self-start"} disabled={!request||!query.trim()||busy} aria-busy={busy||undefined} onClick={review}><ButtonProgress pending={busy&&!preview}>Preview matches</ButtonProgress></button>
  </fieldset>
  {notice&&<StatusLine error={notice.error}>{notice.text}</StatusLine>}
  {receipt&&<button disabled={busy} className={actionButtonClass("tonal")+" justify-self-start"} type="button" onClick={undo}><Undo2 aria-hidden="true" className="size-4"/>Undo {receipt.records?`last replacement (${receipt.count} records)`:`${receipt.count} replacements`}</button>}
  {preview&&<section aria-label="Matches" className="grid min-w-0 gap-2">
   <div className="flex min-w-0 flex-wrap items-center justify-between gap-2"><h2 className="font-medium">{preview.matches.length} {preview.matches.length===1?"match":"matches"}</h2>
    {!preview.truncated&&preview.matches.length>0&&<button type="button" disabled={busy} className={actionButtonClass("quiet")} onClick={()=>setSelected(all?[]:preview.matches.map(m=>m.id))}>{all?"Clear selection":"Select all"}</button>}</div>
   {preview.truncated&&<StatusNotice tone="warning">Too many matches. Choose one book or search for something longer.</StatusNotice>}
   {preview.matches.length>0&&<ul className="divide-y divide-border-subtle rounded-2xl bg-md-surface-container px-1 sm:px-2">{preview.matches.map(m=><li key={m.id} className="grid min-w-0 grid-cols-[auto_1fr] items-start py-1"><label className="grid size-11 place-items-center"><input disabled={busy||preview.truncated} aria-label={`Select ${m.before} → ${m.after||'(remove)'} in ${m.place}`} type="checkbox" className="size-5" checked={selected.includes(m.id)} onChange={e=>{setSelected(e.target.checked?[...selected,m.id]:selected.filter(s=>s!==m.id));}}/></label><div className="grid min-w-0 gap-1 pb-2 pe-2 text-sm"><Link href={m.href} className="flex min-h-11 items-center font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring">{m.place} · {m.kind}</Link><p dir="auto" className="wrap-anywhere text-fg-secondary">{m.context}</p><p dir="auto" className="wrap-anywhere"><del>{m.before}</del> → <strong>{m.after||'(remove)'}</strong></p></div></li>)}</ul>}
   {!preview.truncated&&selected.length>0&&<button type="button" disabled={busy} aria-busy={busy||undefined} className={actionButtonClass("primary")+" justify-self-start"} onClick={e=>void apply(e.currentTarget)}><ButtonProgress pending={busy}>Replace {selected.length}</ButtonProgress></button>}
  </section>}
  {confirmationDialog}</div>;
}

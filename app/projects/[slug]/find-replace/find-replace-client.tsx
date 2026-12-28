'use client';
import { actionButtonClass } from "@/app/components/action-button";
import { ButtonProgress } from "@/app/components/button-progress";
import { StatusNotice } from "@/app/components/status-notice";
import {NamedEditionMetadataFields} from '@/app/components/named-edition-metadata-fields';
import { StatusLine } from "@/app/components/status-line";
import {useRef,useState} from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Undo2 } from 'lucide-react';
import { Field, fieldClass, inputClass } from '@/app/components/form-field';
import { SelectMenu } from '@/app/components/select-menu';
import { Switch } from '@/app/components/switch';
import {useActionConfirmation} from '@/app/components/action-confirmation';
import {DEFAULT_REPLACE_OPTIONS} from '@/lib/find-replace';
import {normalizeNamedTranslation,originalNamedTranslationLabel,parseNamedTranslationMetadata,fullNamedTranslationLabel,compactNamedTranslationLabel,type NamedProjectTranslation} from '@/lib/named-project-translations';
import type {ReplaceScope} from '@/lib/manuscript-replacement';
import {previewManuscriptReplacement,commitManuscriptReplacement,undoManuscriptReplacement,type ReplaceReceiptRequest,type PreviewResult} from './actions';
const SCOPES=[{value:'translation',label:'Translation'},{value:'commentary',label:'Commentary'},{value:'article',label:'Articles'},{value:'all',label:'All three'}] as const;
type Receipt={request:ReplaceReceiptRequest;batch:string;count:number;records?:boolean};
const REVIEW_PAGE=60;
export function FindReplaceClient({slug,projectTitle,canEditTranslation,editions,books,initialReceipt,initialReceiptUnavailable}:{slug:string;projectTitle:string;canEditTranslation:boolean;editions:NamedProjectTranslation[];books:{id:number;title:string;work_id:number}[];initialReceipt:Receipt|null;initialReceiptUnavailable:boolean}){
 const existing=editions.filter(e=>e.editionId!==null);
 const first=existing.length===1?existing[0]:editions.length===1?editions[0]:null;
 const [created,setCreated]=useState<Record<number,NamedProjectTranslation>>({}),[reviewPage,setReviewPage]=useState(0);
 const defaultName=(e:NamedProjectTranslation|undefined|null)=>e?[...projectTitle+' '+e.workTitle].slice(0,120).join(''):'';
 const [newName,setNewName]=useState(defaultName(first)),[abbreviation,setAbbreviation]=useState(""),[editionYear,setEditionYear]=useState("");
 const possible=editions.map(e=>e.editionId===null?created[e.workId]??e:e);
 const [workId,setWorkId]=useState<number|null>(first?.workId??null),[bookId,setBookId]=useState<number|null>(null),[scope,setScope]=useState<ReplaceScope>(canEditTranslation?'translation':'commentary'),[query,setQuery]=useState(''),[replacement,setReplacement]=useState(''),[options,setOptions]=useState(DEFAULT_REPLACE_OPTIONS),[preview,setPreview]=useState<Extract<PreviewResult,{ok:true}>|null>(null),[selected,setSelected]=useState<string[]>([]),[pending,setPending]=useState<"preview"|"apply"|"undo"|null>(null),[uncertain,setUncertain]=useState<string|null>(initialReceiptUnavailable?"Recent replacement history could not be checked.":null),[notice,setNotice]=useState<{error:boolean;text:string}|null>(null),[receipt,setReceipt]=useState<Receipt|null>(initialReceipt);
 const gate=useRef(false);
 const busy=pending!==null||uncertain!==null;
 const {confirm,confirmationDialog}=useActionConfirmation();
 const edition=possible.find(e=>e.workId===workId),unnamed=edition?.editionId===null;
 const unsupported=unnamed&&edition?.baseEdition==='asv-1901';
 const request=edition&&!unsupported?{workId:edition.workId,editionId:edition.editionId,revision:edition.revision,baseEdition:edition.baseEdition,bookId,scope,query,replacement,options}:null;
 const suggestedName=defaultName(edition);
 const name=unnamed?normalizeNamedTranslation(newName):null;
 const metadata=unnamed&&edition?.metadataAvailable?parseNamedTranslationMetadata(abbreviation,editionYear):undefined;
 const shown=preview?.matches.slice(reviewPage*REVIEW_PAGE,(reviewPage+1)*REVIEW_PAGE)??[];
 const reviewPages=Math.ceil((preview?.matches.length??0)/REVIEW_PAGE);
 const scopeOptions=unnamed?SCOPES.filter(s=>s.value==='translation'):canEditTranslation?SCOPES:SCOPES.filter(s=>s.value==='commentary'||s.value==='article');
 const all=!!preview&&selected.length===preview.matches.length;
 const reset=()=>{setPreview(null);setSelected([]);setReviewPage(0);setNotice(null);};
 function begin(kind:"preview"|"apply"|"undo"){if(gate.current||busy)return false;gate.current=true;setPending(kind);return true;}
 function end(){gate.current=false;setPending(null);}
 function unconfirmed(text:string){reset();setUncertain(text);}
 async function review(){if(!request||!begin("preview"))return;reset();try{const result=await previewManuscriptReplacement(slug,request);if(result.ok){setPreview(result);setSelected([]);}else setNotice({error:true,text:result.error});}catch{setNotice({error:true,text:'The matches could not be loaded. Try again.'});}finally{end();}}
 async function apply(trigger:HTMLElement){
  if(busy||gate.current||!request||!preview||!edition||preview.truncated||!selected.length||unnamed&&(!name||edition.metadataAvailable&&!metadata))return;
  gate.current=true;
  try{
   const ok=await confirm({title:`Replace ${selected.length} ${selected.length===1?'match':'matches'}?`,description:unnamed?'This creates “'+name+'” and locks its base. You can undo the wording until someone edits the same text.':'You can undo this until someone edits the same text.',action:`Replace ${selected.length}`},trigger);
   if(!ok)return;
   setPending("apply");
   try{
    const result=await commitManuscriptReplacement(slug,request,preview.digest,selected,name,metadata??undefined);
    if(result.ok){if(unnamed&&name)setCreated(old=>({...old,[edition.workId]:{...edition,editionId:result.editionId,revision:1,name,legacy:false,...(metadata??{})}}));setReceipt({request:{workId:request.workId,editionId:result.editionId},batch:result.batch,count:result.count});reset();setNotice({error:false,text:`${result.count} replacements applied.`});}
    else if(result.uncertain)unconfirmed(result.error);else{reset();setNotice({error:true,text:result.error});}
   }catch{unconfirmed('The replacement response was lost. It may already have been applied.');}
  }finally{end();}
 }
 async function undo(){if(!receipt||!begin("undo"))return;try{
  const result=await undoManuscriptReplacement(slug,receipt.request,receipt.batch);
  if(result.ok){reset();setReceipt(null);setNotice({error:false,text:'Replacement undone.'});}
  else if(result.uncertain)unconfirmed(result.error);else setNotice({error:true,text:result.error});
 }catch{unconfirmed('The Undo response was lost. It may already have restored the text.');}finally{end();}}
 if(!editions.length)return <p className="text-sm text-fg-secondary">No editable translation is available.</p>;
 return <div className="grid min-w-0 gap-4">
  <fieldset disabled={busy} className="grid min-w-0 gap-3 rounded-2xl bg-md-surface-container p-3 sm:p-4"><legend className="sr-only">Find and replace</legend>
   <div className="grid min-w-0 gap-3 sm:grid-cols-2">
    <Field label="Find"><input className={inputClass} dir="auto" autoComplete="off" maxLength={500} value={query} onChange={e=>{setQuery(e.target.value);reset();}}/></Field>
    <Field label="Replace with" help="Leave empty to remove it." helpId="replace-help"><input className={inputClass} dir="auto" autoComplete="off" maxLength={500} aria-describedby="replace-help" value={replacement} onChange={e=>{setReplacement(e.target.value);reset();}}/></Field>
   </div>
   <div className="grid min-w-0 gap-3 sm:grid-cols-3">
    <div className={fieldClass}><span>Translation</span><SelectMenu fullWidth label="Translation" placeholder="Choose a translation" disabled={busy} value={workId?String(workId):""} options={possible.map(e=>({value:String(e.workId),label:`${e.workTitle} · ${e.name?fullNamedTranslationLabel(e):originalNamedTranslationLabel(e)+" (new)"}`,compactLabel:e.name&&(e.abbreviation||e.editionYear)?`${e.workTitle} · ${compactNamedTranslationLabel(e)}`:undefined}))} onChange={value=>{setWorkId(Number(value));setBookId(null);setScope(canEditTranslation?"translation":"commentary");setNewName(defaultName(possible.find(e=>e.workId===Number(value))));setAbbreviation("");setEditionYear("");reset();}}/></div>
    <div className={fieldClass}><span>Book</span><SelectMenu fullWidth label="Book" disabled={busy||!edition} value={bookId?String(bookId):""} options={[{value:"",label:"All books"},...books.filter(b=>b.work_id===edition?.workId).map(b=>({value:String(b.id),label:b.title}))]} onChange={value=>{setBookId(value?Number(value):null);reset();}}/></div>
    <div className={fieldClass}><span>Look in</span><SelectMenu<ReplaceScope> fullWidth label="Look in" disabled={busy} value={scope} options={scopeOptions} onChange={value=>{setScope(value);reset();}}/></div>
   </div>
   <div className="grid min-w-0 gap-x-4 sm:grid-cols-3">{([['matchCase','Match case'],['wholeWord','Whole words'],['preserveCase','Keep capital letters']] as const).map(([key,label])=><Switch key={key} label={label} checked={options[key]} onChange={checked=>{setOptions({...options,[key]:checked});reset();}}/>)}</div>
   <p className="text-[13px] leading-5 text-fg-secondary">Footnotes and replies are not searched.</p>
   {unsupported?<StatusNotice tone="warning">The original ASV text cannot yet be searched here.</StatusNotice>:unnamed?<p className="text-sm text-fg-secondary">You can preview the original text now. Saving the first replacement names your translation and locks its base.</p>:edition?.baseEdition==='asv-1901'&&(scope==='translation'||scope==='all')?<StatusNotice tone="warning">ASV translation search covers saved edits only, not the original ASV text.</StatusNotice>:null}
   <button type="button" className={actionButtonClass(preview?.matches.length?"tonal":"primary")+" justify-self-start"} disabled={!request||!query.trim()||busy} aria-busy={pending==="preview"||undefined} onClick={review}><ButtonProgress pending={pending==="preview"}>Preview matches</ButtonProgress></button>
  </fieldset>
  {pending&&<StatusLine>{pending==="preview"?"Loading matches…":pending==="apply"?"Applying replacements…":"Undoing replacement…"}</StatusLine>}
  {uncertain&&<StatusNotice tone="error">{uncertain} Reload to check the recent replacement and current text before making another change. <button type="button" className={actionButtonClass("tonal")+" mt-2"} onClick={()=>window.location.reload()}>Reload page</button></StatusNotice>}
  {notice&&<StatusLine error={notice.error}>{notice.text}</StatusLine>}
  {receipt&&<button disabled={busy} className={actionButtonClass("tonal")+" justify-self-start"} type="button" aria-busy={pending==="undo"||undefined} onClick={undo}><ButtonProgress pending={pending==="undo"}><Undo2 aria-hidden="true" className="size-4"/>Undo {receipt.records?`last replacement (${receipt.count} records)`:`${receipt.count} replacements`}</ButtonProgress></button>}
  {preview&&<section aria-label="Matches" className="grid min-w-0 gap-2">
   <div className="flex min-w-0 flex-wrap items-center justify-between gap-2"><h2 className="font-medium">{preview.truncated?"At least ":""}{preview.matches.length} {preview.matches.length===1?"match":"matches"}{preview.editedOnly?" · ASV saved edits only":""}</h2>
    {!preview.truncated&&preview.matches.length>0&&<button type="button" disabled={busy} className={actionButtonClass("quiet")} onClick={()=>setSelected(all?[]:preview.matches.map(m=>m.id))}>{all?"Clear selection":"Select all"}</button>}</div>
   {preview.truncated&&<StatusNotice tone="warning">Too many matches for one review. Choose one book or search for something longer. Nothing has been replaced.</StatusNotice>}
   {preview.matches.length>0&&<ul className="divide-y divide-border-subtle rounded-2xl bg-md-surface-container px-1 sm:px-2">{shown.map(m=><li key={m.id} className="grid min-w-0 grid-cols-[auto_1fr] items-start py-1"><label className="grid size-11 place-items-center"><input disabled={busy||preview.truncated} aria-label={`Select ${m.before} → ${m.after||'(remove)'} in ${m.place}`} type="checkbox" className="size-5" checked={selected.includes(m.id)} onChange={e=>{setSelected(e.target.checked?[...selected,m.id]:selected.filter(s=>s!==m.id));}}/></label><div className="grid min-w-0 gap-1 pb-2 pe-2 text-sm"><Link href={m.href} className="flex min-h-11 items-center font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring">{m.place} · {m.kind}{m.kind!=="translation"?" · "+m.field:""}</Link><p dir="auto" className="wrap-anywhere text-fg-secondary">{m.context}</p><p dir="auto" className="wrap-anywhere"><del>{m.before}</del> → <strong>{m.after||'(remove)'}</strong></p></div></li>)}</ul>}
   {reviewPages>1&&<nav aria-label="Match review pages" className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm text-fg-secondary">{reviewPage*REVIEW_PAGE+1}–{Math.min((reviewPage+1)*REVIEW_PAGE,preview.matches.length)} of {preview.matches.length}</span><div className="flex items-center gap-1"><button type="button" className={actionButtonClass("quiet")} aria-label="Previous matches" disabled={reviewPage===0||busy} onClick={()=>setReviewPage(p=>p-1)}><ChevronLeft aria-hidden="true" className="size-4 rtl:rotate-180"/></button><button type="button" className={actionButtonClass("quiet")} aria-label="Next matches" disabled={reviewPage+1>=reviewPages||busy} onClick={()=>setReviewPage(p=>p+1)}><ChevronRight aria-hidden="true" className="size-4 rtl:rotate-180"/></button></div></nav>}
   {!preview.truncated&&selected.length>0&&unnamed&&<Field label="Translation name"><input className={inputClass} dir="auto" maxLength={120} placeholder={suggestedName} value={newName} disabled={busy} onChange={e=>setNewName(e.target.value)} /></Field>}
   {!preview.truncated&&selected.length>0&&unnamed&&edition?.metadataAvailable&&<NamedEditionMetadataFields abbreviation={abbreviation} editionYear={editionYear} onAbbreviation={setAbbreviation} onEditionYear={setEditionYear} disabled={busy}/>}
   {!preview.truncated&&selected.length>0&&<button type="button" disabled={busy||unnamed&&(!name||edition?.metadataAvailable&&!metadata)} aria-busy={pending==="apply"||undefined} className={actionButtonClass("primary")+" justify-self-start"} onClick={e=>void apply(e.currentTarget)}><ButtonProgress pending={pending==="apply"}>Replace {selected.length}</ButtonProgress></button>}
  </section>}
  {confirmationDialog}</div>;
}

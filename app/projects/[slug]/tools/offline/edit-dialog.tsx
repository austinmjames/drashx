"use client";
import {Check,Superscript,X} from "lucide-react";
import {useRef} from "react";
import {actionButtonClass} from "@/app/components/action-button";
import {ButtonProgress} from "@/app/components/button-progress";
import {Field,inputClass} from "@/app/components/form-field";
import {ModalDialog} from "@/app/components/modal-dialog";
import {SelectMenu} from "@/app/components/select-menu";
import {StatusNotice} from "@/app/components/status-notice";
import type {OfflineTarget} from "@/lib/offline-edit-outbox";
import {decodeOfflinePayload,type OfflinePayload} from "@/lib/offline-edit-rpc";

export type Draft={target:OfflineTarget;baseRevision:string;place:string;body:string;notes:{sort_order:number;body:string}[];style:"lemma"|"note"|"callout";title:string;end:number|null;original:string};
export function draftFrom(target:OfflineTarget,baseRevision:string,place:string,content:OfflinePayload|null):Draft{
 const draft={target,baseRevision,place,body:content?.body??"",notes:content?.notes??[],style:content&&"style" in content?content.style:"lemma" as const,title:content&&"title" in content?content.title:"",end:content&&"end" in content?content.end:null};
 return {...draft,original:JSON.stringify([draft.body,draft.notes,draft.style,draft.title])};
}
export const draftChanged=(draft:Draft)=>draft.original!==JSON.stringify([draft.body,draft.notes,draft.style,draft.title]);
/** The exact words that will be stored and sent, or what is still missing. */
export function draftPayload(draft:Draft):{payload:string}|{problem:string}{
 const words={body:draft.body,notes:draft.notes.map(note=>({...note,body:note.body.trim()}))},value=draft.target.kind==="translation"?words:{...words,style:draft.style,title:draft.title.trim(),end:draft.end};
 if(!draft.body.trim())return {problem:"Write something first."};
 if(draft.style==="callout"&&!draft.title.trim())return {problem:"A callout needs a title."};
 if(words.notes.some(note=>!note.body))return {problem:"Fill in or remove the empty footnote."};
 return decodeOfflinePayload(draft.target.kind,value)?{payload:JSON.stringify(value)}:{problem:"Every footnote mark needs its footnote, and a note can have up to 20,000 characters."};
}
export function EditDialog({draft,saving,problem,onChange,onSave,onClose}:{draft:Draft;saving:boolean;problem:string;onChange:(next:Draft)=>void;onSave:()=>void;onClose:()=>void}){
 const area=useRef<HTMLTextAreaElement>(null),note=draft.target.kind==="commentary";
 function addFootnote(){
  const order=Math.max(0,...draft.notes.map(item=>item.sort_order),...[...draft.body.matchAll(/\{\{fn:(\d+)\}\}/g)].map(match=>Number(match[1])))+1,at=area.current?.selectionEnd??draft.body.length;
  if(order>9999||draft.notes.length>=100)return;
  onChange({...draft,body:`${draft.body.slice(0,at)}{{fn:${order}}}${draft.body.slice(at)}`,notes:[...draft.notes,{sort_order:order,body:""}]});
 }
 return <ModalDialog title={`${note?"Note":"Translation"} · ${draft.place}`} className="text-start md:max-w-xl" busy={saving} onClose={onClose} initialFocus={area}
  footer={<><button type="button" disabled={saving} className={actionButtonClass("quiet")} onClick={onClose}>Cancel</button><button type="button" disabled={saving} aria-busy={saving} className={actionButtonClass("primary")} onClick={onSave}><ButtonProgress pending={saving}><Check aria-hidden="true" className="size-4"/>Save</ButtonProgress></button></>}>
  <div className="grid min-w-0 gap-3">
   {note&&<div className="grid min-w-0 gap-3 sm:grid-cols-[minmax(0,1fr)_10rem]"><Field label={draft.style==="callout"?"Title":"Title (optional)"}><input dir="auto" maxLength={200} disabled={saving} className={inputClass} value={draft.title} onChange={event=>onChange({...draft,title:event.target.value})}/></Field>
    <div className="grid content-start gap-1 text-sm"><span aria-hidden="true" className="font-medium">Style</span><SelectMenu label="Style" fullWidth disabled={saving} value={draft.style} options={[{value:"lemma",label:"Default"},{value:"note",label:"Boxed"},{value:"callout",label:"Callout"}]} onChange={style=>onChange({...draft,style})}/></div></div>}
   <Field label="Text"><textarea ref={area} dir="auto" rows={7} disabled={saving} className={inputClass+" field-sizing-content max-h-[45dvh] min-h-40 resize-y rounded-xl"} value={draft.body} onChange={event=>onChange({...draft,body:event.target.value})}/></Field>
   {draft.notes.map((item,index)=><div key={item.sort_order} className="flex min-w-0 items-end gap-1"><div className="min-w-0 flex-1"><Field label={`Footnote ${item.sort_order}`}><textarea dir="auto" rows={2} disabled={saving} className={inputClass+" resize-y rounded-xl"} value={item.body} onChange={event=>onChange({...draft,notes:draft.notes.map((old,at)=>at===index?{...old,body:event.target.value}:old)})}/></Field></div>
    <button type="button" disabled={saving} title="Remove footnote" aria-label={`Remove footnote ${item.sort_order}`} className={actionButtonClass("quiet",true)} onClick={()=>onChange({...draft,body:draft.body.replaceAll(`{{fn:${item.sort_order}}}`,""),notes:draft.notes.filter((_,at)=>at!==index)})}><X aria-hidden="true" className="size-5"/></button></div>)}
   <button type="button" disabled={saving} className={actionButtonClass("quiet")+" w-fit"} onClick={addFootnote}><Superscript aria-hidden="true" className="size-4"/>Add footnote</button>
   {problem&&<StatusNotice tone="error">{problem}</StatusNotice>}
  </div>
 </ModalDialog>;
}

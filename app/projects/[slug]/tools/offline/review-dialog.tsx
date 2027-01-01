"use client";
import {Copy} from "lucide-react";
import {actionButtonClass} from "@/app/components/action-button";
import {showActionToast} from "@/app/components/action-toast";
import {ModalDialog} from "@/app/components/modal-dialog";
import {Skeleton} from "@/app/components/skeleton";
import {StatusNotice} from "@/app/components/status-notice";
import type {OfflineEdit} from "@/lib/offline-edit-outbox";
import type {OfflinePayload,OfflineSnapshot} from "@/lib/offline-edit-rpc";

/** What the project has now. "refused" when this edit may not be made here any more. */
export type Latest=OfflineSnapshot|"refused"|"failed"|null;
export const contentOf=(edit:OfflineEdit)=>JSON.parse(edit.payload) as OfflinePayload;
export const plainText=(content:OfflinePayload)=>[...("title" in content&&content.title?[content.title]:[]),content.body.replace(/\{\{fn:(\d+)\}\}/g,"{$1}"),...content.notes.map(note=>`{${note.sort_order}} ${note.body}`)].join("\n");
function Version({title,content}:{title:string;content:OfflinePayload|null}){
 return <section className="grid min-w-0 content-start gap-1 rounded-xl bg-md-surface-container p-3"><h3 className="text-[13px] text-fg-secondary">{title}</h3>{content?<p dir="auto" className="text-sm whitespace-pre-wrap wrap-anywhere">{plainText(content)}</p>:<p className="text-sm">Nothing yet.</p>}</section>;
}
/** Both versions beside each other. Nothing is replaced until the person chooses. */
export function ReviewDialog({edit,place,latest,busy,problem,onMine,onSaved,onRetry,onClose}:{edit:OfflineEdit;place:string;latest:Latest;busy:boolean;problem:string;onMine:(latest:OfflineSnapshot)=>void;onSaved:()=>void;onRetry:()=>void;onClose:()=>void}){
 const mine=contentOf(edit),ready=latest!==null&&typeof latest!=="string"?latest:null;
 const copy=()=>void navigator.clipboard.writeText(plainText(mine)).then(()=>showActionToast("Text copied."),()=>showActionToast("Select the text and copy it.","error"));
 return <ModalDialog title={place} className="text-start md:max-w-2xl" busy={busy} onClose={onClose}
  description={edit.state==="conflict"?"This was changed in the project after you opened it. Choose which version to keep.":"This could not be added with your access at that time. Check it and choose."}
  footer={<><button type="button" disabled={busy} className={actionButtonClass("quiet")} onClick={copy}><Copy aria-hidden="true" className="size-4"/>Copy mine</button><button type="button" disabled={busy} className={actionButtonClass("tonal")} onClick={onSaved}>{ready?.content?"Keep the project’s":"Discard mine"}</button>
   {ready&&<button type="button" disabled={busy} aria-busy={busy} className={actionButtonClass("primary")} onClick={()=>onMine(ready)}>Use mine</button>}</>}>
  <div className="grid min-w-0 gap-3">
   {latest==="refused"&&<StatusNotice tone="warning">This cannot be added from here now. It may have been deleted or shared, or your access changed. Copy your text before you discard it.</StatusNotice>}
   {latest==="failed"&&<StatusNotice tone="error" retry={onRetry}>The project’s version could not be loaded.</StatusNotice>}
   <div className="grid min-w-0 gap-3 md:grid-cols-2">{latest===null?<Skeleton className="h-24 rounded-xl"/>:ready&&<Version title="In the project" content={ready.content}/>}<Version title="On this device" content={mine}/></div>
   {problem&&<StatusNotice tone="error">{problem}</StatusNotice>}
  </div>
 </ModalDialog>;
}

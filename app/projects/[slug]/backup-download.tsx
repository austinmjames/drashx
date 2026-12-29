"use client";
import {useState} from "react";
import {Download} from "lucide-react";
import {actionButtonClass} from "@/app/components/action-button";
import {ButtonProgress} from "@/app/components/button-progress";
import {StatusNotice} from "@/app/components/status-notice";
export function ProjectBackupDownload({slug}:{slug:string}){
  const [busy,setBusy]=useState(false),[error,setError]=useState(""),[done,setDone]=useState(false);
  async function download(){
    setBusy(true);setError("");setDone(false);
    let url="";
    try{
      const res=await fetch(`/projects/${encodeURIComponent(slug)}/backup`,{cache:"no-store"});
      if(!res.ok){const msg=await res.json().catch(()=>null);setError(typeof msg?.error==="string"?msg.error:"The backup could not be downloaded.");return;}
      const blob=await res.blob();url=URL.createObjectURL(blob);
      const link=document.createElement("a");link.href=url;link.download=`${slug}-drashx-backup-v1.json`;document.body.append(link);link.click();link.remove();
      setDone(true);
    }catch{setError("The backup could not be downloaded. Try again.");}
    finally{if(url)setTimeout(()=>URL.revokeObjectURL(url),30_000);setBusy(false);}
  }
  return <section className="grid min-w-0 gap-2 rounded-2xl bg-md-surface-container p-4" aria-labelledby="project-backup-heading">
    <h2 id="project-backup-heading" className="font-semibold">Project draft backup</h2>
    <p className="text-sm text-fg-secondary">Download your current writing and research data as private JSON. This does not include account data, personal notes, member access, discussion replies, previous revisions or image files. Keep the file somewhere safe.</p>
    <p className="text-sm text-fg-secondary">Restore on this installation to a new private project. The original stays unchanged. Images and internal links need additional restoration support. Limit: 4 MB.</p>
    <div><button type="button" disabled={busy} aria-busy={busy||undefined} onClick={download} className={actionButtonClass("outlined")}><ButtonProgress pending={busy}><Download className="size-4" aria-hidden="true"/>Download backup</ButtonProgress></button></div>
    {error&&<StatusNotice tone="error">{error}</StatusNotice>}
    {done&&<StatusNotice tone="success">Your backup download was started.</StatusNotice>}
  </section>
}

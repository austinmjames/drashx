"use client";
import {useRef,useState} from "react";
import {useRouter} from "next/navigation";
import {Upload,FolderPlus} from "lucide-react";
import {actionButtonClass} from "@/app/components/action-button";
import {accountControlClass} from "@/app/components/account-fields";
import {ButtonProgress} from "@/app/components/button-progress";
import {StatusNotice} from "@/app/components/status-notice";
import {decodeBackupPreview, PROJECT_BACKUP_MAX_BYTES, type BackupPreview} from "@/lib/project-backup";

export function RestoreBackupForm(){
  const router=useRouter(),fileRef=useRef<File|null>(null),requestRef=useRef(""),inFlight=useRef(false);
  const [preview,setPreview]=useState<BackupPreview|null>(null),[title,setTitle]=useState(""),[busy,setBusy]=useState<"preview"|"restore"|null>(null),[error,setError]=useState("");
  async function chooseFile(file:File|undefined){
    if(inFlight.current)return;
    setPreview(null);setTitle("");setError("");fileRef.current=null;requestRef.current="";
    if(!file)return;
    if(!file.size||file.size>PROJECT_BACKUP_MAX_BYTES){setError("Choose a nonempty JSON backup up to 4 MB.");return;}
    inFlight.current=true;setBusy("preview");
    try{
      const res=await fetch("/api/project-backup?mode=preview",{method:"POST",headers:{"Content-Type":"application/json","x-drashx-backup-intent":"1"},body:file});
      const data=await res.json().catch(()=>null),decoded=decodeBackupPreview(data?.preview);
      if(!res.ok||!decoded){setError(typeof data?.error==="string"?data.error:"This backup could not be read.");return;}
      fileRef.current=file;requestRef.current=crypto.randomUUID();setPreview(decoded);setTitle(`${decoded.title.slice(0,188).replace(/[\uD800-\uDBFF]$/u,"")} (restored)`);
    }catch{setError("The backup could not be read. Choose it again to retry.");}
    finally{inFlight.current=false;setBusy(null);}
  }
  async function restore(){
    if(inFlight.current||!preview||preview.blockers.length||!fileRef.current||!title.trim()||title.length>200)return;
    inFlight.current=true;setBusy("restore");setError("");
    try{
      const res=await fetch("/api/project-backup?mode=restore",{method:"POST",headers:{"Content-Type":"application/json","x-drashx-backup-intent":"1","x-drashx-backup-title":encodeURIComponent(title.trim()),"x-drashx-backup-request":requestRef.current},body:fileRef.current});
      const data=await res.json().catch(()=>null);
      if(!res.ok||typeof data?.slug!=="string"||! /^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(data.slug)){setError(typeof data?.error==="string"?data.error:"The restoration could not be confirmed. Retry to check the same request.");return;}
      router.push(`/projects/${data.slug}?created=1`);router.refresh();
    }catch{setError("The restoration could not be confirmed. Retry to check the same request.");}
    finally{inFlight.current=false;setBusy(null);}
  }
  const count=(key:string)=>preview?.counts[key]??0;
  const label=(n:number,singular:string,plural:string)=>`${n.toLocaleString()} ${n===1?singular:plural}`;
  return <section className="grid min-w-0 gap-3 rounded-2xl bg-md-surface-container p-4" aria-label="Backup file restoration">
    <p className="text-sm text-fg-secondary">Choose an unmodified backup from your account on this installation. The current draft will be restored to a new private project. No members, published pages or discussion replies are copied. The original is not changed.</p>
    <label htmlFor="project-backup-file" className="font-medium flex gap-2 items-center"><Upload className="size-4" aria-hidden="true"/>Backup JSON file</label>
    <input id="project-backup-file" type="file" accept=".json,application/json" disabled={busy!==null} className="block min-w-0 w-full max-w-full rounded-2xl border border-border-control p-3 text-sm file:mr-3 file:rounded-full file:border-0 file:bg-md-secondary-container file:px-3 file:py-2 file:text-fg-primary" onChange={e=>{const file=e.target.files?.[0];e.target.value="";void chooseFile(file);}} />
    {busy==="preview"&&<p role="status" className="text-sm text-fg-secondary">Checking the backup…</p>}
    {error&&<StatusNotice tone="error">{error}</StatusNotice>}
    {preview&&<div className="grid min-w-0 gap-3 border-t border-border-subtle pt-3">
      <div><h2 className="font-semibold">Backup preview</h2><p dir="auto" className="text-sm text-fg-secondary wrap-anywhere">{preview.title}</p></div>
      <ul className="grid gap-1 text-sm">
        <li>{label(count("commentaries"),"commentary entry","commentary entries")}</li>
        <li>{label(count("project_verse_translations")+count("project_section_translations")+count("project_language_verses"),"translation entry","translation entries")}</li>
        <li>{label(count("chapter_intro_articles")+count("articles"),"article","articles")}</li>
        <li>{label(count("project_maps"),"map","maps")} · {label(count("project_timelines"),"timeline","timelines")} · {label(count("project_documents"),"research document","research documents")}</li>
      </ul>
      <div><h3 className="text-sm font-medium">Not included</h3><ul className="list-disc ps-5 text-sm text-fg-secondary">{preview.exclusions.map((text,index)=><li key={index}>{text}</li>)}</ul></div>
      {preview.blockers.length>0?<StatusNotice tone="warning">{preview.blockers.join(" ")}</StatusNotice>:<form className="grid min-w-0 gap-2" onSubmit={e=>{e.preventDefault();void restore();}}>
        <label htmlFor="restore-name" className="text-sm font-medium">New private project name</label>
        <input id="restore-name" value={title} onChange={e=>setTitle(e.target.value)} maxLength={200} required disabled={busy!==null} className={accountControlClass}/>
        <p className="text-xs text-fg-secondary">Restoring will create a separate project. Keep the file in case you need it later.</p>
        <button disabled={busy!==null||!title.trim()} aria-busy={busy==="restore"||undefined} className={actionButtonClass("primary")+" justify-self-start"} type="submit"><ButtonProgress pending={busy==="restore"}><FolderPlus aria-hidden="true" className="size-4"/>Restore as new project</ButtonProgress></button>
      </form>}
    </div>}
  </section>;
}

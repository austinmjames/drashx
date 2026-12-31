"use client";
import {useEffect,useState} from "react";
import {Bookmark,Highlighter,Trash2} from "lucide-react";
import Link from "next/link";
import {actionButtonClass} from "@/app/components/action-button";
import {Skeleton} from "@/app/components/skeleton";
import {StatusNotice} from "@/app/components/status-notice";
import {publicPassageHref} from "@/lib/project-passage";
type Entry={id:string;kind:"bookmark"|"highlight";color:string|null;book:string;title:string;chapter:number;startNumber:number;endNumber:number;startLabel:string;endLabel:string};
export function SavedPassages(){
  const [entries,setEntries]=useState<Entry[]>([]),[page,setPage]=useState(1),[next,setNext]=useState<number|null>(null),[busy,setBusy]=useState(true),[error,setError]=useState(""),[retry,setRetry]=useState(0),[removing,setRemoving]=useState<string|null>(null),[message,setMessage]=useState("");
  useEffect(()=>{
    const ctrl=new AbortController();
    void (async()=>{
      try{const res=await fetch("/api/account/reading-marks?page="+page,{cache:"no-store",signal:ctrl.signal});if(!res.ok)throw Error();const data=await res.json();if(!ctrl.signal.aborted){setEntries(data.items);setNext(data.nextPage);setError("");}}
      catch{if(!ctrl.signal.aborted)setError("Couldn’t load saved passages.");}
      finally{if(!ctrl.signal.aborted)setBusy(false);}
    })();
    return ()=>ctrl.abort();
  },[page,retry]);
  function refresh(){setBusy(true);setError("");setRetry(n=>n+1);}
  async function remove(item:Entry){
    if(removing)return;setRemoving(item.id);setMessage("");setError("");
    try{const res=await fetch("/api/account/reading-marks",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:item.id})});if(!res.ok)throw Error();setEntries(items=>items.filter(i=>i.id!==item.id));setMessage("Saved passage removed.");}
    catch{setError("Couldn’t remove the saved passage. Try again.");}finally{setRemoving(null);}
  }
  const change=(n:number)=>{setBusy(true);setMessage("");setEntries([]);setPage(n);};
  return <section className="grid min-w-0 gap-3" aria-label="Personal bookmarks and highlights">
    <p className="text-sm text-fg-secondary">Your bookmarks and highlights are private. They never appear in project manuscripts or public pages.</p>
    {error&&<StatusNotice tone="error" retry={refresh}>{error}</StatusNotice>}
    {busy?<div role="status" aria-label="Loading saved passages" className="grid gap-2">{[0,1,2].map(row=><Skeleton key={row} className="h-11 w-full"/>)}</div>:!entries.length&&!error?<p className="rounded-2xl bg-md-surface-container p-4 text-sm text-fg-secondary">No saved passages on this page. Open a verse in the Reader to save it.</p>:<ul className="divide-y divide-border-subtle rounded-2xl bg-md-surface-container p-1">
      {entries.map(item=>{
        const Icon=item.kind==="bookmark"?Bookmark:Highlighter,label=item.title+" "+item.chapter+":"+item.startLabel+(item.endLabel!==item.startLabel?"–"+item.endLabel:"");
        return <li key={item.id} className="flex min-w-0 items-center gap-1">
          <Link href={publicPassageHref(item.book,item.chapter,item.startNumber||undefined,item.endNumber)} prefetch={false} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-3 hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><Icon className="size-5 shrink-0" aria-hidden="true"/><span className="grid min-w-0 gap-1"><span className="font-medium wrap-anywhere">{label}</span><span className="text-xs text-fg-secondary">{item.kind==="bookmark"?"Bookmark":item.color?item.color+" highlight":"Highlight"}</span></span></Link>
          <button type="button" className={actionButtonClass("quiet",true)} aria-label={"Remove "+label+" "+item.kind} disabled={removing!==null} onClick={()=>void remove(item)}><Trash2 className="size-4" aria-hidden="true"/></button>
        </li>;
      })}
    </ul>}
    <p role="status" className="text-sm text-fg-secondary">{message}</p>
    <div className="flex flex-wrap items-center justify-between gap-2">{page>1&&<button type="button" className={actionButtonClass()} disabled={busy} onClick={()=>change(page-1)}>Previous</button>}{next&&<button type="button" className={actionButtonClass()+" ms-auto"} disabled={busy} onClick={()=>change(next)}>Next</button>}</div>
  </section>;
}

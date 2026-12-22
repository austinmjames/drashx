"use client";

import { Ban, Unlock } from "lucide-react";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setProfileBlock } from "@/app/actions/profile-block";
import { showActionToast } from "@/app/components/action-toast";
import { StatusNotice } from "@/app/components/status-notice";

export function BlockProfileButton({handle,initial}:{handle:string;initial:boolean}){
  const router=useRouter();
  const [blocked,setBlocked]=useState(initial);
  const [lastInitial,setLastInitial]=useState(initial);
  if(initial!==lastInitial){setLastInitial(initial);setBlocked(initial);}
  const [error,setError]=useState("");
  const [pending,startTransition]=useTransition();
  const Icon=blocked?Unlock:Ban;
  function change(){
    if(pending)return;
    if(!blocked&&!window.confirm(`Block @${handle}? Replies, mentions and project invitation acceptance between you will be restricted. You can still read shared project content and unblock later.`))return;
    setError("");
    startTransition(async()=>{
      try{
        const result=await setProfileBlock(handle,!blocked);
        if(typeof result.blocked!=="boolean"){setError(result.error??"The change could not be saved.");return;}
        setBlocked(result.blocked);showActionToast(result.blocked?"Account blocked.":"Account unblocked.");router.refresh();
      }catch{setError("The change could not be saved. Try again.");}
    });
  }
  return <div className="grid justify-items-end gap-2">
    <button type="button" onClick={change} disabled={pending} aria-busy={pending||undefined} className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-medium text-fg-secondary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-60">
      <Icon aria-hidden="true" className="size-4 shrink-0"/>{blocked?"Unblock":"Block"}
    </button>
    {error&&<StatusNotice tone="error">{error}</StatusNotice>}
  </div>;
}

"use client";

import { UserCheck, UserPlus } from "lucide-react";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { setProfileFollow } from "@/app/actions/profile-follow";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
import { showActionToast } from "@/app/components/action-toast";
import { StatusNotice } from "@/app/components/status-notice";
import type { ProfileFollowState } from "@/lib/profile-follow";

export function GuestFollowProfileLink({handle,compact=false}:{handle:string;compact?:boolean}){
  return <Link href={"/login?next="+encodeURIComponent("/people/"+handle)} prefetch={false}
    aria-label={"Sign in to follow @"+handle}
    className={compact?"inline-flex min-h-11 min-w-0 max-w-full items-center gap-2 rounded-full px-3 text-sm font-medium text-md-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring":accountSecondaryButtonClass}>
    <UserPlus className="size-4 shrink-0" aria-hidden="true"/>Follow
  </Link>;
}

export function FollowProfileButton({handle,initial,compact=false}:{handle:string;initial:ProfileFollowState;compact?:boolean}){
  const router=useRouter();
  const token=JSON.stringify(initial);
  const [lastInitial,setLastInitial]=useState(token);
  const [state,setState]=useState(initial);
  if(lastInitial!==token){setLastInitial(token);setState(initial);}
  const [error,setError]=useState("");
  const [pending,startTransition]=useTransition();
  const Icon=state.following?UserCheck:UserPlus;
  if(!state.following&&!state.canFollow)return null;
  function change(){
    if(pending)return;
    setError("");
    startTransition(async()=>{
      try{
        const result=await setProfileFollow(handle,!state.following);
        if(!result.state){setError(result.error??"The follow could not be changed.");return;}
        setState(result.state);showActionToast(result.state.following?"Following account.":"Account unfollowed.");router.refresh();
      }catch{setError("The follow could not be changed. Try again.");}
    });
  }
  return <div className="grid justify-items-end gap-1">
    <div className="flex flex-wrap items-center justify-end gap-2">
      {state.mutual&&<span className="text-xs text-fg-secondary">Mutual follow</span>}
      <button type="button" onClick={change} disabled={pending} aria-busy={pending||undefined}
        aria-label={`${state.following?"Unfollow":"Follow"} @${handle}`} title={state.following?"Unfollow":"Follow"} className={`${compact?accountSecondaryButtonClass.replace("px-5","px-3"):accountSecondaryButtonClass} disabled:opacity-60`}>
        <Icon aria-hidden="true" className="size-4 shrink-0"/>{state.following?"Following":"Follow"}
      </button>
    </div>
    {error&&<StatusNotice tone="error">{error}</StatusNotice>}
  </div>;
}

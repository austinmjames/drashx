"use client";

import { StatusLine } from "@/app/components/status-line";
import { ButtonProgress } from "@/app/components/button-progress";
import { UserCheck, UserPlus } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { setProfileFollow } from "@/app/actions/profile-follow";
import { actionButtonClass } from "@/app/components/action-button";
import { showActionToast } from "@/app/components/action-toast";
import type { ProfileFollowState } from "@/lib/profile-follow";

export function GuestFollowProfileLink({handle,compact=false}:{handle:string;compact?:boolean}){
  return <Link href={"/login?next="+encodeURIComponent("/people/"+handle)} prefetch={false}
    aria-label={"Sign in to follow @"+handle}
    className={actionButtonClass(compact?"quiet":"tonal")+" max-w-full"}>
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
  const lock=useRef(false);
  const Icon=state.following?UserCheck:UserPlus;
  if(!state.following&&!state.canFollow)return null;
  function change(){
    if(pending||lock.current)return;
    lock.current=true;setError("");
    startTransition(async()=>{
      try{
        const result=await setProfileFollow(handle,!state.following);
        if(!result.state){setError(result.error??"The follow could not be changed.");return;}
        setState(result.state);showActionToast(result.state.following?"Following account.":"Account unfollowed.");router.refresh();
      }catch{setError("The follow could not be changed. Try again.");}finally{lock.current=false;}
    });
  }
  return <div className="grid justify-items-end gap-1">
    <div className="flex flex-wrap items-center justify-end gap-2">
      {state.mutual&&<span className="text-xs text-fg-secondary">Mutual follow</span>}
      <button type="button" onClick={change} disabled={pending} aria-busy={pending||undefined}
        aria-label={`${state.following?"Unfollow":"Follow"} @${handle}`} title={state.following?"Unfollow":"Follow"} className={actionButtonClass(compact?"quiet":"tonal")+" max-w-full"}>
        <ButtonProgress pending={pending}><Icon aria-hidden="true" className="size-4 shrink-0"/>{state.following?"Following":"Follow"}</ButtonProgress>
      </button>
    </div>
    {error&&<StatusLine error>{error}</StatusLine>}
  </div>;
}

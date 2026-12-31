"use client";
import {IdentityCardTrigger} from "@/app/components/identity-card-provider";

import { UserMinus } from "lucide-react";
import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setProfileFollow,unfollowProfileUser } from "@/app/actions/profile-follow";
import { showActionToast } from "@/app/components/action-toast";
import { StatusNotice } from "@/app/components/status-notice";

export type FollowingProfile={id:string;handle:string|null;name:string|null;followedAt:string;mutual:boolean};
export function FollowConnectionsList({followers,following,profiles}:{followers:number;following:number;profiles:FollowingProfile[]}){
  const router=useRouter(),heading=useId();
  const [error,setError]=useState("");
  const [working,setWorking]=useState<string|null>(null);
  const [pending,startTransition]=useTransition();
  async function followAgain(handle:string){
    const again=await setProfileFollow(handle,true).catch(()=>null);
    if(again?.state){showActionToast("Following again.");router.refresh();}
    // A persistent notice can outlive the account or handle. Return to the profile for a fresh decision.
    else showActionToast("Could not follow this account again.","error",{action:{label:"Open profile",onClick:()=>router.push("/people/"+encodeURIComponent(handle))}});
  }
  function unfollow({id,handle}:FollowingProfile){
    if(pending)return;
    setWorking(id);setError("");
    startTransition(async()=>{
      try{
        const result=await unfollowProfileUser(id);
        if(!result.ok){setError(result.error??"The follow could not be removed.");return;}
        showActionToast("Account unfollowed.","success",handle?{action:{label:"Undo",onClick:()=>void followAgain(handle)}}:{});router.refresh();
      }catch{setError("The follow could not be removed. Try again.");}
      finally{setWorking(null);}
    });
  }
  return <section aria-labelledby={heading} className="mt-5 grid min-w-0 gap-2 border-t border-border-subtle pt-4">
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
      <h3 id={heading} className="text-base font-semibold">Your connections</h3>
      <p className="text-sm tabular-nums text-fg-secondary">{followers} {followers===1?"follower":"followers"} · {following} following</p>
    </div>
    {profiles.length===0?<p className="py-2 text-sm text-fg-secondary">You aren’t following anyone yet.</p>:<ul className="divide-y divide-border-subtle">
      {profiles.map(profile=><li key={profile.id} className="flex min-w-0 items-center gap-2 py-1">
        <div className="min-w-0 flex-1">
          {profile.handle?<IdentityCardTrigger username={profile.handle} fallbackHref={`/people/${encodeURIComponent(profile.handle)}`} className="flex min-h-11 flex-col justify-center rounded-lg text-sm focus-visible:outline-2 focus-visible:outline-focus-ring">
            <span className="wrap-anywhere font-medium">{profile.name||profile.handle}</span><span className="wrap-anywhere text-xs text-fg-secondary">@{profile.handle}{profile.mutual?" · Mutual follow":""}</span></IdentityCardTrigger>:<div className="grid gap-1"><span className="text-sm font-medium">Followed account</span><span className="text-xs text-fg-secondary">Public profile unavailable · {profile.followedAt.slice(0,10)}</span></div>}
        </div>
        <button type="button" disabled={pending} aria-busy={working===profile.id||undefined} aria-label={`Unfollow ${profile.handle?"@"+profile.handle:"account followed "+profile.followedAt.slice(0,10)+" reference "+profile.id.slice(-6)}`} onClick={()=>unfollow(profile)} className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-fg-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-50"><UserMinus className="size-4" aria-hidden="true"/>Unfollow</button>
      </li>)}
    </ul>}
    {error&&<StatusNotice tone="error">{error}</StatusNotice>}
  </section>;
}

"use client";
import {IdentityCardTrigger} from "@/app/components/identity-card-provider";

import { Unlock } from "lucide-react";
import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setProfileBlock,unblockProfileUser } from "@/app/actions/profile-block";
import { showActionToast } from "@/app/components/action-toast";
import { StatusNotice } from "@/app/components/status-notice";

export type BlockedProfile={id:string;handle:string|null;name:string|null;blockedAt:string};
export function BlockedProfileList({profiles}:{profiles:BlockedProfile[]}){
  const router=useRouter(),heading=useId();
  const [error,setError]=useState("");
  const [working,setWorking]=useState<string|null>(null);
  const [pending,startTransition]=useTransition();
  async function blockAgain(handle:string){
    const again=await setProfileBlock(handle,true).catch(()=>null);
    if(again?.blocked){showActionToast("Blocked again.");router.refresh();}
    // A persistent notice can outlive the account or handle. Return to the profile for a fresh decision.
    else showActionToast("This account is still unblocked.","error",{action:{label:"Open profile",onClick:()=>router.push("/people/"+encodeURIComponent(handle))}});
  }
  function unblock({id,handle}:BlockedProfile){
    if(pending)return;
    setWorking(id);setError("");
    startTransition(async()=>{
      try{const result=await unblockProfileUser(id);
        if(!result.ok){setError(result.error??"The block could not be removed.");return;}
        showActionToast("Account unblocked.","success",handle?{action:{label:"Undo",onClick:()=>void blockAgain(handle)}}:{});router.refresh();
      }catch{setError("The block could not be removed. Try again.");}
      finally{setWorking(null);}
    });
  }
  return <section aria-labelledby={heading} className="mt-5 grid min-w-0 gap-2 border-t border-border-subtle pt-4">
    <h3 id={heading} className="text-base font-semibold">Blocked accounts</h3>
    <p className="text-sm text-fg-secondary">They can’t reply to you, mention you or accept your invitations. Shared project work stays visible.</p>
    {profiles.length===0?<p className="py-2 text-sm text-fg-secondary">No blocked accounts.</p>:<ul className="divide-y divide-border-subtle">
      {profiles.map(profile=><li key={profile.id} className="flex min-w-0 items-center gap-2 py-1.5">
        <div className="min-w-0 flex-1">
          {profile.handle?<IdentityCardTrigger username={profile.handle} fallbackHref={`/people/${encodeURIComponent(profile.handle)}`} className="flex min-h-11 flex-col justify-center rounded-lg text-sm focus-visible:outline-2 focus-visible:outline-focus-ring">
            <span className="wrap-anywhere font-medium">{profile.name||profile.handle}</span><span className="wrap-anywhere text-xs text-fg-secondary">@{profile.handle}</span></IdentityCardTrigger>:<div className="grid gap-1"><span className="text-sm font-medium">Blocked account</span><span className="text-xs text-fg-secondary">Public profile unavailable · {profile.blockedAt.slice(0,10)}</span></div>}
        </div>
        <button type="button" disabled={pending} aria-busy={working===profile.id||undefined} aria-label={`Unblock ${profile.handle?"@"+profile.handle:"account blocked "+profile.blockedAt.slice(0,10)+" reference "+profile.id.slice(-6)}`} onClick={()=>unblock(profile)} className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-fg-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-50"><Unlock className="size-4" aria-hidden="true"/>Unblock</button>
      </li>)}
    </ul>}
    {error&&<StatusNotice tone="error">{error}</StatusNotice>}
  </section>;
}

"use client";
import {useState,useTransition} from "react";
import {setProWaitlist} from "@/app/actions/pro-waitlist";
import {actionButtonClass} from "@/app/components/action-button";
import {accountControlClass} from "@/app/components/account-fields";
import {StatusNotice} from "@/app/components/status-notice";
import {isWaitlistInterest,waitlistInterests,type WaitlistStatus,type WaitlistInterest} from "@/lib/pro-waitlist";
export function ProWaitlistForm({status}:{status:WaitlistStatus}){
 const [choice,setChoice]=useState<WaitlistInterest|null>(null);
 const [error,setError]=useState("");
 const [pending,start]=useTransition();
 function change(join:boolean){
  if(pending)return;setError("");
  start(async()=>{
   const result=await setProWaitlist(join,join?choice:null).catch(()=>({error:"That did not work. Please refresh and try again."} as {ok?:true;error?:string}));
   if(!result.ok)setError(result.error??"That did not work.");
  });
 }
 return <section id="pro-waitlist" className="grid min-w-0 gap-2 rounded-2xl bg-md-surface-container p-3" aria-label="Pro waitlist">
  {status.joined?<>
    <p role="status" className="font-medium">You’re on the Pro waitlist.</p>
    <p className="text-sm text-fg-secondary">No payment or subscription has started. {status.interest? `Interest: ${waitlistInterests[status.interest]}. `:""}You can leave whenever you want.</p>
    <button type="button" className={actionButtonClass("quiet")+" self-start"} disabled={pending} aria-busy={pending} onClick={()=>change(false)}>Leave waitlist</button>
  </>:<>
    <p className="font-medium">Interested in Pro?</p><p className="text-sm text-fg-secondary">Join for possible early-access updates at your account email. It’s free, no payment or subscription. Leave anytime.</p>
    {status.canJoin?<form className="grid min-w-0 gap-2" onSubmit={event=>{event.preventDefault();change(true);}}>
     <div className="grid gap-1 text-sm"><label htmlFor="pro-waitlist-interest">What interests you? (optional)</label>
      <select id="pro-waitlist-interest" className={accountControlClass} value={choice??""} disabled={pending} onChange={event=>setChoice(isWaitlistInterest(event.target.value)?event.target.value:null)}>
       <option value="">Choose a feature</option>{Object.entries(waitlistInterests).map(([key,label])=><option key={key} value={key}>{label}</option>)}
      </select>
     </div>
     <button type="submit" className={actionButtonClass("primary")+" self-start"} disabled={pending} aria-busy={pending}>Join the Pro Waitlist</button>
    </form>:<p className="text-sm text-fg-secondary">Confirm your email and accept the current site terms to join.</p>}
  </>}
  {error&&<StatusNotice tone="error">{error}</StatusNotice>}
 </section>;
}

"use client";
import { DisclosureSummary } from "@/app/components/disclosure-summary";
import {useEffect,useState} from "react";
import {accountControlClass} from "@/app/components/account-fields";
import {loadReferralPrefill,rememberReferralPrefill,clearReferralPrefill} from "@/lib/referral-prefill";
export function ReferralFields({initialReferral}:{initialReferral:string|null}){
 const [code,setCode]=useState(initialReferral??""),[open,setOpen]=useState(!!initialReferral);
 useEffect(()=>{
  if(initialReferral){rememberReferralPrefill(initialReferral);return;}
  const remembered=loadReferralPrefill();if(remembered){void Promise.resolve().then(()=>{setCode(remembered);setOpen(true);});}
 },[initialReferral]);
 return <details open={open} onToggle={e=>setOpen(e.currentTarget.open)} className="rounded-2xl bg-md-surface-container px-3">
   <DisclosureSummary>Referral code (optional)</DisclosureSummary>
   <label className="grid gap-1 text-sm">Referral code<input name="referral_code" className={accountControlClass} value={code} maxLength={32} autoCapitalize="none" autoCorrect="off" spellCheck={false} onChange={e=>{setCode(e.target.value);rememberReferralPrefill(e.target.value);}}/></label>
   {code&&<button type="button" className="min-h-11 justify-self-start px-2 text-xs text-fg-primary" onClick={()=>{setCode("");clearReferralPrefill();}}>Remove referral code</button>}
   <p className="text-xs text-fg-secondary">Kept in this tab for up to 24 hours. It is used only if you include it below.</p>
   <label className="flex min-h-11 items-start gap-2 pt-2 text-sm"><input name="referral_consent" value="yes" type="checkbox" className="mt-1"/> Include this referral with my signup. The inviter may earn one Pro month if I become a qualifying paid subscriber. My personal details are not shared.</label>
 </details>;
}

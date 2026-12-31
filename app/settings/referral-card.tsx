"use client";
import { ButtonProgress } from "@/app/components/button-progress";
import { StatusLine } from "@/app/components/status-line";
import {Copy,Link2} from "lucide-react";
import {useState,useTransition} from "react";
import {createReferralCode} from "@/app/actions/referrals";
import {referralSignupPath,type ReferralSummary} from "@/lib/account-referrals";
import {accountSecondaryButtonClass,accountControlClass} from "@/app/components/account-fields";
import {ReferralReminder} from "@/app/components/referral-reminder";
import {showActionToast} from "@/app/components/action-toast";
export function ReferralCard({initial}:{initial:ReferralSummary}){
 const [code,setCode]=useState(initial.code),[pending,start]=useTransition(),[error,setError]=useState(false),[manual,setManual]=useState("");
 async function copy(){
  const path=referralSignupPath(code);if(!path)return;
  const url=new URL(path,window.location.origin).href;
  try{await navigator.clipboard.writeText(url);showActionToast("Referral link copied.");}
  catch{setManual(url);}
 }
 return <section aria-labelledby="referrals-heading" className="mt-5 grid min-w-0 gap-3 border-t border-border-subtle pt-4">
  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
   <h3 id="referrals-heading" className="text-base font-semibold">Referrals</h3>
   <p className="text-sm tabular-nums text-fg-secondary">{initial.confirmedReferrals} confirmed · {initial.earnedMonths} {initial.earnedMonths===1?"month":"months"} earned</p>
  </div>
  <p className="text-sm text-fg-secondary">A free month of Pro for each new author who subscribes{initial.promptEnabled?".":", once Pro is available."}</p>
  {!code?<button type="button" className={accountSecondaryButtonClass+" justify-self-start"} disabled={pending} aria-busy={pending||undefined} onClick={()=>{setError(false);start(async()=>{try{const value=await createReferralCode();if(value)setCode(value);else setError(true);}catch{setError(true);}});}}><ButtonProgress pending={pending}><Link2 size={16} aria-hidden="true"/>Create referral link</ButtonProgress></button>:<>
    <button type="button" className={accountSecondaryButtonClass+" justify-self-start"} onClick={()=>void copy()}><Copy size={16} aria-hidden="true"/> Copy referral link</button>
    {manual&&<label className="grid min-w-0 gap-1 text-sm">Referral link<input readOnly value={manual} className={accountControlClass} onFocus={e=>e.currentTarget.select()}/></label>}
  </>}
  <ReferralReminder enabled={initial.promptEnabled} landing="/settings" onCode={setCode}/>
  {error&&<StatusLine error>Could not create a link. Try again.</StatusLine>}
 </section>;
}

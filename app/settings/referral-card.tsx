"use client";
import {Copy,Gift,Link2} from "lucide-react";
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
 return <section aria-labelledby="referrals-heading" className="grid min-w-0 gap-3 rounded-2xl bg-md-surface-container p-4">
  <h2 id="referrals-heading" className="flex items-center gap-2 font-semibold"><Gift size={18} aria-hidden="true"/> Referrals</h2>
  <p className="text-sm text-fg-secondary">Invite a new author. When they qualify as a paid Pro subscriber, earn one free month of Pro for your account.</p>
  <p className="text-xs text-fg-secondary">{!initial.promptEnabled&&"Pro billing and reward redemption are not available yet. "}A signup alone does not earn a month. Referrals are private to your account; the invitee chooses whether to use your code.</p>
  <dl className="grid grid-cols-2 gap-2"><div className="grid gap-1"><dt className="text-xs text-fg-secondary">Confirmed referrals</dt><dd className="text-lg font-semibold tabular-nums">{initial.confirmedReferrals}</dd></div><div className="grid gap-1"><dt className="text-xs text-fg-secondary">Earned months</dt><dd className="text-lg font-semibold tabular-nums">{initial.earnedMonths}</dd></div></dl>
  {!code?<button type="button" className={accountSecondaryButtonClass+" justify-self-start"} disabled={pending} aria-busy={pending||undefined} onClick={()=>{setError(false);start(async()=>{try{const value=await createReferralCode();if(value)setCode(value);else setError(true);}catch{setError(true);}});}}><Link2 size={16} aria-hidden="true"/>{pending?"Creating…":"Create referral link"}</button>:<>
    <label className="grid gap-1 text-sm">Your referral code<input readOnly value={code} className={accountControlClass} onFocus={e=>e.currentTarget.select()}/></label>
    <button type="button" className={accountSecondaryButtonClass+" justify-self-start"} onClick={()=>void copy()}><Copy size={16} aria-hidden="true"/> Copy referral link</button>
    {manual&&<label className="grid min-w-0 gap-1 text-sm">Referral link<input readOnly value={manual} className={accountControlClass} onFocus={e=>e.currentTarget.select()}/></label>}
  </>}
  <ReferralReminder enabled={initial.promptEnabled} landing="/settings" onCode={setCode}/>
  {error&&<p role="alert" className="text-sm text-status-error">Could not create a link. Try again.</p>}
 </section>;
}

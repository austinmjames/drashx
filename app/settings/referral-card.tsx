"use client";
import {Copy,Gift,Link2} from "lucide-react";
import {useEffect,useId,useRef,useState,useTransition} from "react";
import {createReferralCode,claimReferralPrompt,dismissReferralPrompt} from "@/app/actions/referrals";
import {referralSignupPath,type ReferralSummary} from "@/lib/account-referrals";
import {accountSecondaryButtonClass,accountControlClass} from "@/app/components/account-fields";
import {showActionToast} from "@/app/components/action-toast";
export function ReferralCard({initial}:{initial:ReferralSummary}){
 const promptRoot=useRef<HTMLElement>(null),dialog=useRef<HTMLDialogElement>(null),dismissButton=useRef<HTMLButtonElement>(null),priorFocus=useRef<HTMLElement|null>(null),attempted=useRef(false),id=useId();
 const [prompt,setPrompt]=useState<{claim:string;code:string}|null>(null);
 const [code,setCode]=useState(initial.code),[pending,start]=useTransition(),[error,setError]=useState(false),[manual,setManual]=useState(""),[copied,setCopied]=useState(false);
 useEffect(()=>{
  if(!initial.promptEnabled||attempted.current)return;
  const safe=()=>document.visibilityState==="visible"&&!promptRoot.current?.closest("[hidden]")&&!document.querySelector("dialog[open]")&&!document.activeElement?.matches("input,textarea,select,[contenteditable=true]");
  const timer=setTimeout(()=>{if(!safe())return;attempted.current=true;void claimReferralPrompt().then(result=>{if(result&&safe()&&promptRoot.current?.isConnected){priorFocus.current=document.activeElement instanceof HTMLElement?document.activeElement:null;setCode(result.code);setPrompt(result);}}).catch(()=>{});},350);
  return()=>clearTimeout(timer);
 },[initial.promptEnabled]);
 useEffect(()=>{if(prompt&&dialog.current&&!dialog.current.open){try{dialog.current.showModal();dismissButton.current?.focus({preventScroll:true});}catch{void dismissReferralPrompt(prompt.claim).catch(()=>{});}}},[prompt]);
 function dismiss(){
  if(!prompt)return;
  void dismissReferralPrompt(prompt.claim).catch(()=>{});dialog.current?.close();setPrompt(null);
  if(priorFocus.current?.isConnected)priorFocus.current.focus({preventScroll:true});
 }
 async function copy(){
  const path=referralSignupPath(code);if(!path)return;
  const url=new URL(path,window.location.origin).href;setCopied(false);
  try{await navigator.clipboard.writeText(url);if(dialog.current?.open)setCopied(true);else showActionToast("Referral link copied.");}
  catch{setManual(url);}
 }
 return <section ref={promptRoot} aria-labelledby="referrals-heading" className="grid min-w-0 gap-3 rounded-2xl bg-md-surface-container p-4">
  <h2 id="referrals-heading" className="flex items-center gap-2 font-semibold"><Gift size={18} aria-hidden="true"/> Referrals</h2>
  <p className="text-sm text-fg-secondary">Invite a new author. When they qualify as a paid Pro subscriber, earn one free month of Pro for your account.</p>
  <p className="text-xs text-fg-secondary">{!initial.promptEnabled&&"Pro billing and reward redemption are not available yet. "}A signup alone does not earn a month. Referrals are private to your account; the invitee chooses whether to use your code.</p>
  <dl className="grid grid-cols-2 gap-2"><div className="grid gap-1"><dt className="text-xs text-fg-secondary">Confirmed referrals</dt><dd className="text-lg font-semibold tabular-nums">{initial.confirmedReferrals}</dd></div><div className="grid gap-1"><dt className="text-xs text-fg-secondary">Earned months</dt><dd className="text-lg font-semibold tabular-nums">{initial.earnedMonths}</dd></div></dl>
  {!code?<button type="button" className={accountSecondaryButtonClass+" justify-self-start"} disabled={pending} aria-busy={pending||undefined} onClick={()=>{setError(false);start(async()=>{try{const value=await createReferralCode();if(value)setCode(value);else setError(true);}catch{setError(true);}});}}><Link2 size={16} aria-hidden="true"/>{pending?"Creating…":"Create referral link"}</button>:<>
    <label className="grid gap-1 text-sm">Your referral code<input readOnly value={code} className={accountControlClass} onFocus={e=>e.currentTarget.select()}/></label>
    <button type="button" className={accountSecondaryButtonClass+" justify-self-start"} onClick={()=>void copy()}><Copy size={16} aria-hidden="true"/> Copy referral link</button>
    {manual&&<label className="grid min-w-0 gap-1 text-sm">Referral link<input readOnly value={manual} className={accountControlClass} onFocus={e=>e.currentTarget.select()}/></label>}
  </>}
  {prompt&&<dialog ref={dialog} aria-labelledby={id+"-title"} aria-describedby={id+"-description"} className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md max-h-[85dvh] overflow-auto rounded-2xl border border-border-control bg-md-dialog p-4 text-fg-primary shadow-xl backdrop:bg-scrim/50 sm:p-5" onCancel={event=>{event.preventDefault();dismiss();}}>
   <Gift size={24} className="text-md-primary" aria-hidden="true"/>
   <h2 id={id+"-title"} className="mt-2 text-xl font-semibold">Refer a friend and get a month of Pro free!</h2>
   <p id={id+"-description"} className="mt-2 text-sm text-fg-secondary">Earn one month for each new friend who uses your code and becomes a qualifying paid Pro subscriber. Signups alone do not qualify.</p>
   {copied&&<p role="status" className="mt-2 text-sm text-fg-secondary">Referral link copied.</p>}{manual&&<label className="mt-2 grid gap-1 text-sm">Referral link<input readOnly value={manual} className={accountControlClass} onFocus={e=>e.currentTarget.select()}/></label>}
   <div className="mt-4 flex flex-wrap justify-end gap-2"><button ref={dismissButton} type="button" className={accountSecondaryButtonClass} onClick={dismiss}>Not now</button><button type="button" className={accountSecondaryButtonClass} onClick={()=>void copy()}><Copy size={16} aria-hidden="true"/> Copy referral link</button></div>
  </dialog>}
  {error&&<p role="alert" className="text-sm text-status-error">Could not create a link. Try again.</p>}
 </section>;
}

"use client";
import {Copy,Gift} from "lucide-react";
import {useEffect,useId,useRef,useState} from "react";
import {usePathname} from "next/navigation";
import {claimReferralPrompt,dismissReferralPrompt} from "@/app/actions/referrals";
import {referralReminderPath,referralSignupPath,type ReferralReminderLanding} from "@/lib/account-referrals";
import {accountSecondaryButtonClass,accountControlClass} from "./account-fields";

type Claim={claim:string;code:string};
export function ReferralReminder({enabled,landing,onCode}:{enabled:boolean;landing:ReferralReminderLanding;onCode?:(code:string)=>void}){
 const pathname=usePathname(),id=useId();
 const anchor=useRef<HTMLSpanElement>(null),dialog=useRef<HTMLDialogElement>(null),dismissButton=useRef<HTMLButtonElement>(null),priorFocus=useRef<HTMLElement|null>(null);
 const attempted=useRef(false),latestPath=useRef(pathname),lastActivity=useRef(0),activeClaim=useRef<Claim|null>(null);
 const [prompt,setPrompt]=useState<Claim|null>(null),[copied,setCopied]=useState(false),[manual,setManual]=useState("");
 // Keep the current route in a ref for promises in flight during navigation;
 // Next may keep a hidden old page mounted after changing routes.
 useEffect(()=>{
  latestPath.current=pathname;
  if(!enabled||!referralReminderPath(pathname,landing)){
   attempted.current=false;
   if(activeClaim.current){const claim=activeClaim.current;activeClaim.current=null;void dismissReferralPrompt(claim.claim).catch(()=>{});}
   // Discard old-page dialog state; preserved Next route trees must never
   // reopen a previously claimed reminder after leaving and returning.
   void Promise.resolve().then(()=>{setPrompt(null);setCopied(false);setManual("");});
  }
 },[pathname,landing,enabled]);
 useEffect(()=>{
  if(!enabled||!referralReminderPath(pathname,landing)||attempted.current)return;
  let canceled=false,timer:ReturnType<typeof setTimeout>|undefined;
  const start=Date.now();lastActivity.current=start;
  const noteActivity=()=>{lastActivity.current=Date.now();};
  document.addEventListener("pointerdown",noteActivity,true);document.addEventListener("keydown",noteActivity,true);
  const safe=()=>!canceled&&anchor.current?.isConnected&&referralReminderPath(latestPath.current,landing)&&document.visibilityState==="visible"&&!anchor.current.closest("[hidden],[inert]")&&!Array.from(document.querySelectorAll("dialog[open],[aria-modal=true],[aria-busy=true]")).some(node=>node.getClientRects().length>0&&!node.closest("[hidden],[inert]"))&&!document.activeElement?.matches("input,textarea,select,[contenteditable]:not([contenteditable=false])")&&Date.now()-lastActivity.current>=700;
  function tryClaim(){
   if(canceled||attempted.current)return;
   // Yield to edits, active controls, tab visibility and another modal. Don't
   // keep trying indefinitely while the user is engaged on this visit.
   if(!safe()){if(Date.now()-start<15000)timer=setTimeout(tryClaim,800);return;}
   attempted.current=true;
   void claimReferralPrompt().then(result=>{
    if(!result||!safe())return;
    priorFocus.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
    activeClaim.current=result;onCode?.(result.code);setPrompt(result);
   }).catch(()=>{});
  }
  timer=setTimeout(tryClaim,800);
  return()=>{canceled=true;clearTimeout(timer);document.removeEventListener("pointerdown",noteActivity,true);document.removeEventListener("keydown",noteActivity,true);};
 },[enabled,pathname,landing,onCode]);
 useEffect(()=>{
  if(!prompt||!dialog.current||!referralReminderPath(pathname,landing))return;
  try{if(!dialog.current.open)dialog.current.showModal();dismissButton.current?.focus({preventScroll:true});}
  catch{void dismissReferralPrompt(prompt.claim).catch(()=>{});}
 },[prompt,pathname,landing]);

 function dismiss(){
  if(!prompt)return;
  activeClaim.current=null;void dismissReferralPrompt(prompt.claim).catch(()=>{});dialog.current?.close();setPrompt(null);
  if(priorFocus.current?.isConnected)priorFocus.current.focus({preventScroll:true});
 }
 async function copy(){
  if(!prompt)return;
  const path=referralSignupPath(prompt.code);if(!path)return;
  const url=new URL(path,window.location.origin).href;setCopied(false);
  try{await navigator.clipboard.writeText(url);setCopied(true);}
  catch{setManual(url);}
 }
 return <><span ref={anchor} data-referral-reminder-anchor="" aria-hidden="true" className="hidden"/>{enabled&&prompt&&referralReminderPath(pathname,landing)&&<dialog ref={dialog} aria-labelledby={id+"-title"} aria-describedby={id+"-description"} className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md max-h-[85dvh] overflow-auto rounded-2xl border border-border-control bg-md-dialog p-4 text-fg-primary shadow-xl backdrop:bg-scrim/50 sm:p-5" onCancel={event=>{event.preventDefault();dismiss();}}>
  <Gift size={24} className="text-fg-secondary" aria-hidden="true"/>
  <h2 id={id+"-title"} className="mt-2 text-xl font-semibold">Refer a friend and get a month of Pro free!</h2>
  <p id={id+"-description"} className="mt-2 text-sm text-fg-secondary">Earn one month for each new friend who uses your code and becomes a qualifying paid Pro subscriber. Signups alone do not qualify.</p>
  {copied&&<p role="status" className="mt-2 text-sm text-fg-secondary">Referral link copied.</p>}
  {manual&&<label className="mt-2 grid gap-1 text-sm">Referral link<input readOnly value={manual} className={accountControlClass} onFocus={e=>e.currentTarget.select()}/></label>}
  <div className="mt-4 flex flex-wrap justify-end gap-2">
   <button ref={dismissButton} type="button" className={accountSecondaryButtonClass} onClick={dismiss}>Not now</button>
   <button type="button" className={accountSecondaryButtonClass} onClick={()=>void copy()}><Copy size={16} aria-hidden="true"/> Copy referral link</button>
  </div>
 </dialog>}</>;
}

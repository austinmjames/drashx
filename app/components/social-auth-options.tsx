"use client";
import { ButtonProgress } from "@/app/components/button-progress";
import {useEffect,useState} from "react";
import {useFormStatus} from "react-dom";
import {LogIn} from "lucide-react";
import {startSocialSignIn} from "@/app/actions/social-auth";
import {clearReferralPrefill,loadReferralPrefill,REFERRAL_PREFILL_EVENT} from "@/lib/referral-prefill";
import {accountSecondaryButtonClass} from "./account-fields";
import {socialErrorMessage,type SocialProvider,type SocialSource} from "@/lib/social-auth";
import {LegalFormError} from "./legal-form-error";

function ProviderButton({provider,ready}:{provider:SocialProvider;ready:boolean}){
 const {pending}=useFormStatus();
 return <button type="submit" name="provider" value={provider} disabled={!ready||pending} aria-busy={pending||undefined} className={accountSecondaryButtonClass+" w-full disabled:opacity-60"}>
   <ButtonProgress pending={pending}><LogIn size={16} aria-hidden="true"/> {provider==="google"?"Continue with Google":"Continue with Facebook"}</ButtonProgress>
 </button>;
}
export function SocialAuthOptions({providers,source,next,initialReferral,referralEnabled=true,error}:{providers:SocialProvider[];source:SocialSource;next:string;initialReferral?:boolean;referralEnabled?:boolean;error?:unknown}){
 const [referral,setReferral]=useState(!!initialReferral),[ready,setReady]=useState(false);
 useEffect(()=>{
  const sync=()=>{setReferral(referralEnabled&&(!!initialReferral||!!loadReferralPrefill()));setReady(true);};
  const changed=(event:Event)=>{const detail=(event as CustomEvent<{present?:boolean}>).detail;setReferral(referralEnabled&&(typeof detail?.present==="boolean"?detail.present:!!loadReferralPrefill()));setReady(true);};
  // The signup form saves an explicit link prefill after hydration. Neither
  // provider receives the code, and we never pretend social signup credits it.
  void Promise.resolve().then(sync);
  window.addEventListener(REFERRAL_PREFILL_EVENT,changed);
  return()=>window.removeEventListener(REFERRAL_PREFILL_EVENT,changed);
 },[referralEnabled,initialReferral]);
 const message=socialErrorMessage(error);
 if(!providers.length&&!message)return null;
 return <section className="grid gap-2" aria-label="Social sign-in">
  {message&&<LegalFormError>{message}</LegalFormError>}
  {providers.length>0&&(referral?<div className="grid gap-2 rounded-xl bg-md-surface-container p-3">
   <p className="text-sm text-fg-secondary">To use this referral, register with email. Social sign-in does not attach referral credit yet.</p>
   {source==="login"&&<button type="button" className={accountSecondaryButtonClass+" justify-self-start"} onClick={()=>{clearReferralPrefill();setReferral(false);}}>Continue without referral</button>}
  </div>:<>
   <form action={startSocialSignIn} className="grid gap-2">
    <input type="hidden" name="source" value={source}/><input type="hidden" name="next" value={next}/>
    <input type="hidden" name="referral_present" value={referral?"yes":"no"}/>
    {providers.map(provider=><ProviderButton key={provider} provider={provider} ready={ready}/>)}
   </form>
   <div className="flex items-center gap-3 text-xs text-fg-secondary"><span className="grow border-t border-border-subtle"/><span>or use email</span><span className="grow border-t border-border-subtle"/></div>
  </>)}
 </section>;
}

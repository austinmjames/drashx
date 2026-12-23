import {referralCode} from "./account-referrals";
const storageName="dx-signup-referral-prefill-v1";
const maxAge=24*60*60*1000;
export const REFERRAL_PREFILL_EVENT="dx-referral-prefill-change";
// Tab-local, temporary signup form prefilling only. No cookie, telemetry,
// identity, signup attribution or server access before explicit consent.
export function parseReferralPrefill(raw:string|null,now=Date.now()):string|null{
 try{
  const r=JSON.parse(raw??"null");
  if(!r||!Number.isFinite(r.expires)||r.expires<=now||r.expires>now+maxAge)return null;
  return referralCode(r.code);
 }catch{return null;}
}
export function rememberReferralPrefill(value:unknown){
 const code=referralCode(value);
 try{if(code)sessionStorage.setItem(storageName,JSON.stringify({code,expires:Date.now()+maxAge}));else sessionStorage.removeItem(storageName);}catch{}
 // Never transmit the code in the event; even if storage is denied the
 // visible signup form still announces whether a referral was entered.
 if(typeof window!=="undefined")window.dispatchEvent(new CustomEvent(REFERRAL_PREFILL_EVENT,{detail:{present:!!code}}));
}
export function loadReferralPrefill(){
 try{const code=parseReferralPrefill(sessionStorage.getItem(storageName));if(!code)sessionStorage.removeItem(storageName);return code;}catch{return null;}
}
export function clearReferralPrefill(){rememberReferralPrefill(null);}

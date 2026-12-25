"use client";
import { ButtonProgress } from "@/app/components/button-progress";
import { InviteCreditFields } from "@/app/components/invite-credit-fields";
import {defaultInviteCreditChoice,parseInviteCreditChoice,type InviteCreditOptions} from "@/lib/project-credit-choices";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Check, LogIn, UserPlus } from "lucide-react";
import { previewSingleUseInvite, redeemSingleUseInvite } from "@/app/actions/projects";
import { accountButtonClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import { StatusNotice } from "@/app/components/status-notice";
import { Skeleton } from "@/app/components/skeleton";
import { formatInvitationExpiry } from "@/lib/project-invitations";
import { PROJECT_ACCESS_LABELS, PROJECT_PERMISSION_LABELS } from "@/lib/project-access";
import { decodeSingleInviteStorage, singleInviteStorageKey, validSingleInviteToken, type SingleInvitePreview } from "@/lib/single-use-invitations";

type Gate="guest"|"legal"|"details"|"ready"|"unavailable";
/** Bearer remains in a per-tab store and POST body; never in a query,
 * route path, analytics event or redirect. Capture the fragment before
 * offering sign-in/registration and remove it from browser history. */
function captureToken():string|null{
  const fragment=window.location.hash.slice(1);
  if(fragment){
    window.history.replaceState(window.history.state,"",window.location.pathname+window.location.search);
    if(!validSingleInviteToken(fragment)){discardToken();return null;}
    try{sessionStorage.setItem(singleInviteStorageKey,JSON.stringify({token:fragment,savedAt:Date.now()}));}catch{/* tab storage optional */}
    return fragment;
  }
  try{
    const value=decodeSingleInviteStorage(sessionStorage.getItem(singleInviteStorageKey),Date.now());
    if(!value)discardToken();return value;
  }catch{return null;}
}
function discardToken(){try{sessionStorage.removeItem(singleInviteStorageKey);}catch{/* optional */}}

export function JoinInvitationClient({gate,creditOptions}:{gate:Gate;creditOptions?:InviteCreditOptions|null}){
 const router=useRouter(),[token,setToken]=useState<string|null>(null),[hydrated,setHydrated]=useState(false);
 const [preview,setPreview]=useState<SingleInvitePreview|null>(null),[checked,setChecked]=useState(false),[changed,setChanged]=useState(false);
 const [pending,start]=useTransition();
 const [creditChoice,setCreditChoice]=useState(()=>creditOptions?.enabled?defaultInviteCreditChoice(creditOptions):undefined);
 useEffect(()=>{
   let active=true;const captured=captureToken();
   queueMicrotask(()=>{if(active){setToken(captured);setHydrated(true);}});
   return()=>{active=false;};
 },[]);
 useEffect(()=>{
   if(!token||gate!=="ready")return;
   let active=true;
   void previewSingleUseInvite(token).then(value=>{if(active){setPreview(value);setChecked(true);}}).catch(()=>{if(active){setPreview(null);setChecked(true);}});
   return()=>{active=false;};
 },[token,gate]);
 function accept(){
   if(!token||!preview||creditOptions?.enabled&&!parseInviteCreditChoice(creditChoice))return;
   start(async()=>{
     let slug:string|null=null;
     try{slug=await redeemSingleUseInvite(token,preview.revision,creditOptions?.enabled?creditChoice:undefined);}catch{/* generic failure */}
     if(slug){discardToken();router.replace("/projects/"+slug+"?inviteAccepted=1");router.refresh();return;}
     setChanged(true);
     try{setPreview(await previewSingleUseInvite(token));}catch{setPreview(null);}
   });
 }
 if(!hydrated)return <div aria-busy="true" className="grid gap-3"><Skeleton className="h-6 w-40"/><Skeleton className="h-16 w-full"/></div>;
 if(!token)return <StatusNotice tone="warning">Open the original invitation link again. If you verified your account in another tab, return to the tab where you opened the link.</StatusNotice>;
 if(gate==="guest")return <div className="grid gap-3">
   <p className="text-sm leading-6">Sign in or register, then return here to review the invitation. The link can be claimed by one verified account.</p>
   <div className="flex flex-wrap gap-2"><Link href="/login?next=%2Fjoin" className={accountButtonClass}><LogIn className="size-4" aria-hidden="true"/> Log in</Link><Link href="/register?next=%2Fjoin" className={accountSecondaryButtonClass}><UserPlus className="size-4" aria-hidden="true"/> Register</Link></div>
   <p className="text-xs text-fg-secondary">If confirmation opens another tab, reopen the original link when you have finished.</p>
 </div>;
 if(gate==="legal")return <div className="grid gap-3"><p className="text-sm">Review the current Terms and Privacy Policy before joining a project.</p><Link href="/legal/accept?next=%2Fjoin" className={accountButtonClass+" w-fit"}>Review agreements</Link></div>;
 if(gate==="details")return <div className="grid gap-3"><p className="text-sm">Finish setting up your account before joining.</p><Link href="/account/details?next=%2Fjoin" className={accountButtonClass+" w-fit"}>Continue account setup</Link></div>;
 if(gate==="unavailable")return <StatusNotice tone="warning" retry>Account verification is temporarily unavailable.</StatusNotice>;
 if(!checked)return <div aria-busy="true" className="grid gap-3"><Skeleton className="h-6 w-40"/><Skeleton className="h-16 w-full"/><Skeleton className="h-11 w-36"/></div>;
 if(!preview)return <div className="grid gap-3"><StatusNotice tone="warning">This invitation is unavailable, already used, expired, revoked, or your current account is not eligible. Ask the owner for a fresh link if needed.</StatusNotice><Link href="/projects" className={accountSecondaryButtonClass+" w-fit"}>Back to projects</Link><button type="button" onClick={()=>{discardToken();setToken(null);}} className="min-h-11 w-fit px-3 text-sm font-medium text-fg-secondary hover:bg-md-surface-high rounded-full focus-visible:outline-2 focus-visible:outline-focus-ring">Clear invitation</button></div>;
 return <div className="grid min-w-0 gap-3">
  {changed&&<StatusNotice tone="warning">The invitation or credit choice changed or could not be accepted. Review the current access and credit choice, or reload.</StatusNotice>}
  <section className="grid gap-2 rounded-2xl bg-md-surface-container p-4">
   <h2 className="text-lg font-semibold wrap-anywhere" dir="auto">{preview.title}</h2>
   <p className="text-sm text-fg-secondary wrap-anywhere">From {preview.inviter} · {PROJECT_ACCESS_LABELS[preview.level]} · Expires {formatInvitationExpiry(preview.expiresAt)}</p>
   {preview.level==="custom"&&<p className="text-sm text-fg-secondary">{preview.permissions.length?preview.permissions.map(x=>PROJECT_PERMISSION_LABELS[x]).join(", "):"Read-only access"}</p>}
   <p className="text-sm">Accepting uses this invitation once and adds your account to the project.</p>
   {creditOptions?.enabled&&<InviteCreditFields options={creditOptions} onChoice={setCreditChoice}/>}
   <div className="flex flex-wrap gap-2">
     <button type="button" onClick={accept} disabled={pending||!!creditOptions?.enabled&&!parseInviteCreditChoice(creditChoice)} aria-busy={pending||undefined} className={accountButtonClass}><ButtonProgress pending={pending}><Check className="size-4" aria-hidden="true"/>Accept invitation</ButtonProgress></button>
     <Link href="/projects" className={accountSecondaryButtonClass}>Not now</Link>
   </div>
  </section>
 </div>;
}

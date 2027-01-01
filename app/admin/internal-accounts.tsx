"use client";
import {useState,useTransition,useRef} from "react";
import {setInternalAccount} from "@/app/actions/site-admin";
import {actionButtonClass} from "@/app/components/action-button";
import {accountControlClass} from "@/app/components/account-fields";
import {DisclosureSummary} from "@/app/components/disclosure-summary";
import {StatusNotice} from "@/app/components/status-notice";
import type {InternalAccounts as Accounts} from "@/lib/admin-internal-accounts";

export function InternalAccounts({accounts}:{accounts:Accounts|null}){
 const input=useRef<HTMLInputElement>(null);
 const [error,setError]=useState(""),[message,setMessage]=useState(""),[pending,start]=useTransition();
 function change(handle:string,internal:boolean){
  if(pending)return;
  setError("");setMessage("");
  start(async()=>{
   const result=await setInternalAccount(handle,internal).catch(()=>({error:"That did not work. Refresh and try again."} as {ok?:true;error?:string}));
   if(!result.ok){setError(result.error??"That did not work.");input.current?.focus();return;}
   setMessage(internal?"Account marked internal.":"Account included in reports again.");
   if(internal&&input.current)input.current.value="";
   input.current?.focus();
  });
 }
 return <details className="min-w-0 rounded-2xl bg-md-surface-container p-3">
  <DisclosureSummary>Manage internal/test accounts</DisclosureSummary>
  <p className="mb-3 text-sm text-fg-secondary">Mark only known test accounts by exact username. This only affects admin reporting; account access and private work are unchanged.</p>
  {!accounts?<StatusNotice tone="error" retry>Internal account settings could not be loaded.</StatusNotice>:<>
   <form className="flex min-w-0 flex-wrap items-end gap-2" onSubmit={event=>{event.preventDefault();if(input.current)change(input.current.value,true);}}>
    <label className="grid min-w-0 flex-1 basis-40 gap-1 text-sm">Exact username
     <input ref={input} required aria-invalid={!!error||undefined} aria-describedby={error?"internal-account-error":undefined} placeholder="@username" maxLength={31} autoCapitalize="none" autoComplete="off" spellCheck={false} readOnly={pending} className={accountControlClass}/>
    </label>
    <button type="submit" aria-disabled={pending||undefined} className={actionButtonClass("primary")}>Mark internal</button>
   </form>
   {error&&<div id="internal-account-error"><StatusNotice tone="error">{error}</StatusNotice></div>}
   <p role="status" className="mt-2 text-sm text-fg-secondary">{message}</p>
   {accounts.handles.length>0?<ul className="grid min-w-0 gap-1">{accounts.handles.map(handle=><li key={handle} className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-t border-border-subtle py-1 text-sm"><bdi className="min-w-0 wrap-anywhere">@{handle}</bdi><button type="button" aria-disabled={pending||undefined} className={actionButtonClass("quiet")} aria-label={`Include @${handle} in reports`} onClick={()=>change(handle,false)}>Include again</button></li>)}</ul>:<p className="text-sm text-fg-secondary">No accounts marked internal.</p>}
   {accounts.withoutHandle>0&&<p className="text-xs text-fg-secondary">{accounts.withoutHandle} marked account(s) have no current username and require administrator database review.</p>}
  </>}
 </details>;
}

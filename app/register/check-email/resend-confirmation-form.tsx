"use client";

import { ButtonProgress } from "@/app/components/button-progress";
import { Mail, ChevronDown } from "lucide-react";
import { useActionState, useEffect, useState } from "react";
import { resendConfirmation } from "@/app/actions/confirmation";
import { authenticationButtonClass, accountControlClass } from "@/app/components/account-fields";
import { StatusNotice } from "@/app/components/status-notice";
import type { ConfirmationResendResult } from "@/lib/confirmation-resend";

export function ResendConfirmationForm({next, initialEmail = ""}:{next:string; initialEmail?:string}) {
  const [result, submit, pending] = useActionState<ConfirmationResendResult,FormData>(resendConfirmation,"idle");
  const [email,setEmail]=useState(initialEmail);
  const [wait,setWait]=useState(0);
  const [deadline,setDeadline]=useState(0);
  useEffect(()=>{
    if(!deadline)return;
    const tick=()=>setWait(Math.max(0,Math.ceil((deadline-Date.now())/1000)));
    const timer=window.setInterval(tick,1000);
    return ()=>window.clearInterval(timer);
  },[deadline]);
  return <details className="group w-full">
    <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl text-sm font-medium text-fg-primary focus-visible:outline-2 focus-visible:outline-focus-ring">
      <Mail aria-hidden="true" className="size-4"/> {initialEmail ? "Resend confirmation email" : "Didn’t receive the email?"}
      <ChevronDown aria-hidden="true" className="ml-auto size-4 group-open:rotate-180"/>
    </summary>
    <form action={submit} className="flex flex-col gap-3 pt-2" onSubmit={event=>{if(pending||wait>0)event.preventDefault();else {setEmail(String(new FormData(event.currentTarget).get("email")??""));setWait(60);setDeadline(Date.now()+60000);}}}>
      <input type="hidden" name="next" value={next}/>
      <label className="flex flex-col gap-1 text-sm font-medium">Email
        <input className={accountControlClass} name="email" type="email" maxLength={254} required value={email} onChange={event=>setEmail(event.target.value)} autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false}/>
      </label>
      {result==="requested" ? <div role="status" className="rounded-xl bg-md-surface-container p-3 text-sm leading-6 text-fg-secondary">If the address is awaiting confirmation, check your inbox, junk and any mail filters for the new message. Wait before trying again. Still missing? <a className="underline" href="mailto:support@drashx.com">Contact support</a>.</div>:result==="invalid"?<StatusNotice tone="warning">Enter a valid email address.</StatusNotice>:result==="unavailable"?<StatusNotice tone="warning">Confirmation requests are temporarily unavailable. Try again later.</StatusNotice>:null}
      <button type="submit" disabled={pending||wait>0} aria-busy={pending||undefined} className={authenticationButtonClass}><ButtonProgress pending={pending}>{wait>0?`Try again in ${wait}s`:"Resend confirmation"}</ButtonProgress></button>
    </form>
  </details>;
}

"use client";
import { useState } from "react";
import { InviteCreditFields } from "./invite-credit-fields";
import { defaultInviteCreditChoice,parseInviteCreditChoice,type InviteCreditOptions } from "@/lib/project-credit-choices";
import { Check, X } from "lucide-react";
import { respondProjectInvitation } from "@/app/actions/projects";
import { accountButtonClass, accountSecondaryButtonClass } from "./account-fields";
import { PendingSubmitButton } from "./pending-submit-button";
export function ProjectInvitationResponse({kind,id,revision,creditOptions}:{kind:"username"|"email";id:number;revision?:number;creditOptions?:InviteCreditOptions|null}){
  const [choice,setChoice]=useState(()=>creditOptions?.enabled?defaultInviteCreditChoice(creditOptions):null);
  return <form action={respondProjectInvitation} className="flex flex-wrap items-center gap-2">
    <input type="hidden" name="kind" value={kind}/>
    <input type="hidden" name="inviteId" value={id}/>
    {revision!==undefined&&<input type="hidden" name="accessRevision" value={revision}/>}
    {creditOptions?.enabled&&<InviteCreditFields options={creditOptions} onChoice={setChoice}/>}
    <PendingSubmitButton disabled={!!creditOptions?.enabled&&!parseInviteCreditChoice(choice)} name="response" value="accept" pendingLabel="Responding…" className={accountButtonClass}><Check className="size-4" aria-hidden="true"/> Accept invitation</PendingSubmitButton>
    <PendingSubmitButton name="response" value="decline" pendingLabel="Responding…" className={accountSecondaryButtonClass}><X className="size-4" aria-hidden="true"/> Decline</PendingSubmitButton>
  </form>;
}

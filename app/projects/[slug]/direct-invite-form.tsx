"use client";
import { useState } from "react";
import { Link2, ArrowRight } from "lucide-react";
import { accountButtonClass, accountControlClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import { PendingSubmitButton } from "@/app/components/pending-submit-button";
import { parseInviteIdentity } from "@/lib/project-invitations";
import { directInviteMember } from "@/app/actions/projects";
import { AccessFields } from "./access-fields";

export function DirectInviteForm({slug}:{slug:string}){
  const [identity,setIdentity]=useState("");
  const parsed=parseInviteIdentity(identity);
  return <form action={directInviteMember} className="grid min-w-0 gap-3">
    <input type="hidden" name="slug" value={slug}/>
    <label className="grid min-w-0 gap-1 text-sm font-medium">Username or email
      <input className={accountControlClass} name="identity" type="text" inputMode="email" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} required maxLength={254} value={identity} onChange={e=>setIdentity(e.target.value)} placeholder="@username or email@example.com" aria-describedby="invite-identity-hint"/>
    </label>
    <p id="invite-identity-hint" className="text-xs text-fg-secondary">Exact usernames get an in-app request if eligible. Email invitations have a shareable link. Recipients choose whether to join.</p>
    <AccessFields granularAccess/>
    <div className="flex flex-wrap gap-2">
      <PendingSubmitButton name="delivery" value="send" pendingLabel="Requesting invite…" className={accountButtonClass} disabled={!parsed}><ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true"/> Send invite</PendingSubmitButton>
      {parsed?.kind==="email"&&<PendingSubmitButton name="delivery" value="link" pendingLabel="Creating link…" className={accountSecondaryButtonClass}><Link2 className="size-4" aria-hidden="true"/> Create link</PendingSubmitButton>}
    </div>
  </form>;
}

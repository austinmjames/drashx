import { ChevronDown, Pencil } from "lucide-react";
import { changePendingInviteAccess } from "@/app/actions/projects";
import { PendingSubmitButton } from "@/app/components/pending-submit-button";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
import type { ProjectAccessLevel,ProjectPermission } from "@/lib/project-access";
import { AccessFields } from "./access-fields";

export function PendingInviteAccess({slug,id,kind,revision,level,permissions,recipient}:{slug:string;id:number;kind:"email"|"username"|"single";revision:number;level:ProjectAccessLevel;permissions:readonly ProjectPermission[];recipient:string}){
 return <details className="group/access min-w-0 rounded-xl bg-md-surface-container">
   <summary aria-label={`Change access for ${recipient}`} className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-focus-ring hover:bg-md-surface-high [&::-webkit-details-marker]:hidden">
      <Pencil className="size-4 shrink-0" aria-hidden="true"/><span className="flex-1">Change access</span><ChevronDown className="size-4 shrink-0 group-open/access:rotate-180" aria-hidden="true"/>
   </summary>
   <form action={changePendingInviteAccess} className="grid gap-3 px-3 pb-3">
     <input type="hidden" name="slug" value={slug}/>
     <input type="hidden" name="inviteId" value={id}/>
     <input type="hidden" name="kind" value={kind}/>
     <input type="hidden" name="accessRevision" value={revision}/>
     <AccessFields key={revision+":"+level+":"+permissions.join(",")} initial={level} selected={level==="custom"?permissions:[]} granularAccess/>
     <PendingSubmitButton pendingLabel="Saving access…" className={accountSecondaryButtonClass+" w-fit"}>Save access</PendingSubmitButton>
     <p className="text-xs text-fg-secondary">The same invitation stays valid. No new link or email is sent.</p>
   </form>
 </details>;
}

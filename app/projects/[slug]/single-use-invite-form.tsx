import { Link2, ChevronDown } from "lucide-react";
import { createSingleUseInvite } from "@/app/actions/projects";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
import { PendingSubmitButton } from "@/app/components/pending-submit-button";
import { AccessFields } from "./access-fields";
export function SingleUseInviteForm({slug}:{slug:string}){
 return <details className="group/single rounded-xl bg-surface">
   <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-focus-ring hover:bg-md-surface-high [&::-webkit-details-marker]:hidden"><Link2 className="size-4 shrink-0" aria-hidden="true"/><span className="flex-1">Create single-use link</span><ChevronDown className="size-4 group-open/single:rotate-180" aria-hidden="true"/></summary>
   <form action={createSingleUseInvite} className="grid gap-3 px-3 pb-3">
    <p className="text-sm text-fg-secondary">Anyone with this link can sign in and accept it once. Share it only with the person you intend to invite. You can revoke an unused link.</p>
    <input type="hidden" name="slug" value={slug}/>
    <AccessFields granularAccess/>
    <PendingSubmitButton pendingLabel="Creating link…" className={accountSecondaryButtonClass+" w-fit"}><Link2 className="size-4" aria-hidden="true"/> Create single-use link</PendingSubmitButton>
   </form>
 </details>;
}

import { PendingSubmitButton } from "@/app/components/pending-submit-button";
import { accountButtonClass,accountControlClass } from "@/app/components/account-fields";
import { saveCollaborationName } from "./collaboration-name-action";
export function CollaborationName({name,revision}:{name:string|null;revision:string}){
 return <form action={saveCollaborationName} className="grid gap-2 rounded-2xl bg-md-surface-container p-3 ring-1 ring-border-subtle">
   <input type="hidden" name="revision" value={revision}/>
   <label className="grid gap-1 text-sm font-medium">Collaboration display name
    <input name="collaboration_name" required maxLength={80} autoComplete="nickname" defaultValue={name??""} className={accountControlClass} aria-describedby="collaboration-help"/>
   </label>
   <p id="collaboration-help" className="text-xs text-fg-secondary">Visible to current project collaborators, not the public. Your private account name and public profile are separate.</p>
   <PendingSubmitButton pendingLabel="Saving display name…" className={accountButtonClass+" justify-self-start"}>Save display name</PendingSubmitButton>
 </form>;
}

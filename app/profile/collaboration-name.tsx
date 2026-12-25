import { FormLock } from "@/app/components/form-lock";
import { Pencil,ChevronDown } from "lucide-react";
import { accountControlClass } from "@/app/components/account-fields";
import { CreditSave,creditEditSummary } from "./credit-fields";
import { saveCollaborationName } from "./collaboration-name-action";

/** Secondary identity override stays independently editable without a second
 * prominent name form on the public profile. */
export function CollaborationName({name,revision}:{name:string|null;revision:string}){
 return <details className="group min-w-0 border-t border-border-subtle pt-1">
   <summary className={creditEditSummary}><span className="min-w-0 flex-1 text-sm font-medium">Collaboration name</span><Pencil aria-hidden="true" className="size-4 shrink-0"/><ChevronDown aria-hidden="true" className="size-4 shrink-0 group-open:rotate-180"/></summary>
   <p className="pt-1 text-xs font-normal text-fg-secondary">Project collaborators see this. Books use it once you approve it.</p>
   <form action={saveCollaborationName} className="grid min-w-0 gap-2 pt-1">
    <input type="hidden" name="revision" value={revision}/>
    <FormLock><label className="sr-only" htmlFor="collaboration-name">Collaboration name</label>
    <input id="collaboration-name" name="collaboration_name" required maxLength={80} autoComplete="nickname" defaultValue={name??""} className={accountControlClass+" font-normal"}/></FormLock>
    <CreditSave label="Save name" pendingLabel="Saving name…"/>
   </form>
 </details>;
}

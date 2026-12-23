import { Pencil,ChevronDown } from "lucide-react";
import { HelpPopover } from "@/app/components/help-popover";
import { accountControlClass } from "@/app/components/account-fields";
import { CreditSave,creditEditSummary } from "./credit-fields";
import { saveCollaborationName } from "./collaboration-name-action";
export function CollaborationName({name,revision}:{name:string|null;revision:string}){
 return <div className="grid min-w-0 gap-1">
  <div className="flex items-center gap-2"><h2 className="text-sm font-semibold">Name</h2><HelpPopover label="About Name">This is your default name for book credits once you approve it for publication. It is also visible to current project collaborators. Your account name and public profile remain separate.</HelpPopover></div>
  <details className="group min-w-0">
   <summary className={creditEditSummary}><span className="min-w-0 flex-1 wrap-anywhere" dir="auto">{name||"Add your name"}</span><Pencil aria-hidden="true" className="size-4 shrink-0"/><ChevronDown aria-hidden="true" className="size-4 shrink-0 group-open:rotate-180"/></summary>
   <form action={saveCollaborationName} className="grid min-w-0 gap-2 pt-1">
    <input type="hidden" name="revision" value={revision}/>
    <label className="sr-only" htmlFor="collaboration-name">Name</label>
    <input id="collaboration-name" name="collaboration_name" required maxLength={80} autoComplete="nickname" defaultValue={name??""} className={accountControlClass}/>
    <CreditSave label="Save name" pendingLabel="Saving name…"/>
   </form>
  </details>
 </div>;
}

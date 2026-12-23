import { BookText } from "lucide-react";
import { accountButtonClass,accountControlClass,accountSecondaryButtonClass } from "@/app/components/account-fields";
import { PendingSubmitButton } from "@/app/components/pending-submit-button";
import { savePublicationCredit } from "./publication-credit-action";
import type { PublicationCredit as Credit } from "@/lib/publication-credits";

export function PublicationCredit({value}:{value:Credit}){
 if(!value.enabled&&!value.credit&&!value.allowUsername)return null;
 return <section className="grid min-w-0 gap-2 rounded-2xl bg-md-surface-container p-3 ring-1 ring-border-subtle" aria-labelledby="publication-credit-title">
  <h2 id="publication-credit-title" className="flex items-center gap-2 text-sm font-semibold"><BookText className="size-4" aria-hidden="true"/> Publication Credit</h2>
  <p className="text-xs text-fg-secondary">Choose how you may be credited in future books from projects you contributed to. This does not publish your profile, affect access, or change already downloaded books.</p>
  <form action={savePublicationCredit} className="grid gap-2">
    <input type="hidden" name="revision" value={value.revision}/>
    {value.enabled?<><label htmlFor="publication-credit" className="text-sm font-medium">Credit</label>
      <input id="publication-credit" name="credit" dir="auto" maxLength={80} defaultValue={value.credit} placeholder="Pen name or initials (optional)" className={accountControlClass}/>
      <label className="flex min-h-11 items-start gap-2 py-2 text-sm"><input type="checkbox" name="allow_username" defaultChecked={value.allowUsername} className="mt-1 size-4 shrink-0"/> Allow my username{value.username?<> (@{value.username})</>:null} to print if Credit is blank</label>
      <p className="text-xs text-fg-secondary">Saving a Credit name explicitly permits project owners to include it in future exports. Leave the name blank and username unchecked to withhold credit.</p>
      <PendingSubmitButton pendingLabel="Saving Credit…" className={accountButtonClass+" justify-self-start"}>Save Credit</PendingSubmitButton></>:<p className="text-sm text-fg-secondary">New publication permission is temporarily unavailable. You can still withdraw an existing choice.</p>}
    {(value.credit||value.allowUsername)&&<PendingSubmitButton pendingLabel="Withdrawing Credit…" name="mode" value="withdraw" className={accountSecondaryButtonClass+" justify-self-start"}>Withdraw publication credit</PendingSubmitButton>}
  </form>
 </section>;
}

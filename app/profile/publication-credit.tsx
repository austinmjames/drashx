"use client";
import { FormLock } from "@/app/components/form-lock";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { HelpPopover } from "@/app/components/help-popover";
import { accountControlClass } from "@/app/components/account-fields";
import { PendingSubmitButton } from "@/app/components/pending-submit-button";
import { Switch } from "@/app/components/switch";
import { CreditRoleField,CreditSave,creditCompactButton,creditEditSummary } from "./credit-fields";
import { savePublicationCredit } from "./publication-credit-action";
import type { PublicationCredit as Credit } from "@/lib/publication-credits";

export function PublicationCredit({value,name}:{value:Credit;name:string|null}){
 const [useName,setUseName]=useState(value.useName===true||(!value.credit&&!!name));
 const [credit,setCredit]=useState(value.credit);
 const [defaultRole,setDefaultRole]=useState(value.defaultRole??"");
 const [customRole,setCustomRole]=useState(value.customRole??"");
 if(!value.enabled&&!value.credit&&!value.allowUsername&&!value.defaultRole&&!value.customRole)return null;
 const enhanced=value.preferencesEnabled===true;
 return <div className="grid min-w-0 gap-1 border-t border-border-subtle pt-2">
  <div className="flex items-center gap-2 text-sm font-semibold">Book credits <HelpPopover label="About book credits">You choose the name and role that project owners may include in future books. Custom Credit overrides your Name, and a separate project Credit overrides both. Existing downloaded books do not change.</HelpPopover></div>
  <details className="min-w-0 group">
   <summary className={creditEditSummary}><span className="grid min-w-0 flex-1 gap-0.5"><span className="text-sm wrap-anywhere" dir="auto">{value.credit||(value.allowUsername&&value.username?"@"+value.username:"No approved name")}</span><span className="text-xs text-fg-secondary">{value.customRole&&!value.useName?value.customRole:value.defaultRole||"Automatic role"}{value.useName?" · Uses Name":value.credit?" · Custom Credit":""}</span></span><Pencil aria-hidden="true" className="size-4 shrink-0"/></summary>
   <form action={savePublicationCredit} className="grid min-w-0 gap-2 pt-1">
    <input type="hidden" name="revision" value={value.revision}/>
    {value.enabled?<FormLock>{enhanced?<><input type="hidden" name="preferences" value="1"/><input type="hidden" name="use_name" value={useName?"1":"0"}/>
      <CreditRoleField name="default_role" label="Default role" value={defaultRole} onChange={setDefaultRole} suggestions={[customRole]}/>
      <Switch label="Use a custom credit name" checked={!useName} onChange={checked=>setUseName(!checked)}/>
      {useName?<><input type="hidden" name="credit" value={name??""}/><div className="text-sm wrap-anywhere" dir="auto">{name||"Set your Name first"}</div>{value.useName&&value.credit!==name&&<p className="text-xs text-fg-secondary">Your current approved credit is unchanged until you save the new Name here.</p>}</>:<>
      <label className="grid min-w-0 gap-1 text-sm font-medium">Custom Credit Name<input name="credit" className={accountControlClass} value={credit} maxLength={80} dir="auto" onChange={e=>setCredit(e.target.value)} placeholder="Pen name or initials"/></label>
      <CreditRoleField name="custom_role" label="Custom credit role" value={customRole} onChange={setCustomRole} suggestions={[defaultRole]}/>
      </>}</>:<label className="grid min-w-0 gap-1 text-sm font-medium">Credit Name<input name="credit" className={accountControlClass} defaultValue={value.credit} maxLength={80} dir="auto" placeholder="Pen name or initials"/></label>}
      <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="allow_username" defaultChecked={value.allowUsername} className="size-4 shrink-0"/> Allow my username{value.username?" (@"+value.username+")":""} if Credit is blank</label>
      <p className="text-xs text-fg-secondary">Saving approves this name for future book credits. It does not publish your profile.</p>
      <CreditSave label="Save credit" pendingLabel="Saving credit…"/>
    </FormLock>:<p className="text-xs text-fg-secondary">New publication permission is temporarily unavailable. You can withdraw a saved choice.</p>}
    {(value.credit||value.allowUsername)&&<PendingSubmitButton pendingLabel="Withdrawing credit…" name="mode" value="withdraw" className={creditCompactButton+" justify-self-start"} formNoValidate>Withdraw publication credit</PendingSubmitButton>}
   </form>
  </details>
 </div>;
}

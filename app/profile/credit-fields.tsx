"use client";
import { CreditRoleAutocomplete } from "@/app/projects/[slug]/export/credit-role-autocomplete";
import { creditRoleSuggestions } from "@/lib/export-credits";
import { PendingSubmitButton } from "@/app/components/pending-submit-button";
import { Check } from "lucide-react";
export const creditEditSummary="flex min-h-11 cursor-pointer list-none items-center gap-2 text-start focus-visible:outline-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden";
export const creditCompactButton="inline-flex min-h-11 items-center justify-center gap-1 rounded-full px-3 text-sm font-medium text-md-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring";
export function CreditSave({label="Save",pendingLabel="Saving…"}:{label?:string;pendingLabel?:string}){
 return <PendingSubmitButton pendingLabel={pendingLabel} className={creditCompactButton+" justify-self-end"}><Check className="size-4" aria-hidden="true"/>{label}</PendingSubmitButton>;
}
export function CreditRoleField({name,label,value,onChange,suggestions=[]}:{name:string;label:string;value:string;onChange:(v:string)=>void;suggestions?:readonly string[]}){
 const roles=creditRoleSuggestions(suggestions.filter(Boolean).map(customRole=>({name:"",role:"other",customRole})));
 return <div className="grid min-w-0 gap-1"><span className="text-sm font-medium">{label}</span><input type="hidden" name={name} value={value}/><CreditRoleAutocomplete label={label} value={value} suggestions={roles} onChange={onChange} onCommit={onChange}/><span className="text-xs text-fg-secondary">Choose a role or enter your own. Blank uses your contribution type.</span></div>;
}

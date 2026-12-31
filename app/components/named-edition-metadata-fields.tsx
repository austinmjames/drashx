"use client";
import {useId,useState} from "react";
import {ExpandCollapse} from "@/app/components/expand-collapse";
import {StatusLine} from "@/app/components/status-line";
import {Field,inputClass} from "@/app/components/form-field";
import {MAX_TRANSLATION_ABBREVIATION,parseNamedTranslationMetadata} from "@/lib/named-project-translations";

/** Optional per-work edition fields, hidden until wanted. Uses the shared
 * disclosure and form controls, never defaults a year or changes a name. */
export function NamedEditionMetadataFields({abbreviation,editionYear,onAbbreviation,onEditionYear,disabled=false,initialExpanded=false}:{abbreviation:string;editionYear:string;onAbbreviation:(value:string)=>void;onEditionYear:(value:string)=>void;disabled?:boolean;initialExpanded?:boolean}){
 const id=useId(),[expanded,setExpanded]=useState(initialExpanded||Boolean(abbreviation||editionYear));
 const wrongName=!parseNamedTranslationMetadata(abbreviation,""),wrongYear=!parseNamedTranslationMetadata("",editionYear);
 return <div className="grid min-w-0 gap-1">
  <div className="flex min-w-0 items-center justify-between gap-1"><span className="text-sm font-medium">Edition details <span className="font-normal text-fg-secondary">(optional)</span></span><ExpandCollapse name="edition details" side="below" controls={id} expanded={expanded} onToggle={()=>setExpanded(v=>!v)}/></div>
  <div id={id} hidden={!expanded} className="grid min-w-0 gap-2 sm:grid-cols-2">
   <Field label="Abbreviation" error={wrongName?"Use a short abbreviation with letters or numbers, or leave it blank.":undefined}><input dir="auto" className={inputClass} autoComplete="off" maxLength={MAX_TRANSLATION_ABBREVIATION*2} value={abbreviation} disabled={disabled} placeholder="e.g. MNT" onChange={event=>onAbbreviation(event.target.value)}/></Field>
   <Field label="Edition year" error={wrongYear?"Use a year from 1 to 9999, or leave it blank.":undefined}><input dir="ltr" className={inputClass} inputMode="numeric" autoComplete="off" maxLength={4} placeholder="e.g. 2026" value={editionYear} disabled={disabled} onChange={event=>onEditionYear(event.target.value)}/></Field>
   <p className="text-xs text-fg-secondary sm:col-span-2">Applies to this collection’s edition only. Leave blank to omit.</p>
  </div>
  {!expanded&&(wrongName||wrongYear)&&<StatusLine error>Open edition details and correct them.</StatusLine>}
 </div>;
}

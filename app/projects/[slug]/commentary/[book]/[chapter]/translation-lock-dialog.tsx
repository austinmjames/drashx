"use client";

import { useId, useRef, useState } from "react";
import type {TranslationFamilyEdition} from "@/lib/project-translation-families";
import { normalizeNamedTranslation,parseNamedTranslationMetadata,type NamedTranslationMetadata } from "@/lib/named-project-translations";
import { actionButtonClass } from "@/app/components/action-button";
import { inputClass } from "@/app/components/form-field";
import { NamedEditionMetadataFields } from "@/app/components/named-edition-metadata-fields";
import { ModalDialog } from "@/app/components/modal-dialog";

export function TranslationLockDialog({ edition, naming, onContinue, onCancel }: {
  edition?: string; naming?: {category:string;original:string;initial:string;metadataAvailable?:boolean;initialMetadata?:NamedTranslationMetadata;familyChoices?:TranslationFamilyEdition[]}; onContinue: (name?:string,choice?:TranslationFamilyEdition|null,metadata?:NamedTranslationMetadata) => void; onCancel: () => void;
}) {
  const cancel = useRef<HTMLButtonElement>(null);
  const input = useId();
  const [name,setName]=useState(naming?.initial??"");
  const [choice,setChoice]=useState<TranslationFamilyEdition|null>(null);
  const [abbreviation,setAbbreviation]=useState(naming?.initialMetadata?.abbreviation??""),[editionYear,setEditionYear]=useState(naming?.initialMetadata?.editionYear?.toString()??"");
  const metadata=naming?.metadataAvailable?parseNamedTranslationMetadata(abbreviation,editionYear):undefined;
  const validName=choice?.name??normalizeNamedTranslation(name);
  const continueEditing=()=>{if(naming?.metadataAvailable&&!metadata)return;onContinue(naming?validName??undefined:undefined,naming?.familyChoices?choice:undefined,metadata??undefined);};

  return <ModalDialog title={naming?"Name this edited translation":"The first edit locks this project’s translation"} initialFocus={cancel} onClose={onCancel}
    description={<>{naming?<>Your edited translation for <strong>{naming.category}</strong> stays separate from <strong>{naming.original}</strong>. Its name is saved only when you save a translation edit. You can rename it in Project Settings.</>:<>Saving the first edit will lock <strong>{edition}</strong> as the base translation for everyone in this project. You can still compare other editions.</>} {naming&&edition&&<>The first saved edit also locks the project base: {edition}. </>}Canceling leaves the project unchanged.</>}
    footer={<>
      <button ref={cancel} type="button" className={actionButtonClass("quiet")} onClick={onCancel}>Cancel</button>
      <button type="button" className={actionButtonClass("primary")} disabled={Boolean(naming&&(!validName||naming.metadataAvailable&&!metadata))} onClick={continueEditing}>Continue editing</button>
    </>}>
    {naming?.familyChoices&&naming.familyChoices.length>0&&<fieldset className="mt-4 grid gap-1"><legend className="text-sm font-medium">Translation name</legend><label className="flex min-h-11 items-center gap-2 text-sm"><input type="radio" name={input+"-family"} checked={choice===null} onChange={()=>setChoice(null)}/>Create a new named translation</label>{naming.familyChoices.map(option=><label key={option.editionId} className="flex min-h-11 min-w-0 items-center gap-2 text-sm"><input type="radio" name={input+"-family"} checked={choice?.editionId===option.editionId} onChange={()=>setChoice(option)}/><span dir="auto" className="min-w-0 wrap-anywhere">Reuse {option.name} <span className="text-fg-secondary">({option.workTitle})</span></span></label>)}<p className="text-xs text-fg-secondary">Collections share a display name, not verse edits or original sources.</p></fieldset>}
    {naming&&choice===null&&<div className="mt-4 grid gap-2"><label htmlFor={input} className="text-sm font-medium">Edited translation name</label><input id={input} className={inputClass} dir="auto" maxLength={240} value={name} onChange={event=>setName(event.target.value)} onKeyDown={event=>{if(event.key==="Enter"&&!event.nativeEvent.isComposing&&validName){event.preventDefault();continueEditing();}}}/></div>}
    {naming?.metadataAvailable&&<NamedEditionMetadataFields abbreviation={abbreviation} editionYear={editionYear} onAbbreviation={setAbbreviation} onEditionYear={setEditionYear}/>}
  </ModalDialog>;
}

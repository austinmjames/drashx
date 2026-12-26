"use client";
import {Copy,Pencil,Check} from "lucide-react";
import {useRef,useState} from "react";
import {actionButtonClass} from "@/app/components/action-button";
import {NamedEditionMetadataFields} from "@/app/components/named-edition-metadata-fields";
import {ButtonProgress} from "@/app/components/button-progress";
import {StatusLine} from "@/app/components/status-line";
import {showActionToast} from "@/app/components/action-toast";
import {fullNamedTranslationLabel,namedTranslationCitationLabel,parseNamedTranslationMetadata,type NamedProjectTranslation,type NamedTranslationMetadata} from "@/lib/named-project-translations";

type SaveResult={ok:true;item:NamedProjectTranslation}|{ok:false;message:string};
type Save=(expected:NamedProjectTranslation,metadata:NamedTranslationMetadata)=>Promise<SaveResult>;

/** Per-work details, separate from the shared name. None of these actions
 * publishes this private edition or creates a bibliographic source record. */
export function NamedTranslationMetadataDetails({initial,save}:{initial:NamedProjectTranslation;save?:Save}){
 const [snapshot,setSnapshot]=useState(initial),[editing,setEditing]=useState(false),[pending,setPending]=useState(false),[message,setMessage]=useState("");
 const [abbreviation,setAbbreviation]=useState(initial.abbreviation??""),[editionYear,setEditionYear]=useState(initial.editionYear?.toString()??"");
 const pencil=useRef<HTMLButtonElement>(null),running=useRef(false);
 const value=parseNamedTranslationMetadata(abbreviation,editionYear);
 const changed=value&&(value.abbreviation!==(snapshot.abbreviation??null)||value.editionYear!==(snapshot.editionYear??null));
 const reset=()=>{setAbbreviation(snapshot.abbreviation??"");setEditionYear(snapshot.editionYear?.toString()??"");setMessage("");};
 function close(){reset();setEditing(false);requestAnimationFrame(()=>pencil.current?.focus({preventScroll:true}));}
 async function commit(){
  if(!save||!value||!changed||running.current)return;
  running.current=true;setPending(true);setMessage("");
  try{const result=await save(snapshot,value);if(result.ok){setSnapshot(result.item);setEditing(false);showActionToast("Edition details saved.");requestAnimationFrame(()=>pencil.current?.focus({preventScroll:true}));}else setMessage(result.message);}
  catch{setMessage("Could not confirm save. Reload Project Settings before trying again.");}
  finally{setPending(false);running.current=false;}
 }
 async function copy(){
  try{await navigator.clipboard.writeText(namedTranslationCitationLabel(snapshot));showActionToast("Edition citation copied.");}
  catch{showActionToast("Copying is blocked in this browser.","error");}
 }
 if(!snapshot.editionId||!snapshot.name||!snapshot.metadataAvailable)return null;
 return <div className="grid min-w-0 gap-1 pb-2">
  {editing?<div className="grid min-w-0 gap-1" aria-busy={pending||undefined}>
   <NamedEditionMetadataFields initialExpanded abbreviation={abbreviation} editionYear={editionYear} onAbbreviation={setAbbreviation} onEditionYear={setEditionYear} disabled={pending}/>
   <div className="flex flex-wrap items-center gap-1"><button type="button" className={actionButtonClass("quiet")} disabled={pending} onClick={close}>Cancel</button><button type="button" className={actionButtonClass("primary")} disabled={pending||!value||!changed} onClick={()=>void commit()}><ButtonProgress pending={pending}><Check aria-hidden="true" className="size-4"/>Save details</ButtonProgress></button></div>
   {message&&<StatusLine error>{message}</StatusLine>}
  </div>:<div className="flex min-w-0 items-center gap-1 text-sm">
   <span className="min-w-0 flex-1 wrap-anywhere text-fg-secondary" dir="auto">{snapshot.abbreviation||snapshot.editionYear?[snapshot.abbreviation,snapshot.editionYear].filter(Boolean).join(" "):"Optional edition details"}</span>
   {save&&<button type="button" ref={pencil} className={actionButtonClass("quiet",true)} aria-label={"Edit "+snapshot.workTitle+" edition details"} title="Edit edition details" onClick={()=>{reset();setEditing(true);}}><Pencil aria-hidden="true" className="size-4"/></button>}
   <button type="button" className={actionButtonClass("quiet",true)} aria-label={"Copy edition citation for "+fullNamedTranslationLabel(snapshot)+" · "+snapshot.workTitle} title="Copy edition citation" onClick={()=>void copy()}><Copy aria-hidden="true" className="size-4"/></button>
  </div>}
 </div>;
}

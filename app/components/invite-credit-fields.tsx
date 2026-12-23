"use client";
import { useId,useState } from "react";
import { SelectMenu } from "./select-menu";
import { accountControlClass } from "./account-fields";
import { defaultInviteCreditChoice,inviteCreditChoice,type InviteCreditChoice,type InviteCreditMode,type InviteCreditOptions } from "@/lib/project-credit-choices";

export function InviteCreditFields({options,onChoice}:{options:InviteCreditOptions;onChoice?:(choice:InviteCreditChoice)=>void}){
 const fieldId=useId();
 const [choice,setChoice]=useState(()=>defaultInviteCreditChoice(options));
 const [draft,setDraft]=useState("");
 if(!options.enabled)return null;
 const choices:{value:string;label:string}[]=[{value:"withhold",label:"Skip for now (no credit)"}];
 if(options.manager){
  for(const card of options.manager.credits)choices.push({value:"saved:"+card.id,label:card.name+(card.role?" · "+card.role:"")+(card.id===options.manager.defaultId?" (default)":"")});
 }else{
  if(options.global.credit)choices.push({value:"global",label:"Use Profile Credit: "+options.global.credit});
  if(options.global.allowUsername&&options.global.username)choices.push({value:"username",label:"Use approved username: @"+options.global.username});
  choices.push({value:"new-global",label:"Set my global Profile Credit"});
  if(options.pro)choices.push({value:"custom",label:"Set a Credit for this project only"});
 }
 const select=(mode:InviteCreditMode,value=draft)=>{const next=inviteCreditChoice(options,mode,value);setChoice(next);onChoice?.(next);};
 return <div className="grid min-w-0 flex-1 basis-full gap-2 rounded-xl border border-border-subtle p-3">
   <p className="text-sm font-medium">How should your name appear in books?</p>
   <p className="text-xs text-fg-secondary">Optional. You can change it in Manage credits later. Joining does not publish your profile.</p>
   <SelectMenu fullWidth label="Publication credit choice" value={choice.mode==="saved"?"saved:"+choice.credit:choice.mode} options={choices} onChange={mode=>{setDraft("");if(mode.startsWith("saved:"))select("saved",mode.slice(6));else select(mode as InviteCreditMode,"");}}/>
   {(choice.mode==="new-global"||choice.mode==="custom")&&<div className="grid min-w-0 gap-1 text-xs">
     <label htmlFor={fieldId} className="font-medium">{choice.mode==="new-global"?"Global Credit name":"Project-only Credit name"}</label>
     <input id={fieldId} dir="auto" aria-describedby={fieldId+"-help"} className={accountControlClass} maxLength={80} value={draft} placeholder="Pen name or initials" onChange={e=>{setDraft(e.target.value);select(choice.mode,e.target.value);}}/>
     <span id={fieldId+"-help"} className="text-xs text-fg-secondary">{choice.mode==="new-global"?"This changes your default Credit for all future projects and books that use it.":"Only this project's future book credits use this name."}</span>
   </div>}
   {!options.pro&&!options.manager&&<p className="text-xs text-fg-secondary">Custom per-project Credit is a Pro feature. Global Credit is free.</p>}
   <input type="hidden" name="creditMode" value={choice.mode}/>
   <input type="hidden" name="creditValue" value={choice.credit}/>
   <input type="hidden" name="creditGlobalRevision" value={choice.globalRevision}/>
   <input type="hidden" name="creditExpectedName" value={choice.expectedName??""}/>
 </div>;
}

"use client";
import { ChevronDown,LockKeyhole,Pencil } from "lucide-react";
import { useState } from "react";
import { accountButtonClass,accountControlClass } from "@/app/components/account-fields";
import { PendingSubmitButton } from "@/app/components/pending-submit-button";
import { SelectMenu } from "@/app/components/select-menu";
import { type ProjectCreditMode,type ProjectCreditRow,type ProjectCreditSettings } from "@/lib/project-credit-choices";
import { saveProjectCreditChoice } from "./project-credit-choice-action";

function ProjectCreditRowForm({row,settings}:{row:ProjectCreditRow;settings:ProjectCreditSettings}){
 const editable=row.member&&settings.enabled;
 const modes:{value:ProjectCreditMode;label:string}[]=[{value:"withhold",label:"Withhold publication credit"}];
 if(editable){
  modes.unshift({value:"global",label:"Use global Profile Credit"});
  if(settings.global.allowUsername&&settings.global.username)modes.push({value:"username",label:"Use approved username: @"+settings.global.username});
  if(settings.pro||row.mode==="custom")modes.push({value:"custom",label:"Custom project Credit"+(settings.pro?"":" (saved; Pro to change)")});
 }
 const [mode,setMode]=useState<ProjectCreditMode>(()=>modes.some(m=>m.value===row.mode)?row.mode:"withhold");
 const [credit,setCredit]=useState(row.credit);
 const creditId="project-credit-"+row.projectId;
 return <details name="project-credit-rows" className="group grid min-w-0 rounded-xl border border-border-subtle">
  <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 p-3 [&::-webkit-details-marker]:hidden focus-visible:outline-2 focus-visible:outline-focus-ring">
   <div className="grid min-w-0 flex-1 gap-0.5"><span className="font-medium text-sm wrap-anywhere">{row.title}{!row.member?" (former project)":""}</span>
    <span className="text-xs text-fg-secondary wrap-anywhere">{row.printedName||"No approved publication credit"}{row.mode==="custom"?" · Project Credit":""}</span></div>
   <Pencil className="size-4 shrink-0" aria-hidden="true"/><ChevronDown className="size-4 shrink-0 group-open:rotate-180" aria-hidden="true"/>
  </summary>
  <form action={saveProjectCreditChoice} className="grid min-w-0 gap-2 border-t border-border-subtle p-3">
   <input type="hidden" name="projectId" value={row.projectId}/><input type="hidden" name="revision" value={row.revision}/>
   <SelectMenu name="mode" fullWidth label={`Publication credit for ${row.title}`} value={mode} options={modes} onChange={setMode}/>
   {mode==="custom"&&<div className="grid gap-1 text-sm font-medium">
     <label htmlFor={creditId}>Project Credit</label>
     <input id={creditId} name="credit" dir="auto" aria-describedby={!settings.pro?creditId+"-lapse":undefined} className={accountControlClass} value={credit} maxLength={80} required readOnly={!settings.pro} onChange={e=>setCredit(e.target.value)}/>
     {!settings.pro&&<span id={creditId+"-lapse"} className="text-xs font-normal text-fg-secondary">Your saved project Credit remains available after Pro expires. You can reset or withdraw it.</span>}
   </div>}
   <PendingSubmitButton className={accountButtonClass+" justify-self-start"} pendingLabel="Saving project Credit…">Save project Credit</PendingSubmitButton>
  </form>
 </details>;
}
export function ProjectCreditChoices({settings}:{settings:ProjectCreditSettings}){
 const rows=settings.projects.filter(row=>settings.enabled&&row.member||row.mode!=="global"||row.revision>0);
 if(!rows.length)return null;
 return <section className="grid min-w-0 gap-2 rounded-2xl bg-md-surface-container p-3 ring-1 ring-border-subtle" aria-labelledby="project-credit-heading">
   <h2 id="project-credit-heading" className="flex items-center gap-2 text-sm font-semibold">Per-project Credit {!settings.pro&&<LockKeyhole className="size-4" aria-hidden="true"/>}</h2>
   <p className="text-xs text-fg-secondary">Pro authors can use a distinct name per project. Anyone can withhold credit or use their approved Profile choice. Existing custom names survive Pro expiry.</p>
   {!settings.enabled&&<p className="text-xs text-fg-secondary">New project choices are temporarily unavailable; withdrawal is still available.</p>}
   {rows.map(row=><ProjectCreditRowForm key={row.projectId+"-"+row.revision} row={row} settings={settings}/>)}
 </section>;
}

"use client";
import { HelpPopover } from "@/app/components/help-popover";
import { LockKeyhole,Pencil } from "lucide-react";
import { useState } from "react";
import { accountControlClass } from "@/app/components/account-fields";
import { SelectMenu } from "@/app/components/select-menu";
import { Switch } from "@/app/components/switch";
import { CreditRoleField,CreditSave,creditEditSummary } from "./credit-fields";
import { type ProjectCreditMode,type ProjectCreditRow,type ProjectCreditSettings } from "@/lib/project-credit-choices";
import { saveProjectCreditChoice } from "./project-credit-choice-action";

function ProjectCreditRowForm({row,settings,active}:{row:ProjectCreditRow;settings:ProjectCreditSettings;active:boolean}){
 const editable=row.member&&settings.enabled;
 const enhanced=settings.global.preferencesEnabled===true&&editable;
 const modes:{value:ProjectCreditMode;label:string}[]=[{value:"withhold",label:"Withhold publication credit"}];
 if(editable){
  modes.unshift({value:"global",label:"Use approved Profile credit"});
  if(settings.global.allowUsername&&settings.global.username)modes.push({value:"username",label:"Use approved username: @"+settings.global.username});
 }
 const [mode,setMode]=useState<ProjectCreditMode>(()=>row.mode==="custom"&&editable?"custom":modes.some(m=>m.value===row.mode)?row.mode:"withhold");
 const [credit,setCredit]=useState(row.credit);
 const [role,setRole]=useState(row.creditRole??"");
 const title=row.title+" Credit Name";
 const key="project-credit-"+row.projectId;
 return <div className="grid min-w-0 gap-1 border-t border-border-subtle pt-2">
  <div className="flex items-center gap-2 text-sm font-semibold min-w-0"><span className="wrap-anywhere min-w-0">{title}</span><HelpPopover label={"About "+title}>This is how your name will appear in the book credits for {row.title}. A separate name or role only overrides this project; it does not change your profile or other projects.</HelpPopover>{active&&<span className="text-xs text-fg-secondary shrink-0">Current</span>}</div>
  <details name="project-credit-rows" className="group min-w-0">
   <summary className={creditEditSummary}><span className="grid min-w-0 flex-1 gap-0.5"><span className="text-sm wrap-anywhere" dir="auto">{row.printedName||"No approved publication credit"}</span><span className="text-xs text-fg-secondary">{row.printedRole||"Automatic role"}{row.mode==="custom"?" · Separate credit":""}{!row.member?" · Former project":""}</span></span><Pencil className="size-4 shrink-0" aria-hidden="true"/></summary>
   <form action={saveProjectCreditChoice} className="grid min-w-0 gap-2 pt-2">
    <input type="hidden" name="projectId" value={row.projectId}/><input type="hidden" name="revision" value={row.revision}/>
    {enhanced&&<input type="hidden" name="preferences" value="1"/>}
    {editable&&(settings.pro||row.mode==="custom")&&<Switch label={"Separate credit name for "+row.title} checked={mode==="custom"} disabled={!settings.pro&&mode!=="custom"} onChange={checked=>setMode(checked?"custom":"global")}/>}
    {mode==="custom"?<><input type="hidden" name="mode" value="custom"/><label className="grid min-w-0 gap-1 text-sm font-medium" htmlFor={key}>{title}<input id={key} name="credit" dir="auto" className={accountControlClass} value={credit} maxLength={80} required readOnly={!settings.pro} onChange={e=>setCredit(e.target.value)}/></label></>:<SelectMenu name="mode" fullWidth label={"Publication credit for "+row.title} value={mode} options={modes} onChange={setMode}/>}
    {enhanced&&mode!=="withhold"&&(settings.pro||!!row.creditRole)&&(settings.pro?<CreditRoleField name="credit_role" label="Project credit role" value={role} onChange={setRole} suggestions={[settings.global.defaultRole??"",settings.global.customRole??""]}/>:<><input type="hidden" name="credit_role" value={role}/><span className="text-sm">Saved role: {role}</span></>)}
    {!settings.pro&&(row.mode==="custom"||row.creditRole)&&<p className="text-xs text-fg-secondary">Saved project Credit remains available after Pro expires. You can reset or withdraw it.</p>}
    <CreditSave label="Save project Credit" pendingLabel="Saving project Credit…"/>
   </form>
  </details>
 </div>;
}
export function ProjectCreditChoices({settings,activeProjectSlug}:{settings:ProjectCreditSettings;activeProjectSlug?:string}){
 const rows=settings.projects.filter(row=>settings.enabled&&row.member||row.mode!=="global"||row.revision>0).sort((a,b)=>Number(b.slug===activeProjectSlug)-Number(a.slug===activeProjectSlug));
 if(!rows.length)return null;
 return <section className="grid min-w-0 gap-2" aria-label="Per-project Credit">
   <p className="flex items-center gap-2 text-xs text-fg-secondary">Separate project credit names and roles are available with Pro. {!settings.pro&&<LockKeyhole className="size-4" aria-hidden="true"/>}</p>
   {!settings.enabled&&<p className="text-xs text-fg-secondary">New project choices are temporarily unavailable; withdrawal is still available.</p>}
   {rows.map(row=><ProjectCreditRowForm key={row.projectId+"-"+row.revision} row={row} settings={settings} active={row.slug===activeProjectSlug}/>)}
 </section>;
}

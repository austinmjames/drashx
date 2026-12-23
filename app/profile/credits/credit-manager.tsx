"use client";
import {BookUser,Check,ChevronDown,LockKeyhole,Pencil,Plus,Users} from "lucide-react";
import {useId,useState} from "react";
import {accountControlClass,accountSecondaryButtonClass} from "@/app/components/account-fields";
import {PendingSubmitButton} from "@/app/components/pending-submit-button";
import {SelectMenu} from "@/app/components/select-menu";
import {CreditRoleField,creditCompactButton} from "../credit-fields";
import type {BookCreditManager as State,BookCreditProject,SavedBookCredit} from "@/lib/book-credit-manager";
import {saveBookCredit} from "./actions";

const panel="grid min-w-0 gap-2 rounded-2xl bg-md-surface-container p-3 sm:p-4";
const quiet=creditCompactButton+" justify-self-start";
const disclosure="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden";
function Revision({state}:{state:State}){return <input type="hidden" name="revision" value={state.revision}/>;}
function ConfirmAll({count,uncredited=false}:{count:number;uncredited?:boolean}){
 const id=useId();
 return <div className="grid min-w-0 gap-2 rounded-xl border border-border-control p-3">
   <p className="text-sm font-medium">{uncredited?"Remove your name from all current projects?":"Replace all current project credit assignments?"}</p>
   <p className="text-xs text-fg-secondary">This changes your credit in {count} current {count===1?"project":"projects"}, including previously uncredited projects. Former projects and downloaded books are unchanged. Future default is unchanged unless you also select Make default.</p>
   <input type="hidden" name="count" value={count}/>
   <label htmlFor={id} className="grid gap-1 text-sm">Type APPLY TO ALL<input id={id} name="confirm" autoComplete="off" autoCapitalize="characters" spellCheck={false} required pattern="APPLY TO ALL" className={accountControlClass}/></label>
 </div>;
}
function CreditEditor({state,card,count,close}:{state:State;card?:SavedBookCredit;count:number;close:()=>void}){
 const [name,setName]=useState(card?.name??""),[role,setRole]=useState(card?.role??"Author"),[makeDefault,setDefault]=useState(false),[all,setAll]=useState(false),[consent,setConsent]=useState(false);
 return <form action={saveBookCredit} aria-label={card?"Edit saved credit":"Create a saved credit"} className="grid min-w-0 gap-2 border-t border-border-subtle pt-3">
  <Revision state={state}/><input type="hidden" name="operation" value={card?"edit":"create"}/>{card&&<input type="hidden" name="card" value={card.id}/>}
  <label className="grid min-w-0 gap-1 text-sm font-medium">Credit name<input name="name" dir="auto" value={name} onChange={e=>setName(e.target.value)} maxLength={80} required className={accountControlClass} placeholder="Name, pen name or initials"/></label>
  <CreditRoleField name="role" label="Credit role" value={role} onChange={setRole} suggestions={state.credits.map(c=>c.role)}/>
  <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="make_default" value="1" checked={makeDefault} onChange={e=>setDefault(e.target.checked)} className="size-5 shrink-0"/> Make default <span className="text-xs text-fg-secondary">(future projects only)</span></label>
  <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="apply_all" value="1" checked={all} onChange={e=>setAll(e.target.checked)} className="size-5 shrink-0"/> Apply to all current projects</label>
  {all&&<ConfirmAll count={count}/>}
  {card&&<p className="text-xs text-fg-secondary">Existing project assignments keep their approved name and role until you explicitly update them.</p>}
  <label className="flex min-h-11 items-start gap-2 text-sm"><input type="checkbox" name="consent" value="1" checked={consent} onChange={e=>setConsent(e.target.checked)} required className="mt-1 size-5 shrink-0"/><span>I approve this name and role for book credits in projects where I assign it. This does not publish my profile.</span></label>
  <div className="flex justify-end gap-2"><button type="button" className={quiet} onClick={close}>Cancel</button><PendingSubmitButton disabled={!consent||!name.trim()} className={accountSecondaryButtonClass} pendingLabel="Saving…"><Check className="size-4" aria-hidden="true"/>{card?"Save credit":"Create credit"}</PendingSubmitButton></div>
 </form>;
}
function ApplyCard({state,card,count}:{state:State;card:SavedBookCredit;count:number}){
 return <details className="group min-w-0"><summary className={disclosure}><Users className="size-4" aria-hidden="true"/>Apply to all<ChevronDown className="ms-auto size-4 group-open:rotate-180" aria-hidden="true"/></summary>
  <form action={saveBookCredit} className="grid min-w-0 gap-2">
   <Revision state={state}/><input type="hidden" name="operation" value="apply"/><input type="hidden" name="card" value={card.id}/><input type="hidden" name="consent" value="1"/>
   <ConfirmAll count={count}/><PendingSubmitButton className={quiet} pendingLabel="Applying…">Confirm apply to all</PendingSubmitButton>
  </form>
 </details>;
}
function ProjectRow({state,row}:{state:State;row:BookCreditProject}){
 const [selected,setSelected]=useState("");
 const card=state.credits.find(c=>c.id===row.savedId);
 const exact=card&&card.name===row.name&&(card.role||null)===row.role;
 const changeable=state.enabled&&state.pro&&row.member;
 const canWithdraw=!!row.name&&(!row.member||!state.enabled||!state.pro&&row.revision>0);
 return <li className="grid min-w-0 gap-1 border-t border-border-subtle py-2 sm:grid-cols-[minmax(0,1fr)_minmax(12rem,0.7fr)] sm:items-center sm:gap-3">
   <div className="grid min-w-0 gap-1"><h3 dir="auto" className="text-sm font-medium wrap-anywhere">{row.title}{!row.member&&<span className="text-xs text-fg-secondary"> · Former project</span>}</h3>
     <p dir="auto" className="text-sm wrap-anywhere">{row.name??"Uncredited"}{row.name&&row.role&&<span className="text-fg-secondary"> · {row.role}</span>}</p>
     {row.name&&!exact&&<p className="text-xs text-fg-secondary">Previously approved credit</p>}
   </div>
   {changeable?<form action={saveBookCredit} className="flex min-w-0 items-center gap-1">
      <Revision state={state}/><input type="hidden" name="operation" value={selected==="uncredited"?"withdraw-project":"assign"}/><input type="hidden" name="project" value={row.id}/><input type="hidden" name="project_revision" value={row.revision}/><input type="hidden" name="card" value={selected==="uncredited"?"":selected}/><input type="hidden" name="consent" value="1"/>
      <div className="min-w-0 flex-1"><SelectMenu fullWidth label={"Credit for "+row.title} value={selected} options={[{value:"",label:"Choose credit"},...state.credits.map(c=>({value:String(c.id),label:c.role?c.name+" · "+c.role:c.name})),{value:"uncredited",label:"Uncredited"}]} onChange={setSelected}/></div>
      <PendingSubmitButton className="grid size-11 shrink-0 place-items-center rounded-full text-md-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-40" aria-label={"Save credit for "+row.title} disabled={!selected} pendingLabel="Saving"><Check className="size-5" aria-hidden="true"/></PendingSubmitButton>
   </form>:canWithdraw?<form action={saveBookCredit} className="justify-self-start"><Revision state={state}/><input type="hidden" name="operation" value="withdraw-project"/><input type="hidden" name="project" value={row.id}/><input type="hidden" name="project_revision" value={row.revision}/><PendingSubmitButton className={quiet} pendingLabel="Removing…">Remove existing credit</PendingSubmitButton></form>:null}
 </li>;
}
export function BookCreditManager({state}:{state:State}){
 const [editing,setEditing]=useState<number|"new"|null>(null);
 const count=state.projects.filter(p=>p.member).length;
 const canCreate=state.enabled&&state.credits.length<100&&(state.pro||state.credits.length===0);
 const canUse=(card:SavedBookCredit)=>state.enabled&&(state.pro||state.credits.length===1||card.id===state.defaultId);
 const defaultCard=state.credits.find(c=>c.id===state.defaultId);
 return <div className="grid min-w-0 gap-4">
   {!state.enabled&&<p role="status" className="text-sm text-fg-secondary">New credits and assignments are temporarily paused. Existing credits are preserved; you can still withdraw them.</p>}
   <section aria-label="Saved credits" className={panel}>
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="flex items-center gap-2 font-semibold"><BookUser className="size-5" aria-hidden="true"/> Saved credits</h2>
     {canCreate?<button type="button" onClick={()=>setEditing(editing==="new"?null:"new")} aria-expanded={editing==="new"} className={accountSecondaryButtonClass}><Plus className="size-4" aria-hidden="true"/>Create credit</button>:<span className="flex items-center gap-1 text-xs text-fg-secondary"><LockKeyhole className="size-4" aria-hidden="true"/> {!state.enabled?"New credits paused":state.pro?"Credit limit reached":"Multiple credits require Pro"}</span>}
    </div>
    {!state.credits.length&&editing!=="new"&&<p className="text-sm text-fg-secondary">No saved credits. Create one to choose how your name appears in books.</p>}
    {editing==="new"&&<CreditEditor state={state} count={count} close={()=>setEditing(null)}/>}
    {state.credits.map(card=><div key={card.id} className="grid min-w-0 gap-2 border-t border-border-subtle pt-2">
       <div className="flex min-w-0 items-center gap-2"><div className="grid min-w-0 flex-1"><span dir="auto" className="font-medium wrap-anywhere">{card.name}</span><span dir="auto" className="text-xs text-fg-secondary wrap-anywhere">{card.role||"Automatic role"}{card.id===state.defaultId?" · Future default":""}</span></div>
         {canUse(card)&&<button type="button" aria-label={"Edit "+card.name} className="grid size-11 shrink-0 place-items-center rounded-full text-md-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring" onClick={()=>setEditing(editing===card.id?null:card.id)}><Pencil className="size-4" aria-hidden="true"/></button>}
       </div>
       {editing===card.id&&<CreditEditor key={card.id} state={state} card={card} count={count} close={()=>setEditing(null)}/>}
       {canUse(card)&&editing!==card.id&&<div className="flex min-w-0 flex-wrap items-start gap-x-2">
        {card.id!==state.defaultId&&<form action={saveBookCredit}><Revision state={state}/><input type="hidden" name="operation" value="default"/><input type="hidden" name="card" value={card.id}/><input type="hidden" name="consent" value="1"/><PendingSubmitButton className={quiet} pendingLabel="Saving…">Make default<span className="sr-only"> {card.name}</span></PendingSubmitButton></form>}
        <ApplyCard state={state} card={card} count={count}/>
       </div>}
    </div>)}
    {!state.pro&&state.credits.length>1&&<p className="text-xs text-fg-secondary">Your existing Pro credits and assignments are preserved. Only your saved default remains editable on Free.</p>}
   </section>
   <section aria-label="Future projects" className={panel}>
    <h2 className="font-semibold">Future projects</h2><p className="text-sm"><span className="font-medium">{defaultCard?.name??"Uncredited"}</span>{defaultCard?.role?" · "+defaultCard.role:""}</p>
    <p className="text-xs text-fg-secondary">This default applies only to projects you create or join later. It does not replace your existing project credits.</p>
    {defaultCard&&<form action={saveBookCredit}><Revision state={state}/><input type="hidden" name="operation" value="default"/><PendingSubmitButton className={quiet} pendingLabel="Updating…">Make future projects uncredited</PendingSubmitButton></form>}
   </section>
   <section aria-label="Project assignments" className={panel}>
    <h2 className="font-semibold">Project assignments</h2>
    {!state.pro&&<p className="text-xs text-fg-secondary"><LockKeyhole className="me-1 inline size-4" aria-hidden="true"/>Choose a different credit for each project with Pro. Free users can apply one credit to all or remain uncredited.</p>}
    {state.projects.length?<ul className="grid min-w-0">{state.projects.map(row=><ProjectRow key={row.id} state={state} row={row}/>)}</ul>:<p className="text-sm text-fg-secondary">No current project assignments.</p>}
    {!!count&&<details className="group min-w-0 border-t border-border-subtle pt-2"><summary className={disclosure}>Stay uncredited in all current projects<ChevronDown className="ms-auto size-4 group-open:rotate-180" aria-hidden="true"/></summary>
       <form action={saveBookCredit} className="grid gap-2"><Revision state={state}/><input type="hidden" name="operation" value="withdraw-all"/><ConfirmAll count={count} uncredited/><PendingSubmitButton className={quiet} pendingLabel="Removing…">Confirm uncredited in all</PendingSubmitButton></form>
    </details>}
   </section>
 </div>;
}

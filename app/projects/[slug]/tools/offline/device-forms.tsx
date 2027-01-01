"use client";
import {LockOpen,Trash2,WifiOff} from "lucide-react";
import {useState,type FormEvent} from "react";
import {actionButtonClass} from "@/app/components/action-button";
import {ButtonProgress} from "@/app/components/button-progress";
import {Field,inputClass} from "@/app/components/form-field";
import {StatusNotice} from "@/app/components/status-notice";

const LENGTH=15;
/** Turning this on is a choice for one device, with its limits said first. */
export function EnableDevice({onEnable}:{onEnable:(passphrase:string)=>Promise<string>}){
 const [first,setFirst]=useState(""),[again,setAgain]=useState(""),[trusted,setTrusted]=useState(false),[problem,setProblem]=useState(""),[busy,setBusy]=useState(false);
 const short=Array.from(first).length<LENGTH||!first.trim();
 async function submit(event:FormEvent){
  event.preventDefault();if(busy)return;
  if(short){setProblem(`Use at least ${LENGTH} characters.`);return;}if(first!==again){setProblem("The two passphrases are different.");return;}
  setBusy(true);setProblem("");const said=await onEnable(first);setBusy(false);if(said)setProblem(said);
 }
 return <form onSubmit={event=>void submit(event)} className="grid min-w-0 gap-4 rounded-2xl bg-md-surface-container p-4">
  <div className="grid gap-2 text-sm"><h2 className="text-lg font-semibold">Write without a connection</h2>
   <p>Open a chapter here while you are online and keep this page open. What you write offline is encrypted on this device and added to the project when you are back.</p>
   <ul className="grid list-disc gap-1 ps-5 text-fg-secondary"><li>For your own plain notes and translations you already started. Formatted, shared and other people’s writing stays online.</li><li>A forgotten passphrase cannot be recovered, and clearing browser data removes waiting edits.</li><li>It does not protect a device that is unlocked or has harmful software.</li></ul></div>
  <Field label="Device passphrase" helpId="offline-first" help={`At least ${LENGTH} characters. Do not reuse your DrashX password.`}><input type="password" autoComplete="new-password" required maxLength={256} aria-describedby="offline-first" className={inputClass} value={first} disabled={busy} onChange={event=>setFirst(event.target.value)}/></Field>
  <Field label="Repeat the passphrase"><input type="password" autoComplete="new-password" required maxLength={256} className={inputClass} value={again} disabled={busy} onChange={event=>setAgain(event.target.value)}/></Field>
  <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm"><input type="checkbox" required className="size-5 shrink-0" checked={trusted} disabled={busy} onChange={event=>setTrusted(event.target.checked)}/>This is my own device, or one I trust</label>
  {problem&&<StatusNotice tone="error">{problem}</StatusNotice>}
  <button type="submit" disabled={busy||!trusted||!first||!again} aria-busy={busy} className={actionButtonClass("primary")+" justify-self-end"}><ButtonProgress pending={busy}><WifiOff aria-hidden="true" className="size-4"/>Turn on for this device</ButtonProgress></button>
 </form>;
}
export function UnlockDevice({onUnlock,onRemove}:{onUnlock:(passphrase:string)=>Promise<string>;onRemove:()=>void}){
 const [phrase,setPhrase]=useState(""),[problem,setProblem]=useState(""),[busy,setBusy]=useState(false);
 async function submit(event:FormEvent){event.preventDefault();if(busy)return;setBusy(true);setProblem("");const said=await onUnlock(phrase);setBusy(false);if(said)setProblem(said);}
 return <form onSubmit={event=>void submit(event)} className="grid min-w-0 gap-4 rounded-2xl bg-md-surface-container p-4">
  <h2 className="text-lg font-semibold">Unlock offline edits</h2>
  <Field label="Device passphrase" helpId="offline-unlock" error={problem||undefined}><input type="password" autoComplete="current-password" required maxLength={256} aria-invalid={!!problem||undefined} aria-describedby={problem?"offline-unlock":undefined} className={inputClass} value={phrase} disabled={busy} onChange={event=>setPhrase(event.target.value)}/></Field>
  <div className="flex flex-wrap justify-between gap-2"><button type="button" disabled={busy} className={actionButtonClass("quiet")} onClick={onRemove}><Trash2 aria-hidden="true" className="size-4"/>Remove from this device</button>
   <button type="submit" disabled={busy||!phrase} aria-busy={busy} className={actionButtonClass("primary")}><ButtonProgress pending={busy}><LockOpen aria-hidden="true" className="size-4"/>Unlock</ButtonProgress></button></div>
 </form>;
}

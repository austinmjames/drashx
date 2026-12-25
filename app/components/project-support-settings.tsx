'use client';
import { ButtonProgress } from "@/app/components/button-progress";
import { StatusLine } from "@/app/components/status-line";
import {useState,useTransition} from 'react';
import {ExternalLink,Pencil} from 'lucide-react';
import {useRouter} from 'next/navigation';
import {accountButtonClass,accountControlClass,accountSecondaryButtonClass} from './account-fields';
import {useActionConfirmation} from './action-confirmation';
import {saveProjectSupport} from '@/app/actions/project-support';
import {PROJECT_SUPPORT_URL_MAX,projectSupportUrl,type ProjectSupportState} from '@/lib/project-support';
export function ProjectSupportSettings({projectId,slug,state}:{projectId:number;slug:string;state:ProjectSupportState}){
 const [editing,setEditing]=useState(false),[draft,setDraft]=useState(state.url),[pending,start]=useTransition(),[error,setError]=useState('');const router=useRouter(),{confirm,confirmationDialog}=useActionConfirmation();
 const edit=()=>{setDraft(state.url);setError('');setEditing(true);};
 const cancel=()=>{setEditing(false);setError('');setDraft(state.url);};
 async function save(){const next=projectSupportUrl(draft.trim());if(next===null){setError('Enter a complete HTTPS or HTTP website URL, without credentials or a private/local address.');return;}if(next===state.url){cancel();return;}
  if(next&&!await confirm({title:'Save project support link?',description:'Anyone visiting the public project page can open this external URL while the project is public. Never include private access links or account credentials.',action:'Save link'}))return;
  start(async()=>{if(await saveProjectSupport(projectId,slug,state.revision,next)){setEditing(false);router.refresh();}else setError('Could not save the link. Refresh and try again.');});
 }
 return <section aria-labelledby="project-support-title" className="grid min-w-0 gap-2 rounded-2xl bg-md-surface-container p-4"><div className="flex min-w-0 items-center gap-2"><h2 id="project-support-title" className="min-w-0 flex-1 font-medium">Support link</h2>{!editing&&<button type="button" aria-label="Edit project support link" className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-md-tonal-hover focus-visible:outline-2 focus-visible:outline-focus-ring" onClick={edit}><Pencil className="size-4" aria-hidden="true"/></button>}</div>
 {editing?<form className="grid gap-2" onSubmit={e=>{e.preventDefault();void save();}}><label className="grid gap-1 text-sm">Support URL<input type="url" inputMode="url" autoComplete="url" dir="ltr" maxLength={PROJECT_SUPPORT_URL_MAX} value={draft} onChange={e=>{setDraft(e.target.value);setError('');}} disabled={pending} placeholder="https://example.org/support" className={accountControlClass}/></label><p className="text-xs text-fg-secondary">Leave empty to remove. HTTPS is recommended.</p><div className="flex flex-wrap gap-2"><button type="submit" disabled={pending} className={accountButtonClass}><ButtonProgress pending={pending}>{draft.trim()?'Save link':'Remove link'}</ButtonProgress></button><button type="button" disabled={pending} onClick={cancel} className={accountSecondaryButtonClass}>Cancel</button></div></form>:state.url?<p dir="ltr" className="flex min-w-0 items-center gap-2 wrap-anywhere text-sm"><ExternalLink className="size-4 shrink-0" aria-hidden="true"/><span className="min-w-0 wrap-anywhere">{state.url}</span></p>:<p className="text-sm text-fg-secondary">Add a donation page. DrashX does not collect payments.</p>}
 {error&&<StatusLine error>{error}</StatusLine>}{confirmationDialog}</section>;
}

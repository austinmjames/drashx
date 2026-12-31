'use client';

import { ButtonProgress } from "@/app/components/button-progress";
import { FormLock } from "@/app/components/form-lock";
import { StatusLine } from "@/app/components/status-line";
import { AddAction, actionButtonClass } from "@/app/components/action-button";

import {useRef,useState,useTransition} from 'react';
import {BookmarkPlus,BookmarkMinus,Megaphone,Pencil,Trash2,ChevronDown} from 'lucide-react';
import {CommunityIntentButton} from './community-intent-button';
import {useRouter,useSearchParams} from 'next/navigation';
import {ProjectAnnouncementDiscussion} from './project-announcement-discussion';
import type {DiscussionSummary} from '@/lib/project-announcement-discussion';
import {accountButtonClass,accountSecondaryButtonClass,accountControlClass} from './account-fields';
import {useActionConfirmation} from './action-confirmation';
import {followProject,updateAnnouncement} from '@/app/actions/project-community';
import type {Announcement} from '@/lib/project-community';
export function FollowProject({publicId,following,available,signedIn,compact=false,label,callToAction=false}:{publicId:string;following:boolean;available:boolean;signedIn:boolean;compact?:boolean;label?:string;callToAction?:boolean}){
 const [pending,start]=useTransition(),[error,setError]=useState(false);const router=useRouter(),params=useSearchParams(),lock=useRef(false);
 const buttonClass=actionButtonClass("tonal")+' max-w-full';
 const followText=callToAction?<span>Follow this project</span>:<span>Follow{!compact&&<span className="hidden sm:inline"> project</span>}</span>;
 const followLabel=callToAction?"Follow this project":label?"Follow project "+label:"Follow project";
 if(!signedIn)return <CommunityIntentButton publicId={publicId} action="follow" className={buttonClass} label={followLabel}><BookmarkPlus aria-hidden="true" size={16}/> {followText}</CommunityIntentButton>;
 if(!available)return null;
 return <div className="grid min-w-0 justify-items-end gap-1"><button type="button" disabled={pending} aria-busy={pending||undefined} aria-pressed={following} aria-label={following?(label?"Unfollow project "+label:"Unfollow"):followLabel} className={buttonClass} onClick={()=>{if(lock.current||pending)return;lock.current=true;setError(false);start(async()=>{try{if(await followProject(publicId,!following))router.refresh();else setError(true);}catch{setError(true);}finally{lock.current=false;}});}}><ButtonProgress pending={pending}>{following?<BookmarkMinus aria-hidden="true" size={16}/>:<BookmarkPlus aria-hidden="true" size={16}/>} {following?'Unfollow':followText}</ButtonProgress></button>{params?.get("interaction")==="expired"&&<p role="status" className="text-fg-secondary text-sm">Your original action expired. Choose it again if you still want to continue.</p>}{(error||params?.get("interaction")==="failed"&&!params?.get("discussion"))&&<StatusLine error>Could not update following. Try again.</StatusLine>}</div>;
}
function AnnouncementText({entry}:{entry:Announcement}){return <><h3 dir="auto" className="font-medium wrap-anywhere">{entry.title}</h3><time className="text-xs text-fg-secondary" dateTime={entry.updated_at}>{new Intl.DateTimeFormat('en',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(entry.updated_at))}</time><p dir="auto" className="whitespace-pre-wrap wrap-anywhere text-sm leading-relaxed">{entry.body}</p></>;}
export function AnnouncementList({entries,publicId,summaries,signedIn=false}:{entries:Announcement[];publicId?:string;summaries?:Record<string,DiscussionSummary>|null;signedIn?:boolean}){
 const target=useSearchParams()?.get("discussion")??null;
 const [previousOverride,setPreviousOverride]=useState<{target:string|null;value:boolean}|null>(null);
 const showPrevious=previousOverride?.target===target?previousOverride.value:entries.some((e,index)=>index>0&&e.id===target);

 return entries.length?<><ul className="divide-y divide-border-subtle">{entries.map((e,index)=><li key={e.id} id={"announcement-"+e.id} className={(index>0&&!showPrevious?"hidden lg:grid ":"grid ")+"scroll-mt-36 gap-1 py-3"}><AnnouncementText entry={e}/>{publicId&&summaries?.[e.id]&&<ProjectAnnouncementDiscussion publicId={publicId} announcementId={e.id} initial={summaries[e.id]} signedIn={signedIn}/>}</li>)}</ul>{entries.length>1&&<button type="button" aria-expanded={showPrevious} className={accountSecondaryButtonClass+' justify-self-start lg:hidden'} onClick={()=>setPreviousOverride({target,value:!showPrevious})}>{showPrevious?'Hide previous updates':'Previous updates'} <ChevronDown size={16} aria-hidden="true" className={showPrevious?'rotate-180':''}/></button>}</>:<p className="text-sm text-fg-secondary">No announcements yet.</p>;
}

/** Reveal the existing disclosure before navigating to it. */
export function ProjectUpdateManagementLink(){
 return <a href="#project-announcements" className={actionButtonClass("quiet")+" -ms-4 w-fit"} onClick={()=>{const disclosure=document.getElementById("project-announcements")?.closest("details");if(disclosure)disclosure.open=true;}}>Manage announcements</a>;
}

export function ManageAnnouncements({projectId,slug,entries,published}:{projectId:number;slug:string;entries:Announcement[];published:boolean}){
 const [edit,setEdit]=useState<Announcement|null>(null),[title,setTitle]=useState(''),[body,setBody]=useState(''),[pending,start]=useTransition(),[error,setError]=useState(false);const {confirm,confirmationDialog}=useActionConfirmation(),router=useRouter();
 const begin=(e?:Announcement)=>{setEdit(e??{id:'',revision:0,title:'',body:'',updated_at:''});setTitle(e?.title??'');setBody(e?.body??'');setError(false);};
 const save=async(e:Announcement,mode:'publish'|'delete')=>{setError(false);const ok=await confirm(mode==='delete'?{title:'Delete announcement?',description:'This permanently removes this update.',action:'Delete',destructive:true}:{title:'Publish announcement?',description:'Anyone can view this update on the public project page. Only publish content intended for public readers.',action:'Publish'});if(!ok)return;start(async()=>{if(await updateAnnouncement(projectId,slug,e.id||null,e.revision??0,mode,mode==='publish'?title:'',mode==='publish'?body:'')){setEdit(null);router.refresh();}else setError(true);});};
 return <details className="group min-w-0 rounded-2xl bg-md-surface-container"><summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-2xl px-4 text-sm font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden"><Megaphone size={16} aria-hidden="true"/> Announcements <ChevronDown aria-hidden="true" className="ms-auto size-4 group-open:rotate-180"/></summary><div id="project-announcements" className="grid scroll-mt-24 gap-3 px-4 pb-4"><p className="text-sm text-fg-secondary">{published?'Post updates on your public project page.':'Make this project public before publishing updates.'} Hidden announcements stay private until published again.</p>{published&&!edit&&entries.length<50&&<AddAction label="New announcement" className="justify-self-start" onClick={()=>begin()}/>}{edit&&published&&<form className="grid gap-2" onSubmit={e=>{e.preventDefault();void save(edit,'publish');}}><FormLock pending={pending}><label className="grid gap-1 text-sm">Title<input className={accountControlClass} value={title} onChange={e=>setTitle(e.target.value)} maxLength={120} required/></label><label className="grid gap-1 text-sm">Announcement<textarea className={accountControlClass+' py-2'} value={body} onChange={e=>setBody(e.target.value)} rows={4} maxLength={2000} required/></label></FormLock><div className="flex flex-wrap gap-2"><button type="submit" disabled={pending} aria-busy={pending||undefined} className={accountButtonClass}><ButtonProgress pending={pending}>Publish</ButtonProgress></button><button type="button" disabled={pending} onClick={()=>setEdit(null)} className={accountSecondaryButtonClass}>Cancel</button></div></form>}{error&&<StatusLine error>Could not save this change. Refresh and try again.</StatusLine>}{!entries.length&&<p className="text-sm text-fg-secondary">No announcements yet.</p>}{entries.map(e=><article key={e.id} className="grid gap-1 border-t border-border-subtle py-2"><div className="flex flex-wrap items-center justify-between gap-1"><span className="text-xs text-fg-secondary">{e.active&&published?'Public':'Hidden'}</span><div className="flex gap-1">{published&&<button type="button" className="grid size-11 place-items-center rounded-full hover:bg-md-tonal-hover" disabled={pending||!!edit} aria-label={'Edit '+e.title} onClick={()=>begin(e)}><Pencil size={16} aria-hidden="true"/></button>}<button type="button" className="grid size-11 place-items-center rounded-full hover:bg-md-tonal-hover" aria-label={'Delete '+e.title} disabled={pending||!!edit} onClick={()=>void save(e,'delete')}><Trash2 size={16} aria-hidden="true"/></button></div></div><AnnouncementText entry={e}/></article>)}</div>{confirmationDialog}</details>;
}

"use client";
import { Skeleton } from "@/app/components/skeleton";
import { StatusLine } from "@/app/components/status-line";
import {sheetHeaderClass,sheetSurfaceClass} from "./dialog-surface";
import { createContext,useContext,useRef,useState,type ReactNode } from "react";
import { X, Ellipsis, UserRound, UserPlus, UserMinus, Ban, FolderOpen, Flag, MessagesSquare } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useActionConfirmation } from "./action-confirmation";
import { profileReportMailto } from "@/lib/public-support";
import { ProfileAvatar } from "./profile-avatar";
import { readIdentityCard,changeIdentityCard } from "@/app/actions/identity-card";
import { identityCardHandle,identityMentionSegments,type IdentityCard } from "@/lib/identity-card";

type OpenCard=(handle:string,anchor:HTMLElement)=>void;
const CardContext=createContext<OpenCard|null>(null);
export function useIdentityCard(){return useContext(CardContext);}
export function IdentityCardTrigger({username,children,className="",fallbackHref,inline=false}:{username?:string|null;children:ReactNode;className?:string;fallbackHref?:string;inline?:boolean}) {
 const open=useContext(CardContext),handle=identityCardHandle(username);
 if(!open||!handle)return fallbackHref?<Link href={fallbackHref} className={className}>{children}</Link>:<span className={className}>{children}</span>;
 return <button type="button" aria-haspopup="dialog" aria-label={`Open profile card for @${handle}`} onClick={event=>{event.stopPropagation();open(handle,event.currentTarget);}} className={`${inline?"inline text-md-primary underline-offset-2 underline":"inline-flex min-w-0 max-w-full min-h-11 items-center gap-1"} rounded-md text-start hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring ${className}`}>{children}</button>;
}
export function IdentityMentionText({body,candidates,stored=[]}:{body:string;candidates:readonly {user_id:string;label:string}[];stored?:readonly {user_id:string;label:string}[]}){
 return <>{identityMentionSegments(body,candidates,stored).map((segment,index)=>segment.handle?<IdentityCardTrigger inline key={index} username={segment.handle}>{segment.text}</IdentityCardTrigger>:segment.text)}</>;
}
export function IdentityCardProvider({enabled,children}:{enabled:boolean;children:ReactNode}) {
 const dialog=useRef<HTMLDialogElement>(null),title=useRef<HTMLSpanElement>(null),anchor=useRef<HTMLElement|null>(null),generation=useRef(0);
 const [card,setCard]=useState<IdentityCard|null>(null),[handle,setHandle]=useState(""),[pending,setPending]=useState(false),[error,setError]=useState(""),[more,setMore]=useState(false);
 const {confirm,confirmationDialog}=useActionConfirmation();
 function close(){
  generation.current++;dialog.current?.close();anchor.current?.focus({preventScroll:true});anchor.current=null;
 }
 async function open(username:string,trigger:HTMLElement){
  const request=++generation.current;anchor.current=trigger;setHandle(username);setCard(null);setError("");setMore(false);setPending(true);
  const box=trigger.getBoundingClientRect(),panel=dialog.current;
  if(panel){panel.style.setProperty("--identity-x",`${Math.max(12,Math.min(box.left,window.innerWidth-342))}px`);panel.style.setProperty("--identity-y",`${Math.max(12,Math.min(box.bottom+4,window.innerHeight-348))}px`);if(!panel.open)panel.showModal();title.current?.focus({preventScroll:true});}
  try{const result=await readIdentityCard(username);if(request===generation.current){setCard(result);if(!result)setError("Profile not available.");}}
  catch{if(request===generation.current)setError("Could not load profile. Try again.");}
  finally{if(request===generation.current)setPending(false);}
 }
 async function change(kind:"follow"|"block",value:boolean){
  const request=generation.current;setPending(true);setError("");
  // Both answers may come after the card was closed or opened for someone else, and then change nothing.
  // The change itself is done even if reading the card again fails.
  try{const next=await changeIdentityCard(handle,kind,value),current=next?await readIdentityCard(handle).catch(()=>null)??next:null;if(request===generation.current){if(current){setCard(current);setMore(false);}else setError("Could not update this profile. Try again.");}}
  catch{if(request===generation.current)setError("Could not update this profile. Try again.");}
  finally{if(request===generation.current)setPending(false);}
 }
 const iconButton="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-focus-ring hover:bg-md-surface-high";
 // One row at every width: with Message in it, both links show only their icons until there is room for words.
 const messageHref=card&&!card.blockedByMe?card.messageHref:null,action=iconButton.replace("gap-2","gap-1.5").replace("px-3","px-2.5")+" shrink-0 whitespace-nowrap",word=messageHref?"hidden @md:inline":"";
 return <CardContext.Provider value={enabled?open:null}>{children}{enabled&&<dialog ref={dialog} aria-label="Profile card" onCancel={event=>{event.preventDefault();event.stopPropagation();close();}} onKeyDown={event=>{if(event.key==="Escape")event.stopPropagation();}} onClick={event=>{if(event.target===dialog.current){const r=dialog.current.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)close();}}} className={sheetSurfaceClass+" max-h-[85dvh] px-4 md:inset-auto md:left-[var(--identity-x)] md:top-[var(--identity-y)] md:w-[330px] md:max-h-[calc(100dvh_-_var(--identity-y)_-_12px)] md:rounded-2xl md:pb-4"}>
 <div className={sheetHeaderClass+" flex items-center justify-between gap-2"}><span ref={title} tabIndex={-1} className="text-xs font-medium text-fg-secondary outline-none">Profile</span><button type="button" aria-label="Close profile card" onClick={close} className={iconButton}><X className="size-5" aria-hidden="true"/></button></div>
 {pending&&!card&&<div role="status" className="flex items-center gap-3 py-4"><Skeleton className="size-14 !rounded-full"/><span className="grid gap-2"><Skeleton className="h-4 w-32"/><Skeleton className="h-3 w-20"/></span><span className="sr-only">Loading profile…</span></div>}
 {card&&<div aria-busy={pending} className="grid gap-3">
 <div className="flex items-center gap-3">{card.image&&!card.avatar?<Image unoptimized width={56} height={56} src={card.image} alt="" className="size-14 shrink-0 rounded-full object-cover"/>:<ProfileAvatar style={card.avatar} className="size-14"/>}<div className="min-w-0"><bdi className="block font-semibold wrap-anywhere">{card.name}</bdi>{card.name!=="@"+card.username&&<bdi className="block text-sm text-fg-secondary wrap-anywhere">@{card.username}</bdi>}</div></div>
 {card.blockedByMe&&<p className="text-sm text-fg-secondary">Blocked</p>}{card.status&&<p dir="auto" className="text-sm wrap-anywhere">{card.status}</p>}
 {!!card.sharedProjects&&<p className="flex items-center gap-2 text-xs text-fg-secondary"><FolderOpen className="size-4" aria-hidden="true"/>{card.sharedProjects} shared {card.sharedProjects===1?"project":"projects"}</p>}
 <div className="@container"><div data-profile-card-actions className="flex items-center">
 {(card.profileAccessible||card.self)&&<Link onClick={close} href={card.self?"/profile/view":`/people/${card.username}`} aria-label="View profile" title="View profile" className={action}><UserRound className="size-4 shrink-0" aria-hidden="true"/><span className={word}>View profile</span></Link>}
 {card.canFollow&&<button disabled={pending} type="button" className={`${action} bg-fg-primary/10 disabled:opacity-50`} onClick={()=>change("follow",!card.following)}>{card.following?<UserMinus className="size-4" aria-hidden="true"/>:<UserPlus className="size-4" aria-hidden="true"/>}{card.following?"Unfollow":"Follow"}</button>}
 {messageHref&&<Link onClick={close} prefetch={false} href={messageHref} aria-label="Message" title="Message" className={action}><MessagesSquare className="size-4 shrink-0" aria-hidden="true"/><span className={word}>Message</span></Link>}
 {card.guest&&card.profileAccessible&&!card.self&&!card.canFollow&&<Link onClick={close} prefetch={false} aria-label={`Sign in to follow @${card.username}`} href={"/login?next="+encodeURIComponent("/people/"+card.username)} className={`${action} bg-fg-primary/10`}><UserPlus className="size-4" aria-hidden="true"/>Follow</Link>}
 {(card.canBlock||(card.profileAccessible&&!card.self))&&<button type="button" aria-label="More profile actions" aria-expanded={more} className={`${iconButton} shrink-0`} onClick={()=>setMore(!more)}><Ellipsis className="size-5" aria-hidden="true"/></button>}
 </div></div>
 {more&&<div data-profile-card-more className="grid gap-1">{card.canBlock&&<button disabled={pending} type="button" className={`${iconButton} justify-start`} onClick={async event=>{
  if(card.blockedByMe){await change("block",false);return;}
  const trigger=event.currentTarget,request=generation.current;
  if(await confirm({title:`Block @${card.username}?`,description:"Replies, mentions and invitation acceptance between you will be restricted. Existing follows are removed. You can unblock later.",action:"Block account",destructive:true},trigger)&&generation.current===request)await change("block",true);
 }}><Ban aria-hidden="true" className="size-4"/>{card.blockedByMe?"Unblock":"Block"}</button>}{card.profileAccessible&&!card.self&&<a href={profileReportMailto(card.username)} className={`${iconButton} justify-start`}><Flag aria-hidden="true" className="size-4"/>Report via email</a>}</div>}
 </div>}
 {error&&<StatusLine error className="py-2">{error}</StatusLine>}
 </dialog>}{confirmationDialog}</CardContext.Provider>;
}

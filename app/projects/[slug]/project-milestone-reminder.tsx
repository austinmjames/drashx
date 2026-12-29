"use client";
import {useEffect,useRef,useState} from "react";
import {usePathname,useRouter,useSearchParams} from "next/navigation";
import {Globe,HeartHandshake,Share2,UserPlus} from "lucide-react";
import {ModalDialog} from "@/app/components/modal-dialog";
import {actionButtonClass} from "@/app/components/action-button";
import {StatusLine} from "@/app/components/status-line";
import {saveProjectMilestonePreference} from "@/app/actions/project-milestones";
import type {ProjectMilestone,ProjectMilestoneAction} from "@/lib/project-milestones";

const actionDetails={
 invite:{icon:UserPlus,label:"Invite a collaborator",description:"Work together without sharing your project publicly."},
 publish:{icon:Globe,label:"Review public settings",description:"Let others discover and follow your project. You decide what can be public."},
 support:{icon:HeartHandshake,label:"Add a support link",description:"Give readers an optional way to support your work. DrashX does not collect payments."},
 share:{icon:Share2,label:"Share commentary",description:"Share an approved public insight or an explicitly reviewed link."},
};
const titles={
 support:"Invite support for your work",
 collaborate:"Build your project together",
 share:"Share an insight",
};
const descriptions={
 support:"You have saved 30 or more commentary entries. Readers can support your work at any stage.",
 collaborate:"Your project is taking shape. These optional next steps can help it grow.",
 share:"You have saved 10 or more commentary entries. Choose an insight to share when you are ready.",
};

export function ProjectMilestoneReminder({projectId,slug,milestone,shareHref}:{projectId:number;slug:string;milestone:ProjectMilestone;shareHref:string|null}){
 const path=usePathname(),query=useSearchParams(),router=useRouter(),anchor=useRef<HTMLSpanElement>(null);
 const [open,setOpen]=useState(false),[done,setDone]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const pending=useRef(false),route=useRef({path,query:query.toString()});
 const base="/projects/"+encodeURIComponent(slug);
 const active=path===base&&(!query.toString()||query.toString()==="tab=details");
 useEffect(()=>{route.current={path,query:query.toString()};if(!active)void Promise.resolve().then(()=>setOpen(false));},[path,query,active]);
 useEffect(()=>{
   if(!active||done)return;
   let cancelled=false,timer:ReturnType<typeof setTimeout>;
   const start=Date.now(); let lastActivity=start;
   const activity=()=>{lastActivity=Date.now();};
   document.addEventListener("pointerdown",activity,true);document.addEventListener("keydown",activity,true);
   const safe=()=>!cancelled&&anchor.current?.isConnected&&document.visibilityState==="visible"&&
     !anchor.current.closest("[hidden],[inert]")&&!document.activeElement?.matches("input,textarea,select,[contenteditable]:not([contenteditable=false])")&&
     !Array.from(document.querySelectorAll("dialog[open],[aria-modal=true],[aria-busy=true]")).some(node=>node.getClientRects().length>0&&!node.closest("[hidden],[inert]"))&&Date.now()-lastActivity>=900;
   const check=()=>{if(safe()){setOpen(true);return;}if(!cancelled&&Date.now()-start<15000)timer=setTimeout(check,800);};
   timer=setTimeout(check,1400);
   return()=>{cancelled=true;clearTimeout(timer);document.removeEventListener("pointerdown",activity,true);document.removeEventListener("keydown",activity,true);};
 },[active,done]);
 function navigate(action:ProjectMilestoneAction){
   if(action==="invite"){router.push(base+"?tab=people&openInvite=1#project-invites");return;}
   if(action==="support"){router.push(base+"?tab=settings#project-support-title");return;}
   if(action==="share"&&shareHref){router.push(shareHref);return;}
   if(action==="publish"){
     // Reveal existing review; never submit it. Focus after the modal unmounts.
     requestAnimationFrame(()=>requestAnimationFrame(()=>{
       const disclosure=document.querySelector<HTMLDetailsElement>("#project-publication details");
       if(disclosure){disclosure.open=true;disclosure.scrollIntoView({block:"start"});disclosure.querySelector("summary")?.focus({preventScroll:true});}
     }));
   }
 }
 async function choose(dismiss:boolean,action?:ProjectMilestoneAction){
   if(pending.current)return;
   pending.current=true;setBusy(true);setError(false);
   let saved=false;try{saved=await saveProjectMilestonePreference(projectId,milestone.kind,dismiss);}catch{}
   pending.current=false;setBusy(false);
   if(!saved&&!action){setError(true);return;}
   setOpen(false);setDone(true);
   if(action&&route.current.path===base&&(!route.current.query||route.current.query==="tab=details"))navigate(action);
 }
 return <><span ref={anchor} className="hidden" aria-hidden="true" data-project-milestone-anchor=""/>
 {open&&active&&!done&&<ModalDialog title={titles[milestone.kind]} description={descriptions[milestone.kind]} closeLabel="Close reminder" onClose={()=>error?(setOpen(false),setDone(true)):void choose(false)} busy={busy}
  footer={<><button type="button" className={actionButtonClass("quiet")} disabled={busy} onClick={()=>void choose(true)}>Don’t show again</button><button type="button" className={actionButtonClass("tonal")} disabled={busy} onClick={()=>error?(setOpen(false),setDone(true)):void choose(false)}>Not now</button></>}>
   <div className="mt-3 grid gap-2">
    {milestone.actions.map((action,index)=>{const {icon:Icon,label,description}=actionDetails[action];return <div key={action} className="grid gap-1 rounded-xl bg-md-surface-container p-2">
      <button type="button" disabled={busy} className={actionButtonClass(index===0?"primary":"tonal")+" justify-self-start"} onClick={()=>void choose(true,action)}><Icon aria-hidden="true" className="size-4 shrink-0"/>{label}</button>
      <p className="px-2 text-xs leading-5 text-fg-secondary">{description}</p>
    </div>;})}
   </div>
   {error&&<StatusLine error className="mt-2">Could not save this preference. You can close the reminder for now or retry.</StatusLine>}
 </ModalDialog>}</>;
}

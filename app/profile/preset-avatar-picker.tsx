"use client";

import { Pencil, UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { isCustomAvatar, type AvatarSelection } from "@/lib/avatar-selection";
import {defaultAvatar,avatarBackgrounds} from "@/lib/avatar-options";
import { blankCustomAvatar,hasAvatarSlots,hasAvatarStudio,hasAvatarRedesign, type CustomAvatarRecipe } from "@/lib/custom-avatar";
import { ProfileAvatar } from "@/app/components/profile-avatar";
import { CustomAvatarBuilder } from "./custom-avatar-builder";
import { saveAvatarChoice } from "./actions";
import { useActionConfirmation } from "@/app/components/action-confirmation";
import { showActionToast } from "@/app/components/action-toast";

const compactAction="inline-flex min-h-11 items-center justify-center gap-1 rounded-xl px-2 text-xs font-medium text-md-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring";

/** The avatar is a single public identity choice, not per-audience settings.
 * Old restricted recipes are retained privately and only shared on an explicit
 * Apply. The neutral avatar is always available. */
export function PresetAvatarPicker({initial,publiclyVisible,projectVisible,customAvailable=false,expandedAvailable=false,slotsAvailable=false,studioAvailable=false,redesignAvailable=false,revision}:{initial:AvatarSelection|null;publiclyVisible:boolean;projectVisible:boolean;customAvailable?:boolean;expandedAvailable?:boolean;slotsAvailable?:boolean;studioAvailable?:boolean;redesignAvailable?:boolean;revision:string}){
 const [style,setStyle]=useState<AvatarSelection|null>(publiclyVisible&&projectVisible?initial:null);
 const [builderInitial,setBuilderInitial]=useState<CustomAvatarRecipe|null>(null);
 const [savedRecipe,setSavedRecipe]=useState(!!initial);
 const [pending,setPending]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState(false);
 const lastCustom=useRef<CustomAvatarRecipe|null>(isCustomAvatar(initial)?initial:null);
 const trigger=useRef<HTMLButtonElement>(null),root=useRef<HTMLDivElement>(null),hidden=useRef<HTMLInputElement>(null),inFlight=useRef(false);
 const currentRevision=useRef(revision);
 const {confirm,confirmationDialog}=useActionConfirmation();
 const canEdit=customAvailable&&(redesignAvailable||!(isCustomAvatar(initial)&&hasAvatarRedesign(initial))&&!(isCustomAvatar(style)&&hasAvatarRedesign(style)))&&(studioAvailable||!(isCustomAvatar(initial)&&hasAvatarStudio(initial))&&!(isCustomAvatar(style)&&hasAvatarStudio(style)))&&(slotsAvailable||!(isCustomAvatar(initial)&&hasAvatarSlots(initial))&&!(isCustomAvatar(style)&&hasAvatarSlots(style)))&&(expandedAvailable||!(savedRecipe&&isCustomAvatar(initial)&&initial.version===2)&&!(isCustomAvatar(style)&&style.version===2));
 useEffect(()=>{hidden.current?.dispatchEvent(new Event("dx-select-value-change",{bubbles:true}));},[style]);
 function openBuilder(){setMessage("");const previous=isCustomAvatar(style)?style:lastCustom.current;setBuilderInitial(previous&&(expandedAvailable||previous.version===1)?previous:{...blankCustomAvatar,...(style&&Object.hasOwn(avatarBackgrounds,style.background)?{background:style.background as keyof typeof avatarBackgrounds}:{})});}
 function closeBuilder(){if(inFlight.current)return;setBuilderInitial(null);requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));}
 async function persist(next:AvatarSelection|null){
  if(inFlight.current)return false;
  inFlight.current=true;setPending(true);setMessage("");setError(false);
  try{
   // The server returns the new profile revision so the rest of this editor
   // can retain unsaved fields without overwriting any intervening edit.
   const result=await saveAvatarChoice(next,currentRevision.current);
   if(!result.ok){setMessage(result.message);setError(true);return false;}
   currentRevision.current=result.revision;
   setStyle(next);setSavedRecipe(!!next);if(isCustomAvatar(next))lastCustom.current=next;
   root.current?.dispatchEvent(new CustomEvent("dx-avatar-saved",{bubbles:true,detail:{revision:result.revision,avatar:next}}));
   return true;
  }catch{setMessage("The avatar could not be saved. Your previous avatar is unchanged.");setError(true);return false;}
  finally{inFlight.current=false;setPending(false);}
 }
 async function applyBuilder(recipe:CustomAvatarRecipe){if(await persist(recipe)){setBuilderInitial(null);requestAnimationFrame(()=>{trigger.current?.focus({preventScroll:true});showActionToast("Avatar saved.","success",{durationMs:5000});});}}
 async function resetToDefault(element:HTMLElement){
  if(!savedRecipe)return;
  if(!await confirm({title:"Use default avatar?",description:"A neutral avatar will replace your current avatar on your published profile and in projects.",action:"Use default"},element))return;
  if(await persist(null))requestAnimationFrame(()=>showActionToast("Avatar saved.","success",{durationMs:5000}));
 }
 return <div ref={root} className="grid min-w-0 shrink-0 content-start justify-items-center gap-1">
  {/* Preview-only inputs intentionally lack avatar_present: unrelated Profile
      saves do not write avatar fields or broaden previous visibility. */}
  <input ref={hidden} type="hidden" name="avatar_preview_present" form="profile-editor" value="1"/>
  <input type="hidden" name="avatar_preview_style" form="profile-editor" value={JSON.stringify(style)}/>
  <button ref={trigger} aria-label="Edit avatar" type="button" onClick={openBuilder} disabled={!canEdit||pending}
    className="group relative mt-1 inline-flex min-h-11 min-w-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-focus-ring disabled:cursor-not-allowed">
   <ProfileAvatar style={style??defaultAvatar} className="size-20 text-2xl sm:size-24"/>
   {canEdit&&<span className="absolute bottom-0 end-0 grid size-8 place-items-center rounded-full border-2 border-surface bg-md-primary text-md-on-primary"><Pencil className="size-4" aria-hidden="true"/></span>}
  </button>
  <p className="text-xs font-medium text-fg-secondary">Avatar</p>
  {canEdit&&<button type="button" disabled={pending} onClick={openBuilder} className={compactAction}>{style?"Change":"Create avatar"}</button>}
  {savedRecipe&&<button type="button" disabled={pending} onClick={e=>void resetToDefault(e.currentTarget)} className={compactAction}><UserRound className="size-3.5" aria-hidden="true"/>Default</button>}
  {!canEdit&&<p className="max-w-24 text-center text-xs text-fg-secondary">Editor unavailable</p>}
  {message&&!builderInitial&&<p role={error?"alert":"status"} className={"max-w-28 text-center text-xs wrap-anywhere "+(error?"text-status-error":"text-fg-secondary")}>{message}</p>}
  {builderInitial&&<CustomAvatarBuilder redesign={redesignAvailable} studio={studioAvailable} slots={slotsAvailable} expanded={expandedAvailable} initial={builderInitial} saving={pending} error={error?message:""} onApply={applyBuilder} onDismiss={closeBuilder}/>}
  {confirmationDialog}
 </div>;
}

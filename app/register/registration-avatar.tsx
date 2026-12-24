"use client";

import {useRef,useState} from "react";
import {Pencil,UserRoundPlus} from "lucide-react";
import {ProfileAvatar} from "@/app/components/profile-avatar";
import {CustomAvatarBuilder} from "@/app/profile/custom-avatar-builder";
import {blankExpandedAvatar,type CustomAvatarRecipe} from "@/lib/custom-avatar";
import {defaultAvatar} from "@/lib/avatar-options";

export function RegistrationAvatar({disabled=false,redesign=false}:{disabled?:boolean;redesign?:boolean}){
 const [recipe,setRecipe]=useState<CustomAvatarRecipe|null>(null),[open,setOpen]=useState(false);
 const trigger=useRef<HTMLButtonElement>(null);
 function close(){setOpen(false);requestAnimationFrame(()=>trigger.current?.focus());}
 return <fieldset className="grid min-w-0 gap-2">
  <legend className="text-sm font-medium">Avatar (optional)</legend>
  <div className="flex min-w-0 items-center gap-3">
   <ProfileAvatar style={recipe??defaultAvatar} className="size-14 shrink-0"/>
   <div className="min-w-0 flex-1">
    <button type="button" ref={trigger} disabled={disabled} className="inline-flex min-h-11 items-center gap-2 rounded-full px-2 text-sm font-medium text-md-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring" onClick={()=>setOpen(true)}>{recipe?<Pencil className="size-4" aria-hidden="true"/>:<UserRoundPlus className="size-4" aria-hidden="true"/>}{recipe?"Edit avatar":"Create avatar"}</button>
    <p className="text-xs text-fg-secondary">Skip to use the default or customize it later. Your avatar appears wherever your identity is shown; this does not publish your profile.</p>
   </div>
   {recipe&&<button type="button" disabled={disabled} onClick={()=>{setRecipe(null);trigger.current?.focus();}} className="min-h-11 shrink-0 rounded-full px-2 text-xs font-medium text-fg-secondary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring">Use default</button>}
  </div>
  <input type="hidden" name="registration_avatar" value={recipe?JSON.stringify(recipe):""}/>
  {open&&<CustomAvatarBuilder initial={recipe??blankExpandedAvatar} expanded slots registration redesign={redesign} onDismiss={close} onApply={value=>{setRecipe(value);close();}}/>}
 </fieldset>;
}

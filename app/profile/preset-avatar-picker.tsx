"use client";

import { Brush } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { avatarBackgrounds,avatarForegrounds,avatarIcons,defaultAvatar,parseAvatarStyle,type AvatarStyle } from "@/lib/avatar-options";
import { parseAvatarSelection,isCustomAvatar,type AvatarSelection } from "@/lib/avatar-selection";
import { defaultCustomAvatar,type CustomAvatarRecipe } from "@/lib/custom-avatar";
import { ProfileAvatar } from "@/app/components/profile-avatar";
import { accountControlClass,accountSecondaryButtonClass } from "@/app/components/account-fields";
import { CustomAvatarBuilder } from "./custom-avatar-builder";

const option="inline-flex min-h-11 shrink-0 flex-col items-center justify-center gap-1 rounded-xl border border-border-subtle p-2 text-xs text-fg-secondary aria-pressed:border-md-primary aria-pressed:bg-md-secondary-container aria-pressed:text-fg-primary focus-visible:outline-2 focus-visible:outline-focus-ring";
const row="flex min-w-0 max-w-full gap-2 overflow-x-auto pb-1";
const display=(name:string)=>name.charAt(0).toUpperCase()+name.slice(1);

export function PresetAvatarPicker({initial,publiclyVisible,projectVisible,hasImage,customAvailable=false}:{initial:AvatarSelection|null;publiclyVisible:boolean;projectVisible:boolean;hasImage:boolean;customAvailable?:boolean}){
 const [style,setStyle]=useState<AvatarSelection|null>(initial);
 const [publicAvatar,setPublicAvatar]=useState(publiclyVisible);
 const [projectAvatar,setProjectAvatar]=useState(projectVisible);
 const [builderInitial,setBuilderInitial]=useState<CustomAvatarRecipe|null>(null);
 const lastCustom=useRef<CustomAvatarRecipe|null>(isCustomAvatar(initial)?initial:null);
 const trigger=useRef<HTMLButtonElement>(null);
 const hidden=useRef<HTMLInputElement>(null),letterInput=useRef<HTMLInputElement>(null);
 const custom=isCustomAvatar(style),preset=custom?null:style as AvatarStyle|null;
 useEffect(()=>{letterInput.current?.setCustomValidity(preset?.icon==="letter"&&!parseAvatarStyle(preset)?"Enter one letter.":"");},[preset]);
 useEffect(()=>{hidden.current?.dispatchEvent(new Event("dx-select-value-change",{bubbles:true}));},[style,publicAvatar,projectAvatar]);
 const draft=preset??defaultAvatar;
 const change=(patch:Partial<AvatarStyle>)=>setStyle(previous=>({...(!isCustomAvatar(previous)&&previous?previous:defaultAvatar),...patch}));
 function reset(){setStyle(null);setPublicAvatar(false);setProjectAvatar(false);}
 function openBuilder(){setBuilderInitial(custom?style:lastCustom.current??{...defaultCustomAvatar,background:draft.background});}
 function closeBuilder(){setBuilderInitial(null);requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));}
 function applyBuilder(recipe:CustomAvatarRecipe){lastCustom.current=recipe;setStyle(recipe);closeBuilder();}
 return <fieldset className="grid min-w-0 gap-3 sm:col-span-2">
  <legend className="text-sm font-medium">Avatar</legend>
  <input type="hidden" name="avatar_present" value="1"/>
  <input ref={hidden} type="hidden" name="avatar_style" value={JSON.stringify(style)}/>
  <div className="flex min-w-0 items-center gap-3">
   <ProfileAvatar style={parseAvatarSelection(style)} className="size-16 text-2xl"/>
   <div className="grid min-w-0 flex-1 gap-1"><p className="text-sm font-medium">{custom?"Custom illustrated avatar":style?"Your avatar":"Default profile image"}</p>
    <p className="text-xs text-fg-secondary">{custom?"Your illustrated styling recipe.":"Choose a preset, background and symbol color."}</p></div>
   {style&&<button type="button" className={accountSecondaryButtonClass} onClick={reset}>{hasImage?"Previous image":"Reset"}</button>}
  </div>
  <div className="flex flex-wrap items-center gap-2">
   {customAvailable&&<button ref={trigger} type="button" onClick={openBuilder} className={accountSecondaryButtonClass}><Brush className="size-4" aria-hidden="true"/>{custom?"Edit custom avatar":"Build custom avatar"}</button>}
   {custom&&<button type="button" onClick={()=>setStyle({...defaultAvatar,background:style.background})} className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-medium text-fg-secondary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring">Use a preset</button>}
  </div>
  {!custom&&<>
  <div className="grid min-w-0 gap-1"><span className="text-sm font-medium">Icon or letter</span><div className={row} aria-label="Avatar icon" role="group">
    {avatarIcons.map(icon=><button key={icon} type="button" className={option} aria-pressed={preset?.icon===icon} onClick={()=>change({icon,letter:icon==="letter"?(draft.letter||"A"):null})}><ProfileAvatar style={{...draft,icon,letter:icon==="letter"?"A":null}} className="size-9"/>{display(icon)}</button>)}
  </div></div>
  {preset?.icon==="letter"&&<label className="grid max-w-36 gap-1 text-sm font-medium">Custom letter<input ref={letterInput} name="avatar_letter_visual" value={preset.letter??""} required maxLength={4} className={accountControlClass} onChange={e=>change({letter:e.target.value})} onBlur={e=>change({letter:e.target.value.trim().normalize("NFC")})}/>{!parseAvatarStyle(preset)&&<span className="text-xs text-status-error">Enter one letter.</span>}</label>}
  <div className="grid min-w-0 gap-1"><span className="text-sm font-medium">Background color</span><div className={row} role="group" aria-label="Avatar background">
   {(Object.keys(avatarBackgrounds) as AvatarStyle["background"][]).map(background=><button key={background} type="button" className={option} aria-pressed={preset?.background===background} onClick={()=>change({background})}><ProfileAvatar style={{...draft,background,icon:"user",letter:null}} className="size-9"/>{display(background)}</button>)}
  </div></div>
  <div className="grid min-w-0 gap-1"><span className="text-sm font-medium">Icon or letter color</span><div className={row} role="group" aria-label="Avatar foreground">
   {(Object.keys(avatarForegrounds) as AvatarStyle["foreground"][]).map(foreground=><button key={foreground} type="button" className={option} aria-pressed={preset?.foreground===foreground} onClick={()=>change({foreground})}><ProfileAvatar style={{...draft,foreground,icon:"user",letter:null}} className="size-9"/>{display(foreground)}</button>)}
  </div></div>
  </>}
  {style&&<div className="grid gap-1 text-sm"><label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="show_avatar_public" checked={publicAvatar} onChange={e=>setPublicAvatar(e.target.checked)}/> Show avatar on my public profile</label>
   <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="show_avatar_project" checked={projectAvatar} onChange={e=>setProjectAvatar(e.target.checked)}/> Show avatar to my project collaborators</label></div>}
  {builderInitial&&<CustomAvatarBuilder initial={builderInitial} onApply={applyBuilder} onDismiss={closeBuilder}/>}
 </fieldset>;
}

"use client";

import { Check, ChevronLeft, ChevronRight, Dice5, Glasses, Palette, RotateCcw, Scissors, Smile, UserRound, X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useActionConfirmation } from "@/app/components/action-confirmation";
import { accountButtonClass,accountSecondaryButtonClass } from "@/app/components/account-fields";
import { CustomAvatarArt } from "@/app/components/custom-avatar-art";
import { customAvatarOptions,slottedAvatarOptions,studioAvatarOptions,studioAvatar,hasAvatarStudio,freckleAmounts,freckleIntensities,freckleAmount,freckleIntensity,withFreckleAmount,withFreckleIntensity,slottedAvatar,avatarNeckwearAllowed,customAvatarLabel,defaultCustomAvatar,defaultExpandedAvatar,expandedAvatar,legacyAvatarOptions,avatarOptionValue,avatarOptionAllowed,sanitizeCustomAvatar,lipFullness,withAvatarLipFullness,hasAvatarDetails,randomCustomAvatar,type CustomAvatarRecipe,type CustomAvatarKey } from "@/lib/custom-avatar";

const categories=[
 {key:"basic",label:"Basic",Icon:UserRound,fields:[["presentation","Gender"],["ageAppearance","Age appearance"],["skin","Skin color"],["shirt","Shirt style"],["shirtColor","Shirt color"],["shirtSecondaryColor","Secondary shirt color"]]},
 {key:"face",label:"Face",Icon:Smile,fields:[["faceShape","Face shape"],["expression","Expression"],["eyes","Eye shape"],["eyeColor","Eye color"],["nose","Nose shape"],["mouth","Lips / mouth"],["lipstick","Lipstick"],["lipstickColor","Lipstick color"],["freckles","Freckles"],["mole","Moles"],["eyebrowThickness","Eyebrow thickness"],["eyebrowShape","Eyebrow shape"]]},
 {key:"hair",label:"Hair",Icon:Scissors,fields:[["hair","Hairstyle"],["hairColor","Hair color"],["peyot","Peyot"],["facialHair","Facial hair"],["facialHairColor","Facial hair color"]]},
 {key:"accessories",label:"Accessories",Icon:Glasses,fields:[["glasses","Glasses"],["headwear","Hats & headwear"],["headwearColor","Headwear color"],["accessory","Accessories"],["audio","Audio"],["neckwear","Neckwear"],["badge","Name badge"],["hairAccessory","Hair accessory"],["earrings","Earrings"],["necklace","Necklace"],["jewelryColor","Jewelry color"]]},
 {key:"background",label:"Background",Icon:Palette,fields:[["background","Background color"]]},
] as const;
type Category=(typeof categories)[number]["key"];
const colorTokens:Partial<Record<CustomAvatarKey,string>>={skin:"--portrait-skin",lipstickColor:"--portrait-lipstick",eyeColor:"--portrait-eye",hairColor:"--portrait-hair",facialHairColor:"--portrait-facial",shirtColor:"--portrait-shirt",shirtSecondaryColor:"--portrait-shirt-secondary",headwearColor:"--portrait-hat",jewelryColor:"--portrait-metal",background:"--avatar-fill"};
function relevant(field:CustomAvatarKey,r:CustomAvatarRecipe){
 if(hasAvatarDetails(r)&&r.presentation==="feminine"&&["facialHair","facialHairColor","peyot"].includes(field))return false;
 if(field==="lipstick"||field==="lipstickColor")return hasAvatarDetails(r)&&r.presentation!=="masculine"&&(field==="lipstick"||r.lipstick!=="none");
 if(field==="facialHairColor")return r.facialHair!=="none";
 if(field==="headwearColor")return r.headwear!=="none";
 if(field==="eyeColor")return r.eyes!=="happy";
 if(field==="jewelryColor")return r.earrings!=="none"||r.necklace!=="none";
 return true;
}
const equal=(a:CustomAvatarRecipe,b:CustomAvatarRecipe)=>(Object.keys(studioAvatarOptions) as CustomAvatarKey[]).every(key=>avatarOptionValue(a,key)===avatarOptionValue(b,key));
function ColorChip({recipe:r,field}:{recipe:CustomAvatarRecipe;field:CustomAvatarKey}){
 const token=colorTokens[field];
 if(!token)return null;
 return <span aria-hidden="true" data-avatar-background={r.background} data-avatar-foreground="navy" data-skin={r.skin}
  data-hair-color={r.hairColor} data-facial-color={r.facialHairColor} data-eye-color={r.eyeColor}
  data-lipstick-color={hasAvatarDetails(r)?r.lipstickColor:undefined} data-shirt-color={r.shirtColor} data-shirt-secondary-color={hasAvatarStudio(r)?r.shirtSecondaryColor:undefined} data-headwear-color={r.headwearColor} data-jewelry-color={r.jewelryColor}
  className="dx-profile-avatar dx-custom-avatar inline-flex size-8 items-center justify-center rounded-full border border-border-control"
  style={{background:field==="hairColor"&&r.hairColor.startsWith("black-")?"linear-gradient(135deg,var(--portrait-hair) 0 50%,var(--portrait-hair-accent) 50% 100%)":`var(${token})`}}/>;
}
/** Scroll controls navigate the visible options, never change the selected recipe. */
function AvatarOptionRow({id,label,children,description}:{id:string;label:string;children:ReactNode;description?:ReactNode}){
 const row=useRef<HTMLDivElement>(null);
 const [edges,setEdges]=useState({previous:false,next:false});
 const measure=useCallback(()=>{
  const el=row.current;
  if(!el)return;
  const first=el.firstElementChild,last=el.lastElementChild;
  if(!first||!last)return;
  const bounds=el.getBoundingClientRect(),start=first.getBoundingClientRect(),end=last.getBoundingClientRect();
  const rtl=getComputedStyle(el).direction==="rtl";
  const previous=rtl?start.right>bounds.right+2:start.left<bounds.left-2;
  const next=rtl?end.left<bounds.left-2:end.right>bounds.right+2;
  setEdges(old=>old.previous===previous&&old.next===next?old:{previous,next});
 },[]);
 useEffect(()=>{
  const el=row.current;
  if(!el)return;
  const observer=new ResizeObserver(measure);
  observer.observe(el);
  Array.from(el.children).forEach(child=>observer.observe(child));
  return()=>observer.disconnect();
 },[children,measure]);
 function move(forward:boolean){
  const el=row.current;
  if(!el||!(forward?edges.next:edges.previous))return;
  const rtl=getComputedStyle(el).direction==="rtl";
  el.scrollBy({left:(forward!==rtl?1:-1)*Math.max(96,el.clientWidth-24),behavior:"auto"});
 }
 return <div className="grid min-w-0 gap-1">
  <div className="flex min-w-0 items-center justify-between gap-1">
   <h3 id={id+"-label"} className="text-sm font-medium">{label}</h3>
   {(edges.previous||edges.next)&&<div className="flex shrink-0 items-center">
    <button type="button" aria-label={"Previous "+label+" options"} title={"Previous "+label+" options"} aria-controls={id} aria-disabled={!edges.previous} onClick={()=>move(false)} className="grid size-11 place-items-center rounded-full text-fg-secondary hover:bg-md-surface-high aria-disabled:opacity-40 aria-disabled:hover:bg-transparent focus-visible:outline-2 focus-visible:outline-focus-ring"><ChevronLeft aria-hidden="true" className="size-5 rtl:-scale-x-100"/></button>
    <button type="button" aria-label={"Next "+label+" options"} title={"Next "+label+" options"} aria-controls={id} aria-disabled={!edges.next} onClick={()=>move(true)} className="grid size-11 place-items-center rounded-full text-fg-secondary hover:bg-md-surface-high aria-disabled:opacity-40 aria-disabled:hover:bg-transparent focus-visible:outline-2 focus-visible:outline-focus-ring"><ChevronRight aria-hidden="true" className="size-5 rtl:-scale-x-100"/></button>
   </div>}
  </div>
  {description}
  <div ref={row} id={id} role="group" aria-labelledby={id+"-label"} onScroll={measure} className="dx-scroll flex min-w-0 snap-x snap-proximity gap-2 overflow-x-auto pb-1">{children}</div>
 </div>;
}
function AvatarOptionTile({field,value,choice,active,saving,onSelect}:{field:CustomAvatarKey;value:string;choice:CustomAvatarRecipe;active:boolean;saving:boolean;onSelect:()=>void}){
 return <button type="button" aria-pressed={active} disabled={saving} onClick={onSelect}
  className="relative inline-flex min-h-11 w-24 shrink-0 snap-start flex-col items-center justify-center gap-1 rounded-xl border border-border-subtle p-2 text-center text-xs leading-tight text-fg-secondary aria-pressed:border-md-primary aria-pressed:bg-md-secondary-container aria-pressed:text-fg-primary focus-visible:-outline-offset-2 focus-visible:outline-2 focus-visible:outline-focus-ring">
  {colorTokens[field]?<ColorChip recipe={choice} field={field}/>:<CustomAvatarArt recipe={choice} className="size-12"/>}
  <span className="wrap-anywhere">{field==="badge"?(value==="name-badge"?"On":"Off"):customAvatarLabel(value,field)}</span>
  {active&&<span className="absolute end-1 top-1 grid size-4 place-items-center rounded-full bg-md-primary text-md-on-primary"><Check className="size-3" aria-hidden="true"/></span>}
 </button>;
}
export function CustomAvatarBuilder({initial,onApply,onDismiss,saving=false,error="",expanded=false,slots=false,studio=false,registration=false}:{initial:CustomAvatarRecipe;onApply:(recipe:CustomAvatarRecipe)=>void|Promise<void>;onDismiss:()=>void;saving?:boolean;error?:string;expanded?:boolean;slots?:boolean;studio?:boolean;registration?:boolean}){
 studio=studio&&!registration;
 const start=sanitizeCustomAvatar(studio?studioAvatar(initial):slots?slottedAvatar(initial):expanded?expandedAvatar(initial):initial);
 const [recipe,setRecipe]=useState(start);
 const options:Partial<Record<CustomAvatarKey,readonly string[]>>=studio?studioAvatarOptions:slots?slottedAvatarOptions:expanded?customAvatarOptions:legacyAvatarOptions;
 const [category,setCategory]=useState<Category>("basic");
 const dialog=useRef<HTMLDialogElement>(null),tabs=useRef<Array<HTMLButtonElement|null>>([]),panel=useRef<HTMLDivElement>(null);
 const id=useId(),title=useRef<HTMLHeadingElement>(null);
 const selected=categories.findIndex(c=>c.key===category);
 const dirty=!equal(recipe,start);
 const {confirm,confirmationDialog}=useActionConfirmation();
 useEffect(()=>{const el=dialog.current;if(el&&!el.open)el.showModal();title.current?.focus({preventScroll:true});return()=>{if(el?.open)el.close();};},[]);
 useEffect(()=>{panel.current?.scrollTo({top:0});tabs.current[selected]?.scrollIntoView({block:"nearest",inline:"nearest"});},[selected]);
 async function dismiss(trigger?:HTMLElement|null){
  if(saving)return;
  if(dirty&&!await confirm({title:"Discard avatar changes?",description:registration?"Your unsaved avatar adjustments will be lost. Your registration selection remains unchanged.":"Your unsaved avatar adjustments will be lost. Your current profile avatar remains unchanged.",action:"Discard changes",destructive:true},trigger))return;
  dialog.current?.close();onDismiss();
 }
 function apply(){if(!saving)void onApply(sanitizeCustomAvatar(recipe));}
 function keyNav(event:KeyboardEvent<HTMLButtonElement>,index:number){
  const rtl=getComputedStyle(event.currentTarget).direction==="rtl";
  const delta=event.key==="ArrowRight"?(rtl?-1:1):event.key==="ArrowLeft"?(rtl?1:-1):0;
  const next=event.key==="Home"?0:event.key==="End"?categories.length-1:delta?(index+delta+categories.length)%categories.length:-1;
  if(next<0)return;event.preventDefault();setCategory(categories[next].key);tabs.current[next]?.focus();
 }
 return <dialog ref={dialog} aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`}
   className="fixed inset-0 m-auto max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] max-w-2xl overflow-hidden rounded-3xl bg-md-dialog p-0 text-fg-primary shadow-xl backdrop:bg-scrim/45"
   onCancel={event=>{event.preventDefault();event.stopPropagation();void dismiss();}} onClick={event=>{if(event.target===event.currentTarget){const r=event.currentTarget.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)void dismiss();}}}>
  <div className="flex max-h-[calc(100dvh-1rem)] min-w-0 flex-col [@media(max-height:360px)]:overflow-y-auto">
   <header className="flex shrink-0 items-center justify-between gap-2 px-3 py-2 sm:px-4">
    <div className="min-w-0"><h2 ref={title} tabIndex={-1} id={`${id}-title`} className="text-lg font-semibold outline-none">Custom avatar builder</h2><p id={`${id}-description`} className="text-xs text-fg-secondary"><span className="[@media(max-height:650px)]:hidden">Gender only changes styling. Incompatible clothes reset; other hidden choices stay saved. Your avatar appears wherever your identity is shown.</span><span className="hidden [@media(max-height:650px)]:inline">Avatar only. Incompatible clothes reset; other choices stay saved. Your avatar is public.</span></p></div>
    <button type="button" disabled={saving} aria-label="Close custom avatar builder" onClick={event=>void dismiss(event.currentTarget)} className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><X aria-hidden="true" className="size-5"/></button>
   </header>
   <section data-avatar-sticky-preview className="grid shrink-0 justify-items-center gap-1 border-t border-border-subtle bg-md-surface-container px-3 py-2 [@media(max-height:650px)]:flex [@media(max-height:650px)]:items-center [@media(max-height:650px)]:justify-center [@media(max-height:650px)]:gap-3 [@media(max-height:650px)]:py-1">
    <div aria-label="Live avatar preview" role="img" data-avatar-preview-stage className="grid aspect-[4/3] w-full max-w-[min(16rem,44dvh)] place-items-center rounded-2xl bg-md-dialog [@media(max-height:650px)]:max-w-[min(8rem,23dvh)] [@media(max-height:360px)]:max-w-[4rem]"><CustomAvatarArt recipe={recipe} className="size-[clamp(5rem,20dvh,9rem)] [@media(max-height:650px)]:size-[clamp(2.5rem,13dvh,5rem)] [@media(max-height:360px)]:size-10"/></div>
    <div className="flex flex-wrap justify-center gap-1">
     <button type="button" disabled={saving} aria-label="Randomize" title="Randomize" onClick={()=>setRecipe(previous=>randomCustomAvatar(previous))} className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-md-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><Dice5 className="size-4" aria-hidden="true"/><span className="[@media(max-height:650px)]:hidden">Randomize</span></button>
     <button type="button" disabled={saving} aria-label="Reset" title="Reset" onClick={()=>setRecipe(studio?studioAvatar(defaultExpandedAvatar):slots?slottedAvatar(defaultExpandedAvatar):expanded?defaultExpandedAvatar:defaultCustomAvatar)} className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-fg-secondary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><RotateCcw className="size-4" aria-hidden="true"/><span className="[@media(max-height:650px)]:hidden">Reset</span></button>
    </div>
   </section>
   <div role="tablist" aria-label="Avatar categories" className="dx-scroll flex shrink-0 gap-1 overflow-x-auto border-y border-border-subtle bg-md-dialog px-2 py-1">
    {categories.map(({key,label,Icon},index)=><button key={key} ref={el=>{tabs.current[index]=el;}} type="button" role="tab" id={`${id}-${key}-tab`} aria-controls={`${id}-${key}-panel`} aria-selected={selected===index} tabIndex={selected===index?0:-1}
     onClick={()=>setCategory(key)} onKeyDown={e=>keyNav(e,index)} className="flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm font-medium text-fg-secondary aria-selected:bg-md-secondary-container aria-selected:text-fg-primary focus-visible:outline-2 focus-visible:outline-focus-ring"><Icon className="size-4" aria-hidden="true"/>{label}</button>)}
   </div>
   <div ref={panel} data-avatar-options-scroll className="dx-scroll min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 sm:px-4 [@media(max-height:360px)]:min-h-36 [@media(max-height:650px)]:py-2">
    {categories.map(group=><section key={group.key} hidden={group.key!==category} role="tabpanel" id={`${id}-${group.key}-panel`} aria-labelledby={`${id}-${group.key}-tab`} className={group.key===category?"grid min-w-0 gap-3":undefined}>
     {group.key===category&&group.fields.filter(([field])=>field in options&&(!slots||field!=="accessory")&&relevant(field,recipe)).map(([field,label])=><div key={field} className="grid min-w-0 gap-1">
      <AvatarOptionRow id={`${id}-${field}`} label={field==="mouth"&&expanded?"Lip fullness":label} description={<>
      {field==="shirt"&&expanded&&<p className="text-xs text-fg-secondary">Clothes are styling choices, never inferred from your religion. Unspecified shows every style.</p>}
      {field==="expression"&&<p className="text-xs text-fg-secondary">An expression changes the overall look; your feature choices stay saved.</p>}
      {field==="neckwear"&&slots&&(!avatarNeckwearAllowed(recipe,"necktie")||!avatarNeckwearAllowed(recipe,"bow-tie"))&&<p className="text-xs text-fg-secondary">This garment covers the neck. Incompatible choices are hidden until you select a different garment.</p>}
      {field==="headwear"&&<p className="text-xs text-fg-secondary">Choose headwear for the selected appearance. Unspecified shows every style.</p>}
      </>}>
       {(slots&&field==="freckles"?freckleAmounts:options[field]??[]).filter(value=>avatarOptionAllowed(field,value,recipe.presentation)).filter(value=>!studio||field!=="expression"||["smile","straight-face","smirk","open-smile",avatarOptionValue(recipe,"expression")].includes(value)).filter(value=>!slots||field!=="neckwear"||avatarNeckwearAllowed(recipe,value)).filter(value=>!expanded||field!=="mouth"||["neutral","full","thin"].includes(value)).filter(value=>expanded||((legacyAvatarOptions as Partial<Record<CustomAvatarKey,readonly string[]>>)[field]?.includes(value))).map(value=>{
        const choice=sanitizeCustomAvatar(slots&&field==="freckles"?withFreckleAmount(recipe,value):expanded&&field==="mouth"?withAvatarLipFullness(recipe,value as "neutral"|"full"|"thin"):{...recipe,[field]:value} as CustomAvatarRecipe),active=(slots&&field==="freckles"?freckleAmount(avatarOptionValue(recipe,field)??"none"):expanded&&field==="mouth"?lipFullness(recipe.mouth):avatarOptionValue(recipe,field))===value;
        return <AvatarOptionTile key={value} field={field} value={value} choice={choice} active={active} saving={saving} onSelect={()=>setRecipe(choice)}/>;
       })}
      </AvatarOptionRow>
      {slots&&field==="freckles"&&avatarOptionValue(recipe,field)!=="none"&&<>
       {freckleAmount(avatarOptionValue(recipe,field)??"none")===undefined&&<p className="text-xs text-fg-secondary">Your earlier freckles stay unchanged until you choose an amount or intensity.</p>}
       <h4 id={`${id}-freckle-intensity`} className="text-sm font-medium">Freckle intensity</h4>
       <div role="group" aria-labelledby={`${id}-freckle-intensity`} className="flex gap-2">
        {freckleIntensities.map(value=><button key={value} type="button" disabled={saving} aria-pressed={freckleIntensity(avatarOptionValue(recipe,field)??"none")===value} onClick={()=>setRecipe(previous=>withFreckleIntensity(previous,value))} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border-subtle px-3 text-sm aria-pressed:border-md-primary aria-pressed:bg-md-secondary-container focus-visible:outline-2 focus-visible:outline-focus-ring"><CustomAvatarArt recipe={withFreckleIntensity(recipe,value)} className="size-10"/>{customAvatarLabel(value)}</button>)}
       </div>
      </>}
     </div>)}
    </section>)}
   </div>
   <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border-subtle bg-md-dialog p-3 [@media(max-height:650px)]:gap-1 [@media(max-height:650px)]:px-3 [@media(max-height:650px)]:py-2">
    {error&&<p role="alert" className="basis-full text-xs text-status-error">{error}</p>}<p className="basis-full text-xs text-fg-secondary">{registration?"Saved only when you register.":"Apply to save your public avatar."}</p>
    <button type="button" disabled={saving} onClick={event=>void dismiss(event.currentTarget)} className={accountSecondaryButtonClass+" [@media(max-height:650px)]:min-h-11"}>Cancel</button>
    <button type="button" disabled={saving} aria-busy={saving} onClick={apply} className={accountButtonClass+" [@media(max-height:650px)]:min-h-11 [@media(max-height:650px)]:px-4"}>{saving?"Saving…":registration?"Use avatar":"Apply & save avatar"}</button>
   </footer>
  </div>
  {confirmationDialog}
 </dialog>;
}

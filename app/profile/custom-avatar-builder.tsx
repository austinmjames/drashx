"use client";

import { Check, ChevronLeft, ChevronRight, Shuffle, Ellipsis, Undo2, Redo2, RotateCcw, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useCarouselEdges } from "@/app/components/use-carousel-edges";
import { useActionConfirmation } from "@/app/components/action-confirmation";
import { GeminiAvatarArt, GeminiAvatarOptionArt } from "@/app/components/gemini-avatar-art";
import { customAvatarOptions,slottedAvatarOptions,studioAvatarOptions,studioAvatar,hasAvatarStudio,freckleAmounts,freckleIntensities,freckleAmount,freckleIntensity,withFreckleAmount,withFreckleIntensity,slottedAvatar,avatarNeckwearAllowed,customAvatarLabel,blankCustomAvatar,blankExpandedAvatar,expandedAvatar,legacyAvatarOptions,avatarOptionValue,avatarOptionAllowed,sanitizeCustomAvatar,lipFullness,withAvatarLipFullness,hasAvatarDetails,randomCustomAvatar,type CustomAvatarRecipe,type CustomAvatarKey } from "@/lib/custom-avatar";

const categories=[
 {key:"background",label:"Background",fields:[["background","Background color"]]},
 {key:"face",label:"Face",fields:[["presentation","Gender"],["faceShape","Face shape"],["ageAppearance","Age appearance"],["skin","Skin color"],["expression","Expression"],["nose","Nose shape"],["mouth","Lips / mouth"],["lipstick","Lipstick"],["lipstickColor","Lipstick color"],["freckles","Freckles"],["mole","Moles"]]},
 {key:"hair",label:"Hair",fields:[["hair","Hairstyle"],["peyot","Peyot"]]},
 {key:"color",label:"Color",fields:[["hairColor","Hair color"],["facialHairColor","Facial hair color"]]},
 {key:"facialHair",label:"Facial Hair",fields:[["facialHair","Facial hair"]]},
 {key:"eyes",label:"Eyes",fields:[["eyes","Eye shape"],["eyeColor","Eye color"],["eyebrowThickness","Eyebrow thickness"],["eyebrowShape","Eyebrow shape"]]},
 {key:"glasses",label:"Glasses",fields:[["glasses","Glasses"]]},
 {key:"hats",label:"Hats",fields:[["headwear","Hats & headwear"],["headwearColor","Headwear color"]]},
 {key:"outfits",label:"Outfits",fields:[["shirt","Shirt style"],["shirtColor","Shirt color"],["shirtSecondaryColor","Secondary shirt color"]]},
 {key:"extras",label:"Extras",fields:[["accessory","Accessories"],["audio","Audio"],["neckwear","Neckwear"],["badge","Name badge"],["hairAccessory","Hair accessory"],["earrings","Earrings"],["necklace","Necklace"],["jewelryColor","Jewelry color"]]},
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
function AvatarOptionRow({id,label,children,description,selectedLabel}:{id:string;label:string;children:ReactNode;description?:ReactNode;selectedLabel?:string}){
 const {trackRef:row,previousRef,nextRef,edges,measure,move}=useCarouselEdges(children);
 return <div className="grid min-w-0 gap-1">
  <div className="flex min-w-0 items-center justify-between gap-1">
   <div className="min-w-0"><h3 id={id+"-label"} className="text-xs font-semibold uppercase tracking-wide text-fg-secondary">{label}</h3>{selectedLabel&&<p className="truncate text-xs font-medium text-fg-primary">{selectedLabel}</p>}</div>
   {(edges.previous||edges.next)&&<div className="grid shrink-0 grid-cols-[2.75rem_2.75rem] items-center">
    {edges.previous&&<button ref={previousRef} type="button" aria-label={"Previous "+label+" options"} title={"Previous "+label+" options"} aria-controls={id} onClick={()=>move(false)} className="col-start-1 grid size-11 place-items-center rounded-full text-fg-secondary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><ChevronLeft aria-hidden="true" className="size-5 rtl:-scale-x-100"/></button>}
    {edges.next&&<button ref={nextRef} type="button" aria-label={"Next "+label+" options"} title={"Next "+label+" options"} aria-controls={id} onClick={()=>move(true)} className="col-start-2 grid size-11 place-items-center rounded-full text-fg-secondary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><ChevronRight aria-hidden="true" className="size-5 rtl:-scale-x-100"/></button>}
   </div>}
  </div>
  {description}
  <div ref={row} id={id} role="group" aria-labelledby={id+"-label"} onScroll={measure} className="dx-scroll flex min-w-0 snap-x snap-proximity gap-2 overflow-x-auto pb-1">{children}</div>
 </div>;
}
function AvatarOptionTile({field,value,choice,active,saving,onSelect}:{field:CustomAvatarKey;value:string;choice:CustomAvatarRecipe;active:boolean;saving:boolean;onSelect:()=>void}){
 const text=field==="badge"?(value==="name-badge"?"On":"Off"):customAvatarLabel(value,field);
 const textual=field==="presentation"||field==="badge"||field==="lipstick";
 return <button type="button" title={text} aria-label={text} aria-pressed={active} disabled={saving} onClick={onSelect}
  className="relative grid size-[4.75rem] shrink-0 snap-start last:snap-end place-items-center rounded-2xl border border-border-subtle bg-surface p-1.5 text-center text-xs font-medium leading-tight text-fg-secondary aria-pressed:border-md-primary aria-pressed:bg-md-secondary-container aria-pressed:text-fg-primary focus-visible:-outline-offset-2 focus-visible:outline-2 focus-visible:outline-focus-ring">
  {textual?<span className="wrap-anywhere">{text}</span>:field==="jewelryColor"?<ColorChip recipe={choice} field={field}/>:<GeminiAvatarOptionArt recipe={choice} field={field} value={value}/>}
  {active&&<span className="absolute end-1 top-1 grid size-4 place-items-center rounded-full bg-md-primary text-md-on-primary"><Check className="size-3" aria-hidden="true"/></span>}
 </button>;
}
export function CustomAvatarBuilder({initial,onApply,onDismiss,saving=false,error="",expanded=false,slots=false,studio=false,registration=false}:{initial:CustomAvatarRecipe;onApply:(recipe:CustomAvatarRecipe)=>void|Promise<void>;onDismiss:()=>void;saving?:boolean;error?:string;expanded?:boolean;slots?:boolean;studio?:boolean;registration?:boolean}){
 studio=studio&&!registration;
 const start=sanitizeCustomAvatar(studio?studioAvatar(initial):slots?slottedAvatar(initial):expanded?expandedAvatar(initial):initial);
 const [timeline,setTimeline]=useState({history:[start],index:0});
 const recipe=timeline.history[timeline.index];
 function setRecipe(next:CustomAvatarRecipe|((previous:CustomAvatarRecipe)=>CustomAvatarRecipe)){
  setTimeline(previous=>{const before=previous.history[previous.index],value=typeof next==="function"?next(before):next;if(equal(before,value))return previous;const history=[...previous.history.slice(0,previous.index+1),value].slice(-40);return {history,index:history.length-1};});
 }
 function undo(){setTimeline(previous=>({...previous,index:Math.max(0,previous.index-1)}));}
 function redo(){setTimeline(previous=>({...previous,index:Math.min(previous.history.length-1,previous.index+1)}));}
 const [ring,setRing]=useState<"site"|"light"|"sepia"|"dark">("site");
 const cycleRing=()=>setRing(previous=>previous==="site"?"light":previous==="light"?"sepia":previous==="sepia"?"dark":"site");
 const more=useRef<HTMLDetailsElement>(null);
 const reset=()=>{more.current?.removeAttribute("open");setRecipe(studio?studioAvatar(blankExpandedAvatar):slots?slottedAvatar(blankExpandedAvatar):expanded?blankExpandedAvatar:blankCustomAvatar);};
 const options:Partial<Record<CustomAvatarKey,readonly string[]>>=studio?studioAvatarOptions:slots?slottedAvatarOptions:expanded?customAvatarOptions:legacyAvatarOptions;
 const [category,setCategory]=useState<Category>("hair");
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
   onCancel={event=>{event.preventDefault();event.stopPropagation();if(more.current?.open){more.current.open=false;more.current.querySelector("summary")?.focus();return;}void dismiss();}} onClick={event=>{if(more.current?.open&&!more.current.contains(event.target as Node))more.current.open=false;if(event.target===event.currentTarget){const r=event.currentTarget.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)void dismiss();}}}>
  <div className="flex max-h-[calc(100dvh-1rem)] min-w-0 flex-col [@media(max-height:360px)]:overflow-y-auto">
   <header className="flex shrink-0 items-center justify-between gap-2 px-3 py-1 sm:px-4">
    <div className="min-w-0"><h2 ref={title} tabIndex={-1} id={`${id}-title`} className="text-base font-semibold outline-none">Custom avatar builder</h2><p id={`${id}-description`} className="text-xs text-fg-secondary">Your avatar is public. Gender changes appearance only.</p></div>
    <button type="button" disabled={saving} aria-label="Cancel" title="Close custom avatar builder" onClick={event=>void dismiss(event.currentTarget)} className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><X aria-hidden="true" className="size-5"/></button>
   </header>
   <section data-avatar-sticky-preview className="relative mx-2 grid shrink-0 place-items-center rounded-2xl border border-border-subtle bg-md-surface-container sm:mx-3" data-preview-ring={ring}
     style={ring==="light"?{background:"linear-gradient(150deg,#f3f6fb,#eaf0fa)"}:ring==="sepia"?{background:"linear-gradient(150deg,#faf3e6,#f1e4cd)"}:ring==="dark"?{background:"linear-gradient(150deg,#25354a,#101b2c)"}:undefined}>
    <div data-avatar-preview-stage aria-label="Live avatar preview" role="img" className="relative grid aspect-[4/3] w-full max-w-[min(32rem,55dvh)] place-items-center py-12 [@media(max-height:420px)]:max-w-[min(14rem,40dvh)] [@media(max-height:420px)]:pt-12 [@media(max-height:420px)]:pb-1">
      <div className="rounded-full border-4 border-surface bg-surface p-1 shadow-[0_0_0_3px_var(--border-subtle),0_10px_28px_rgba(15,23,42,0.12)]"><GeminiAvatarArt recipe={recipe} className="size-[clamp(4.75rem,23dvh,14rem)] [@media(max-height:420px)]:size-12"/></div>
    </div>
    <div className="absolute start-2 top-2 z-20 flex items-center gap-1">
     <button type="button" disabled={saving||timeline.index===0} aria-label="Undo" title="Undo" onClick={undo} className="grid size-11 place-items-center rounded-full border border-border-subtle bg-surface text-fg-primary shadow-sm hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-40"><Undo2 className="size-4" aria-hidden="true"/></button>
     <button type="button" disabled={saving||timeline.index===timeline.history.length-1} aria-label="Redo" title="Redo" onClick={redo} className="grid size-11 place-items-center rounded-full border border-border-subtle bg-surface text-fg-primary shadow-sm hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-40"><Redo2 className="size-4" aria-hidden="true"/></button>
     <button type="button" disabled={saving} aria-label="Randomize" title="Randomize" onClick={()=>setRecipe(previous=>randomCustomAvatar(previous))} className="grid size-11 place-items-center rounded-full border border-border-subtle bg-surface text-md-primary shadow-sm hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><Shuffle className="size-4" aria-hidden="true"/></button>
    </div>
    <div className="absolute end-2 top-2 z-20 flex items-center gap-1">
     <button type="button" aria-label={"Switch preview backdrop (current: "+ring+")"} title={"Backdrop: "+ring} onClick={cycleRing} className="hidden size-11 place-items-center rounded-full border border-border-subtle bg-surface shadow-sm focus-visible:outline-2 focus-visible:outline-focus-ring [@media(min-width:375px)]:grid"><span className="size-4 rounded-full border border-border-control" style={{background:ring==="dark"?"#1e293b":ring==="sepia"?"#efe3ce":ring==="light"?"#fff":"var(--surface)"}}/></button>
     <button type="button" disabled={saving} aria-busy={saving} aria-label={registration?"Use avatar":"Apply & save avatar"} onClick={apply} className="inline-flex min-h-11 items-center rounded-full bg-md-primary px-3 text-xs font-semibold text-md-on-primary shadow-sm hover:bg-md-primary-hover focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-60">{saving?"Saving…":registration?"Use":"Save"}</button>
     <details ref={more} className="relative">
      <summary aria-label="More options" className="grid size-11 cursor-pointer list-none place-items-center rounded-full border border-border-subtle bg-surface text-fg-primary shadow-sm hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden"><Ellipsis className="size-5" aria-hidden="true"/></summary>
      <div className="absolute end-0 top-12 z-40 grid w-48 rounded-2xl border border-border-subtle bg-md-dialog p-1 text-sm shadow-xl">
       <button type="button" disabled={saving} aria-label="Reset" onClick={reset} className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-start hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><RotateCcw className="size-4" aria-hidden="true"/>Default (Blank)</button>
       <button type="button" onClick={cycleRing} className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-start hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring">Backdrop: {ring}</button>
      </div>
     </details>
    </div>
    {error&&<p role="alert" className="absolute bottom-1 start-2 end-2 rounded bg-md-dialog p-1 text-xs text-status-error">{error}</p>}
   </section>
   <div role="tablist" aria-label="Avatar categories" className="dx-scroll mx-2 mt-2 flex shrink-0 gap-1.5 overflow-x-auto rounded-2xl border border-border-subtle bg-surface px-2 py-1 sm:mx-3">
    {categories.map(({key,label},index)=><button key={key} ref={el=>{tabs.current[index]=el;}} type="button" role="tab" id={`${id}-${key}-tab`} aria-controls={`${id}-${key}-panel`} aria-selected={selected===index} tabIndex={selected===index?0:-1}
     onClick={()=>setCategory(key)} onKeyDown={e=>keyNav(e,index)} className="flex min-h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-full bg-md-surface-container px-3.5 text-xs font-semibold text-fg-secondary aria-selected:bg-md-primary aria-selected:text-md-on-primary focus-visible:outline-2 focus-visible:outline-focus-ring">{label}</button>)}
   </div>
   <div ref={panel} data-avatar-options-scroll className="dx-scroll min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 sm:px-4 [@media(max-height:360px)]:min-h-36 [@media(max-height:650px)]:py-2">
    {categories.map(group=><section key={group.key} hidden={group.key!==category} role="tabpanel" id={`${id}-${group.key}-panel`} aria-labelledby={`${id}-${group.key}-tab`} className={group.key===category?"grid min-w-0 gap-3":undefined}>
     {group.key===category&&group.fields.filter(([field])=>field in options&&(!slots||field!=="accessory")&&relevant(field,recipe)).map(([field,label])=><div key={field} className="grid min-w-0 gap-1">
      <AvatarOptionRow id={`${id}-${field}`} label={field==="mouth"&&expanded?"Lip fullness":label} selectedLabel={customAvatarLabel(avatarOptionValue(recipe,field)??"none",field)} description={<>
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
        {freckleIntensities.map(value=><button key={value} type="button" disabled={saving} aria-pressed={freckleIntensity(avatarOptionValue(recipe,field)??"none")===value} onClick={()=>setRecipe(previous=>withFreckleIntensity(previous,value))} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border-subtle px-3 text-sm aria-pressed:border-md-primary aria-pressed:bg-md-secondary-container focus-visible:outline-2 focus-visible:outline-focus-ring"><GeminiAvatarOptionArt recipe={withFreckleIntensity(recipe,value)} field="freckles" value={value} className="size-10"/>{customAvatarLabel(value)}</button>)}
       </div>
      </>}
     </div>)}
    </section>)}
   </div>
  </div>
  {confirmationDialog}
 </dialog>;
}

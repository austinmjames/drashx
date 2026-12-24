"use client";
import { useId, useState } from "react";

type Visibility = "private" | "link" | "public";

/** One visibility choice, preserving the existing, independently authorized
 * unlisted and discoverable states; never broaden visibility on render. */
export function ProfileVisibilityControl({published,discoverable,canDiscover}:{published:boolean;discoverable:boolean;canDiscover:boolean}){
  const [mode,setMode]=useState<Visibility>(published?(discoverable&&canDiscover?"public":"link"):"private");
  const id=useId();
  const modes:{value:Visibility;label:string;accessible:string}[]=[
    {value:"private",label:"Private",accessible:"Private"},
    {value:"link",label:canDiscover?"Link only":"Public",accessible:canDiscover?"Public by link only":"Public"},
    ...(canDiscover?[{value:"public" as const,label:"Public",accessible:"Public and searchable"}]:[]),
  ];
  return <fieldset className="grid min-w-0 gap-1.5">
    <legend className="text-sm font-medium">Profile visibility</legend>
    <div className={"grid min-w-0 gap-1 rounded-xl bg-surface p-1 "+(canDiscover?"grid-cols-3":"grid-cols-2")}>
      {modes.map(item=><label key={item.value} className="relative min-w-0">
        <input type="radio" name="profile_visibility_mode" value={item.value} aria-label={item.accessible} aria-describedby={id} checked={mode===item.value} onChange={()=>setMode(item.value)} className="peer sr-only"/>
        <span className="flex min-h-11 min-w-0 cursor-pointer items-center justify-center rounded-lg px-1 py-1 text-center text-xs font-medium text-fg-secondary hover:bg-md-surface-high peer-checked:bg-md-secondary-container peer-checked:text-md-on-secondary-container peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus-ring">{item.label}</span>
      </label>)}
    </div>
    <p id={id} className="text-xs font-normal text-fg-secondary">
      {mode==="private"?"Only you can see your profile.":mode==="link"?(canDiscover?"Anyone with the link can view it; it won’t appear in search.":"Anyone with the link can view your selected public details."):"Anyone can find and view your selected public details."} Save to apply.
    </p>
    {mode!=="private"&&<input type="hidden" name="published" value="1"/>}
    {mode==="public"&&canDiscover&&<input type="hidden" name="search_discoverable" value="1"/>}
  </fieldset>;
}

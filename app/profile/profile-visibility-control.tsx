"use client";
import { segmentClass, segmentTrackClass } from "@/app/components/segment-class";
import { useId, useState, type ReactNode } from "react";

type Visibility = "private" | "link" | "public";

/** One visibility choice, preserving the existing, independently authorized
 * unlisted and discoverable states; never broaden visibility on render. `children` are choices that only matter once
 * others can see the profile. While it is private they are hidden but stay in the form, so nothing chosen is lost. */
export function ProfileVisibilityControl({published,discoverable,canDiscover,children}:{published:boolean;discoverable:boolean;canDiscover:boolean;children?:ReactNode}){
  const [mode,setMode]=useState<Visibility>(published?(discoverable&&canDiscover?"public":"link"):"private");
  const id=useId();
  // "link" is the stored name for Unlisted. Without search, nothing here may say Public.
  const modes:{value:Visibility;label:string}[]=[
    {value:"private",label:"Private"},
    {value:"link",label:"Unlisted"},
    ...(canDiscover?[{value:"public" as const,label:"Public"}]:[]),
  ];
  return <><fieldset className="grid min-w-0 gap-1.5">
    <legend className="text-sm font-medium">Profile visibility</legend>
    <div className={segmentTrackClass+" grid "+(canDiscover?"grid-cols-3":"grid-cols-2")}>
      {modes.map(item=><label key={item.value} className="relative grid min-w-0">
        <input type="radio" name="profile_visibility_mode" value={item.value} aria-describedby={id} checked={mode===item.value} onChange={()=>setMode(item.value)} className="peer sr-only"/>
        <span className={segmentClass}>{item.label}</span>
      </label>)}
    </div>
    <p id={id} className="text-xs font-normal text-fg-secondary">
      {mode==="private"?"Only you can see your profile.":mode==="link"?"Anyone with the link can view it. It won’t appear in search.":"Anyone can find and view your selected public details."}
    </p>
    {mode!=="private"&&<input type="hidden" name="published" value="1"/>}
    {mode==="public"&&canDiscover&&<input type="hidden" name="search_discoverable" value="1"/>}
  </fieldset>
  <div data-public-details hidden={mode==="private"} className="grid min-w-0 gap-1">{children}</div></>;
}

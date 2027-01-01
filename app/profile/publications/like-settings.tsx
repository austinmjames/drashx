"use client";

import {useRef,useState} from "react";
import {saveWorkLikePreferences} from "@/app/actions/work-likes";
import {showActionToast} from "@/app/components/action-toast";
import {Switch} from "@/app/components/switch";
import type {WorkLikePreferences} from "@/lib/work-likes";

/** Whether readers see like totals (#271). Each switch saves by itself. */
export function LikeSettings({initial}:{initial:WorkLikePreferences}){
 const [value,setValue]=useState(initial),busy=useRef(false);
 async function change(next:WorkLikePreferences){
  if(busy.current)return;
  busy.current=true;const before=value;setValue(next);
  let saved:WorkLikePreferences|null=null;
  try{saved=await saveWorkLikePreferences(next.works,next.profile);}catch{/* Same as a refusal. */}
  setValue(saved??before);busy.current=false;
  if(!saved)showActionToast("Setting not saved. Try again.","error");
 }
 return <section aria-labelledby="like-settings" className="grid min-w-0 gap-1 rounded-2xl bg-md-surface-container p-4">
  <h2 id="like-settings" className="text-lg font-semibold">Likes</h2><p className="text-sm text-fg-secondary">You always see your own totals. Nobody sees who liked a work.</p>
  <Switch grouped label="Show likes on works under my name" checked={value.works} onChange={works=>void change({...value,works})}/>
  <Switch grouped label="Show total on my profile" checked={value.profile} onChange={profile=>void change({...value,profile})}/>
 </section>;
}

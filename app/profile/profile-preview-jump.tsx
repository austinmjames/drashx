"use client";
import type {ReactNode} from "react";

/** Scroll within the existing form. Never perform a hash route transition or submit. */
export function ProfilePreviewJump({className,children}:{className?:string;children:ReactNode}){
 return <button type="button" className={className} onClick={()=>{
   const preview=document.getElementById("profile-preview");if(!preview)return;
   preview.scrollIntoView({block:"start",behavior:"auto"});
 }}>{children}</button>;
}

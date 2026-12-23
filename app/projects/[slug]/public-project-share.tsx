"use client";
import { useState } from "react";
import { Copy,Share2 } from "lucide-react";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
export function PublicProjectShare({url,title}:{url:string;title:string}){
 const [message,setMessage]=useState("");
 async function copy(){try{await navigator.clipboard.writeText(url);setMessage("Public link copied.");}catch{setMessage("Select and copy the public link above.");}}
 async function share(){if(typeof navigator.share==="function")try{await navigator.share({title,url});return;}catch(error){if(error instanceof Error&&error.name==="AbortError")return;}await copy();}
 return <div className="grid min-w-0 gap-2"><a className="text-sm text-md-primary underline wrap-anywhere" href={url} target="_blank" rel="noopener noreferrer">{url}</a>
  <div className="flex flex-wrap gap-2"><button type="button" className={accountSecondaryButtonClass} onClick={()=>void copy()}><Copy className="size-4" aria-hidden="true"/>Copy link</button><button type="button" className={accountSecondaryButtonClass} onClick={()=>void share()}><Share2 className="size-4" aria-hidden="true"/>Share</button></div>
  <p role="status" className="text-xs text-fg-secondary">{message}</p>
 </div>;
}

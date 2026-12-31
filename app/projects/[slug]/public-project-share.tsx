"use client";
import { useState, type ReactNode } from "react";
import { Copy,Share2 } from "lucide-react";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
import { StatusLine } from "@/app/components/status-line";
import { showActionToast } from "@/app/components/action-toast";
/** `children`: further actions on the public page, kept in the same row. The address itself appears only when it could not be copied. */
export function PublicProjectShare({url,title,children}:{url:string;title:string;children?:ReactNode}){
 const [failed,setFailed]=useState(false);
 async function copy(){try{await navigator.clipboard.writeText(url);setFailed(false);showActionToast("Public link copied.");}catch{setFailed(true);}}
 async function share(){if(typeof navigator.share==="function")try{await navigator.share({title,url});return;}catch(error){if(error instanceof Error&&error.name==="AbortError")return;}await copy();}
 return <div className="grid min-w-0 gap-2">
  <div className="flex flex-wrap gap-2"><button type="button" className={accountSecondaryButtonClass} onClick={()=>void copy()}><Copy className="size-4" aria-hidden="true"/>Copy link</button><button type="button" className={accountSecondaryButtonClass} onClick={()=>void share()}><Share2 className="size-4" aria-hidden="true"/>Share</button>{children}</div>
  {failed&&<StatusLine error>Select and copy the public link: <a className="text-md-primary underline wrap-anywhere" href={url} target="_blank" rel="noopener noreferrer">{url}</a></StatusLine>}
 </div>;
}

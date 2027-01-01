"use client";
import { ButtonProgress } from "@/app/components/button-progress";
import {useState} from "react";
import { Download } from "lucide-react";
import { actionButtonClass } from "./action-button";
import {StatusNotice} from "./status-notice";
export function SectionExportButton({href,label}:{href:string;label:string}){
 const [busy,setBusy]=useState(false),[error,setError]=useState<string|null>(null);
 async function download(){
  if(busy)return;setBusy(true);setError(null);
  try{
   const response=await fetch(href,{cache:"no-store",method:/[?&]section=/.test(href)?"GET":"POST"});
   if(!response.ok||!response.headers.get("content-type")?.includes("application/pdf")){
    let message="The PDF could not be built. Try again.";
    try{const data=await response.json();if(typeof data?.error==="string")message=data.error;}catch{/* unexpected response */}
    setError(message);return;
   }
   const url=URL.createObjectURL(await response.blob()),link=document.createElement("a");
   link.href=url;link.download=response.headers.get("content-disposition")?.match(/filename="([a-z0-9-]+\.pdf)"/i)?.[1]??"section-export.pdf";
   document.body.append(link);link.click();link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch{setError("The PDF could not be downloaded. Try again.");}finally{setBusy(false);}
 }
 return <div className="grid gap-2"><button type="button" data-section-export={href} disabled={busy} aria-busy={busy} onClick={()=>void download()} className={actionButtonClass("primary")+" w-fit"}><ButtonProgress pending={busy}><Download aria-hidden="true" className="size-4"/>{label}</ButtonProgress></button>{error&&<StatusNotice tone="error">{error}</StatusNotice>}</div>;
}

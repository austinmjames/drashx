"use client";
import {useEffect,useRef} from "react";
import {resumeCommunityIntent} from "@/app/actions/community-intent";
import {accountSecondaryButtonClass} from "@/app/components/account-fields";
export function ResumeCommunityIntent({nonce,project}:{nonce:string;project:string}){
 const form=useRef<HTMLFormElement>(null),started=useRef(false);
 useEffect(()=>{if(!started.current){started.current=true;form.current?.requestSubmit();}},[]);
 return <main className="mx-auto grid max-w-md gap-3 p-6" role="status"><p>Returning to the project…</p><form ref={form} action={resumeCommunityIntent.bind(null,nonce,project)}><button className={accountSecondaryButtonClass} type="submit">Continue to project</button></form></main>;
}

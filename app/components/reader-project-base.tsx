"use client";
import {useEffect,useState,useTransition} from "react";
import {useRouter} from "next/navigation";
import {SelectMenu} from "./select-menu";
import {StatusLine} from "./status-line";
import {chooseReaderProjectBase,getReaderProjectBase,type ReaderProjectBase} from "./reader-project-base-actions";
import type {ProjectTranslationBase} from "@/lib/project-translation-base";

export function ReaderProjectBaseSelector({project}:{project:string}){
  const router=useRouter();
  const [base,setBase]=useState<ReaderProjectBase|null>(null);
  const [notice,setNotice]=useState<string|null>(null);
  const [pending,startTransition]=useTransition();
  useEffect(()=>{
    let active=true;setBase(null);setNotice(null);
    getReaderProjectBase(project).then(result=>{if(active)setBase(result);}).catch(()=>{});
    return ()=>{active=false;};
  },[project]);
  if(!base)return null;
  const choose=(edition:ProjectTranslationBase)=>{
    if(edition===base.edition||pending)return;
    setNotice(null);
    startTransition(async()=>{
      try{
        const result=await chooseReaderProjectBase(project,edition);
        if(result==="saved"){setBase(old=>old?{...old,edition}:old);router.refresh();}
        else if(result==="locked"){setBase(null);router.refresh();}
        else setNotice("The base translation could not be changed. Your project is unchanged.");
      }catch{
        setNotice("The base translation could not be changed. Reopen Reader options to check.");
      }
    });
  };
  return <fieldset className="mb-4 min-w-0">
    <legend className="mb-2 text-sm font-semibold">Project base translation</legend>
    <SelectMenu<ProjectTranslationBase> fullWidth label="Base translation" value={base.edition} options={base.options} disabled={pending} onChange={choose}/>
    <p className="mt-1 text-[13px] leading-[1.5] text-fg-secondary">Shared by project members; locks after the first saved translation edit.</p>
    {pending&&<StatusLine className="mt-1">Saving translation…</StatusLine>}
    {notice&&<StatusLine error className="mt-1">{notice}</StatusLine>}
  </fieldset>;
}

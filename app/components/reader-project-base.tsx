"use client";
import {useEffect,useLayoutEffect,useRef,useState,useTransition} from "react";
import {useRouter} from "next/navigation";
import {SelectMenu} from "./select-menu";
import {StatusLine} from "./status-line";
import {chooseReaderProjectBase,getReaderProjectBase,type ReaderProjectBase} from "./reader-project-base-actions";
import type {ProjectTranslationBase} from "@/lib/project-translation-base";

export function ReaderProjectBaseSelector({project}:{project:string}){
  // A project change must discard the previous selector, notice and pending
  // save together, before React can paint controls for a different project.
  return <ProjectBaseFields key={project} project={project}/>;
}

function ProjectBaseFields({project}:{project:string}){
  const router=useRouter();
  const mounted=useRef(false);
  const [base,setBase]=useState<ReaderProjectBase|null>(null);
  const [notice,setNotice]=useState<string|null>(null);
  const [pending,startTransition]=useTransition();
  useLayoutEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;};},[]);
  useEffect(()=>{
    let active=true;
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
        if(!mounted.current)return;
        if(result==="saved"){setBase(old=>old?{...old,edition}:old);router.refresh();}
        else if(result==="locked"){setBase(null);router.refresh();}
        else setNotice("The base translation could not be changed. Your project is unchanged.");
      }catch{
        if(mounted.current)setNotice("The base translation could not be changed. Reopen Reader options to check.");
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

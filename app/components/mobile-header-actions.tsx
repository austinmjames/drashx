"use client";

import { BookOpen, ChevronRight, Ellipsis, SlidersHorizontal, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, type MouseEvent } from "react";
import {useSectionDisplayOptions} from "./reader-display-options";
import { readerLocation, type ChapterIndex } from "@/lib/reader-navigation";

export type MobileHeaderAction = "books"|"reader"|"projects";
export const MOBILE_HEADER_ACTION = "drashx-mobile-header-action";
/** The same controls drive the mobile overflow and the existing desktop triggers. */
export function restoreHeaderControlFocus(preferred:HTMLElement|null){
  const target=preferred?.getClientRects().length?preferred:document.querySelector<HTMLElement>("[data-mobile-header-overflow]");
  target?.focus({preventScroll:true});
}

export function MobileHeaderActions({chapters}: {chapters: ChapterIndex}){
  const pathname=usePathname()??"";
  const dialog=useRef<HTMLDialogElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const heading=useRef<HTMLHeadingElement>(null);
  const id=useId();
  const [opened,setOpened]=useState(false);
  const section=useSectionDisplayOptions(pathname);
  const location=readerLocation(pathname);
  const hasChapterReader=!!location && chapters[location.book.slug]?.includes(location.chapter);
  const reader=opened&&(!!location||!!section);
  useEffect(()=>{dialog.current?.close();},[pathname]);
  useEffect(()=>{const wide=matchMedia("(min-width:768px)");const resize=()=>{if(wide.matches)dialog.current?.close();};wide.addEventListener("change",resize);return()=>wide.removeEventListener("change",resize);},[]);
  function close(){dialog.current?.close();setOpened(false);trigger.current?.focus({preventScroll:true});}
  function choose(event:MouseEvent<HTMLButtonElement>){const action=event.currentTarget.dataset.headerAction;if(action!=="books"&&action!=="reader"&&action!=="projects")return;close();window.dispatchEvent(new CustomEvent<MobileHeaderAction>(MOBILE_HEADER_ACTION,{detail:action}));}
  const actions=[{action:"books" as const,label:"Browse books",icon:BookOpen},...(reader?[{action:"reader" as const,label:"Reader options",icon:SlidersHorizontal}]:[])];
  if(hasChapterReader && opened)setOpened(false);
  if(hasChapterReader)return null;
  return <>
    <button type="button" ref={trigger} data-mobile-header-overflow aria-label="Page options" aria-haspopup="dialog" aria-expanded={opened} aria-controls={id} className="inline-flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring md:hidden" onClick={()=>{setOpened(true);dialog.current?.showModal();heading.current?.focus({preventScroll:true});}}><Ellipsis className="size-5" aria-hidden="true"/></button>
    <dialog ref={dialog} id={id} aria-labelledby={`${id}-title`} className="fixed inset-x-0 top-auto bottom-0 m-0 mx-auto w-full max-w-lg overflow-auto rounded-t-3xl bg-md-dialog p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-fg-primary shadow-lg backdrop:bg-scrim/45" onClose={()=>setOpened(false)} onCancel={e=>{e.preventDefault();close();}} onClick={e=>{if(e.target===e.currentTarget){const rect=e.currentTarget.getBoundingClientRect();if(e.clientY<rect.top||e.clientX<rect.left||e.clientX>rect.right)close();}}}>
      <div className="flex items-center justify-between gap-2 px-2"><h2 ref={heading} tabIndex={-1} id={`${id}-title`} className="text-lg font-semibold outline-none">{reader?"Reader tools":"Page options"}</h2><button type="button" aria-label="Close page options" className="grid size-11 place-items-center rounded-full hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring" onClick={close}><X className="size-5" aria-hidden="true"/></button></div>
      {opened&&actions.map(({action,label,icon:Icon})=><button key={action} type="button" className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-start text-sm hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring" data-header-action={action} onClick={choose}><Icon className="size-5 shrink-0" aria-hidden="true"/><span className="flex-1">{label}</span><ChevronRight className="size-4 shrink-0 text-fg-secondary rtl:rotate-180" aria-hidden="true"/></button>)}
    </dialog>
  </>;
}

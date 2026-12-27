"use client";

import Image from "next/image";
import {BookOpen, ChevronLeft, ChevronRight, ExternalLink} from "lucide-react";
import {useState} from "react";

const PATH = "/marketing/dxt-genesis";
const PREVIEW = [
  { kind:"front", label:"Front cover" },
  { kind:"spread", label:"Creation · Genesis 1:1–4", pages:[6,7] },
  { kind:"spread", label:"Abraham · Genesis 12:1–17", pages:[56,57] },
  { kind:"spread", label:"Jacob · Genesis 32:24–32", pages:[136,137] },
  { kind:"back", label:"Back cover" },
] as const;

const imagePath = (page: number) => `${PATH}/pages/${String(page).padStart(3,"0")}.webp`;

function Cover({back}:{back:boolean}){
  return <div className="relative flex aspect-[7/10] min-h-0 w-full flex-col bg-[#24272b] px-[11%] py-[11%] text-white">
    <div className="pointer-events-none absolute inset-[5%] rounded-[2px] border border-white/25" aria-hidden="true"/>
    {back ? <>
      <p className="text-center text-[clamp(.65rem,2vw,.8rem)] font-semibold uppercase tracking-[.18em] text-white/85">Your work. Your book.</p>
      <div className="my-auto space-y-3 text-center">
        <p className="font-display text-[clamp(1.35rem,4vw,2.15rem)] font-semibold">From study to print.</p>
        <div className="mx-auto h-px w-12 bg-white/50" aria-hidden="true"/>
        <p className="text-[clamp(.75rem,2.5vw,.95rem)] leading-relaxed text-white/90">Bring together Scripture, your insights, collaborative commentary and translation footnotes in a book worth sharing.</p>
        <p className="text-[clamp(.7rem,2vw,.85rem)] leading-relaxed text-white/75">A sample of what you can create with DrashX.</p>
      </div>
      <p className="text-center text-[clamp(.65rem,2vw,.8rem)] tracking-wide text-white/80">DRASHX.COM</p>
    </> : <>
      <div className="pt-[12%] text-center">
        <p className="font-display text-balance text-[clamp(1.8rem,5vw,3.1rem)] font-semibold leading-[1.04] tracking-[-.045em]">Your Commentary</p>
        <div className="mx-auto my-5 h-px w-12 bg-white/50" aria-hidden="true"/>
        <p className="text-[clamp(.75rem,2vw,1rem)] tracking-wide text-white/85">A book worth sharing.</p>
      </div>
      <Image unoptimized src="/brand/dx-light.svg" alt="DrashX" width={1024} height={700} className="mx-auto mt-auto mb-[8%] h-auto w-[20%] max-w-[5rem]"/>
    </>}
  </div>;
}

export function MarketingStudyBook() {
  const [position,setPosition]=useState(2);
  const [side,setSide]=useState<"english"|"hebrew">("english");
  const item=PREVIEW[position];
  const spread=item.kind==="spread";
  const go=(index:number)=>{setPosition(Math.max(0,Math.min(PREVIEW.length-1,index)));setSide("english");};
  return <figure className="mx-auto w-full max-w-[56rem]" aria-label="Interactive Genesis Study Edition sample">
    <div className="relative px-3 pb-7 pt-5 sm:px-8 sm:pb-9 sm:pt-7">
      <div className={`relative mx-auto flex w-full items-stretch overflow-hidden rounded-[0.35rem] border-[3px] border-[#3c3c40] bg-white shadow-[0_14px_24px_-9px_rgba(0,0,0,.32),0_3px_0_1px_#c4c4c4,0_6px_0_1px_#a7a7a7,0_9px_0_1px_#777] ${spread?"max-w-[21rem] sm:max-w-[48rem]":"max-w-[21rem]"}`}
        onKeyDown={event=>{if(event.key==="ArrowLeft"||event.key==="ArrowRight"){event.preventDefault();go(position+(event.key==="ArrowLeft"?-1:1));}}}
        tabIndex={0} aria-label="Book preview; use left or right arrow to turn">
        {spread ? item.pages.map((page,index)=><div key={page} className={`relative min-w-0 flex-1 bg-white ${(index===0&&side==="english")||(index===1&&side==="hebrew")?"block":"hidden sm:block"}`}>
          <Image unoptimized src={imagePath(page)} alt={`Genesis Study Edition, ${index===0?"English":"Hebrew"} page of ${item.label.toLowerCase()}`} width={700} height={1000} className="block aspect-[7/10] h-auto w-full object-contain" loading="lazy"/>
          <span className={`pointer-events-none absolute inset-y-0 hidden w-[6%] sm:block ${index===0?"right-0 bg-gradient-to-l from-black/20 to-transparent":"left-0 bg-gradient-to-r from-black/15 to-transparent"}`} aria-hidden="true"/>
        </div>) : <Cover back={item.kind==="back"}/>}
      </div>
      {spread&&<div className="mt-6 flex justify-center gap-2 sm:hidden" aria-label="Choose side of spread">
        {(["english","hebrew"] as const).map(lang=><button key={lang} type="button" aria-pressed={side===lang} onClick={()=>setSide(lang)} className={`min-h-10 rounded-full border border-border-subtle px-4 text-xs font-semibold capitalize ${side===lang?"bg-md-surface-container text-fg-primary":"text-fg-secondary"}`}>{lang}</button>)}
      </div>}
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3 text-fg-primary">
        <button type="button" onClick={()=>go(position-1)} disabled={position===0} aria-label="Previous book preview"
          className="grid size-11 shrink-0 place-items-center rounded-full border border-border-subtle bg-surface text-fg-primary shadow-sm hover:bg-md-surface-container disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-focus-ring"><ChevronLeft size={20}/></button>
        <p role="status" aria-live="polite" className="max-w-[min(55vw,18rem)] min-w-0 text-center text-sm font-medium">{item.label} · {position+1} of {PREVIEW.length}</p>
        <button type="button" onClick={()=>go(position+1)} disabled={position===PREVIEW.length-1} aria-label="Next book preview"
          className="grid size-11 shrink-0 place-items-center rounded-full border border-border-subtle bg-surface text-fg-primary shadow-sm hover:bg-md-surface-container disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-focus-ring"><ChevronRight size={20}/></button>
      </div>
      <div className="mt-2 flex justify-center" aria-label="Choose preview position">
        {PREVIEW.map((stop,index)=><button key={stop.label} type="button" onClick={()=>go(index)} aria-label={stop.label} aria-pressed={position===index}
          className="grid size-11 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-focus-ring"><span aria-hidden="true" className={`size-2.5 rounded-full border border-fg-secondary ${position===index?"bg-fg-primary":"bg-transparent"}`}/></button>)}
      </div>
    </div>
    <figcaption className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-center text-xs leading-5 text-fg-secondary">
      <span>Genesis · A DrashX Study Edition · Sample cover and interior</span>
      <a href={`${PATH}/genesis-study-edition.pdf`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1 font-semibold underline underline-offset-4"><BookOpen className="size-4"/> Open full 211-page PDF <ExternalLink className="size-3"/></a>
      <span className="basis-full">DXT 2026 · Hebrew text: <a className="underline" href="https://github.com/openscriptures/morphhb">Open Scriptures Hebrew Bible</a> (<a className="underline" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>), adapted for continuous reading. Sample commentary is draft editorial material.</span>
    </figcaption>
  </figure>;
}

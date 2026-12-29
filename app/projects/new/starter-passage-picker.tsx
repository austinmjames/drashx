"use client";
import {useEffect,useState,useRef} from "react";
import {BookOpen,ChevronRight,ChevronLeft,X} from "lucide-react";
import {ModalDialog} from "@/app/components/modal-dialog";
import {actionButtonClass} from "@/app/components/action-button";
import {SearchField} from "@/app/components/search-field";
import {starterChoices,starterLabel,type StarterBook} from "@/lib/starter-passage";
import {useFormStatus} from "react-dom";

const row="flex min-h-11 w-full min-w-0 items-center gap-2 rounded-xl px-3 py-2 text-start text-sm hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-50";
export function StarterPassagePicker({books}:{books:StarterBook[]}){
 const [selection,setSelection]=useState<{book:StarterBook;chapter:number}|null>(null);
 const [open,setOpen]=useState(false),[query,setQuery]=useState(""),[chapterBook,setChapterBook]=useState<StarterBook|null>(null);
 const {pending}=useFormStatus(),search=useRef<HTMLInputElement>(null),chapterHeading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{if(chapterBook)chapterHeading.current?.focus({preventScroll:true})},[chapterBook]);
 const choices=starterChoices(books,query);
 const close=()=>{setOpen(false);setQuery("");setChapterBook(null)};
 function select(book:StarterBook,chapter:number){setSelection({book,chapter});close();}
 function choose(book:StarterBook,chapter?:number){
  if(chapter!==undefined)select(book,chapter);
  else if(book.chapters.length===1)select(book,book.chapters[0]);
  else setChapterBook(book);
 }
 return <div className="grid min-w-0 gap-1">
  <span className="text-sm font-medium">Starting chapter (optional)</span>
  <p className="text-sm text-fg-secondary">Start with one chapter. You can add more anytime.</p>
  {selection&&<><input type="hidden" name="book" value={selection.book.slug}/><input type="hidden" name="chapter" value={selection.chapter}/></>}
  <div className="flex min-w-0 items-center gap-1">
   <button type="button" disabled={pending} className={row+" flex-1 border border-border-control bg-surface"} onClick={()=>setOpen(true)} aria-haspopup="dialog">
    <BookOpen aria-hidden="true" className="size-5 shrink-0 text-fg-secondary"/>
    <span className="min-w-0 flex-1 wrap-anywhere">{selection?starterLabel(selection.book,selection.chapter):"Choose a chapter"}</span>
    <ChevronRight className="size-4 shrink-0 text-fg-secondary rtl:rotate-180" aria-hidden="true"/>
   </button>
   {selection&&<button type="button" className={actionButtonClass("quiet",true)} aria-label="Clear starting chapter" title="Clear starting chapter" disabled={pending} onClick={()=>setSelection(null)}><X className="size-5" aria-hidden="true"/></button>}
  </div>
  {open&&<ModalDialog sheet title="Choose a starting chapter" onClose={close} closeLabel="Close chapter picker">
   {chapterBook?<div className="grid min-w-0 gap-2">
    <button type="button" onClick={()=>{setChapterBook(null);requestAnimationFrame(()=>search.current?.focus({preventScroll:true}));}} className={row}><ChevronLeft aria-hidden="true" className="size-4 shrink-0 rtl:rotate-180"/> Back to books</button>
    <h3 ref={chapterHeading} tabIndex={-1} className="px-2 font-semibold wrap-anywhere outline-none">{chapterBook.title}</h3>
    <div aria-label="Chapters" className="grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-1">
      {chapterBook.chapters.map(chapter=><button type="button" className={actionButtonClass("tonal",true)} key={chapter} aria-label={"Chapter "+chapter} onClick={()=>select(chapterBook,chapter)}>{chapter}</button>)}
    </div>
   </div>:<div className="grid min-w-0 gap-2">
    <SearchField ref={search} label="Find a book or chapter" placeholder="e.g. Job 1" maxLength={120} live value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();close();}else if(e.key==="Enter"){e.preventDefault();if(choices.length===1)choose(choices[0].book,choices[0].chapter);}}}/>
    {choices.length===0?<p role="status" className="px-2 py-3 text-sm text-fg-secondary">No matching chapter. Try a book name or another chapter number.</p>:
     <ul aria-label="Books and chapters" className="divide-y divide-border-subtle">{choices.map(({book,chapter})=><li key={book.slug+":"+(chapter??"book")}>
      <button type="button" className={row} onClick={()=>choose(book,chapter)}>
       <span className="min-w-0 flex-1 wrap-anywhere">{chapter===undefined?book.title:starterLabel(book,chapter)}</span><ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-secondary rtl:rotate-180"/>
      </button>
     </li>)}</ul>}
   </div>}
  </ModalDialog>}
 </div>
}

"use client";
import { ButtonProgress } from "@/app/components/button-progress";
import { useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { type ManagerScope } from "@/lib/article-manager";
import { actionButtonClass } from "@/app/components/action-button";
import { ModalDialog } from "@/app/components/modal-dialog";
import { SelectMenu } from "@/app/components/select-menu";
import { showActionToast } from "@/app/components/action-toast";
import { StatusNotice } from "@/app/components/status-notice";
import { relocateManagedArticle } from "./actions";

type Book={slug:string;title:string;chapters:number[]};
type Portion={id:number;title:string};
export type ArticleLocationSettings={initial:{scope:ManagerScope;book:string;chapter:number;section:number|null};books:Book[];portions:Portion[]};
export function ArticleLocation({slug,id,initial,books,portions,onClose}:ArticleLocationSettings&{slug:string;id:number;onClose:()=>void}){
  const router=useRouter(),[pending,start]=useTransition(),[error,setError]=useState("");
  const [scope,setScope]=useState(initial.scope),[book,setBook]=useState(initial.book||books[0]?.slug||"");
  const available=books.find(item=>item.slug===book)?.chapters??[];
  const [chapter,setChapter]=useState(initial.chapter||available[0]||1);
  const [section,setSection]=useState(initial.section===null?"":String(initial.section));
  const running=useRef(false);
  const changed=scope!==initial.scope ||
    ((scope==="book"||scope==="chapter")&&book!==initial.book) ||
    (scope==="chapter"&&chapter!==initial.chapter) ||
    (scope==="parashah"&&section!==String(initial.section??""));
  const valid=!(scope==="parashah"&&!section)&&!(scope==="chapter"&&!available.includes(chapter))&&
    (!(scope==="book"||scope==="chapter")||books.some(item=>item.slug===book));
  function save(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(pending||running.current||!changed||!valid)return;
    running.current=true;
    const input=new FormData(event.currentTarget);setError("");
    start(async()=>{try{const result=await relocateManagedArticle(slug,id,input);
      if(result.error){setError(result.error);return;}
      if(result.href){onClose();router.replace(result.href);router.refresh();showActionToast("Article location updated.");}
      else setError("The article could not be moved. Try again.");
    }catch{setError("The article could not be moved. Try again.");}finally{running.current=false;}});
  }
  return <ModalDialog sheet title="Change article location" closeLabel="Close article location" busy={pending} onClose={()=>{if(!pending&&!running.current)onClose();}}>
    <form className="grid min-w-0 gap-3 py-2" onSubmit={save}>
      <fieldset disabled={pending} className="grid min-w-0 gap-3">
        <div className="grid min-w-0 gap-1 text-sm"><span>Type</span>
          <SelectMenu name="scope" label="Type" fullWidth value={scope} disabled={pending} onChange={setScope}
            options={[{value:"project",label:"Project"},{value:"book",label:"Book"},{value:"chapter",label:"Chapter"},{value:"parashah",label:"Portion"}]}/>
        </div>
        {(scope==="book"||scope==="chapter")&&<div className="grid min-w-0 gap-1 text-sm"><span>Book</span>
          <SelectMenu name="book" label="Book" fullWidth value={book} disabled={pending} options={books.map(b=>({value:b.slug,label:b.title}))}
            onChange={value=>{setBook(value);setChapter(books.find(b=>b.slug===value)?.chapters[0]??1);}}/>
        </div>}
        {scope==="chapter"&&<div className="grid min-w-0 gap-1 text-sm"><span>Chapter</span>
          <SelectMenu name="chapter" label="Chapter" fullWidth value={String(chapter)} disabled={pending}
            options={available.map(n=>({value:String(n),label:String(n)}))} onChange={value=>setChapter(Number(value))}/>
        </div>}
        {scope==="parashah"&&<div className="grid min-w-0 gap-1 text-sm"><span>Portion</span>
          <SelectMenu name="section" label="Portion" fullWidth value={section} placeholder="Choose a portion" disabled={pending}
            options={[{value:"",label:"Choose a portion"},...portions.map(p=>({value:String(p.id),label:p.title}))]} onChange={setSection}/>
        </div>}
        <button type="submit" aria-busy={pending||undefined} disabled={pending||!changed||!valid} className={`${actionButtonClass("primary")} w-fit`}><ButtonProgress pending={pending}><Check aria-hidden="true" className="size-4"/> Move article</ButtonProgress></button>
      </fieldset>
      {error&&<StatusNotice tone="error">{error}</StatusNotice>}
    </form>
  </ModalDialog>;
}

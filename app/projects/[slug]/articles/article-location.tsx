"use client";
import { ButtonProgress } from "@/app/components/button-progress";
import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { MapPin, ChevronDown, Check } from "lucide-react";
import { type ManagerScope } from "@/lib/article-manager";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
import { SelectMenu } from "@/app/components/select-menu";
import { showActionToast } from "@/app/components/action-toast";
import { StatusNotice } from "@/app/components/status-notice";
import { relocateManagedArticle } from "./actions";

type Book={slug:string;title:string;chapters:number[]};
type Portion={id:number;title:string};
export function ArticleLocation({slug,id,initial,books,portions}:{slug:string;id:number;initial:{scope:ManagerScope;book:string;chapter:number;section:number|null};books:Book[];portions:Portion[]}){
  const router=useRouter(),[pending,start]=useTransition(),[error,setError]=useState("");
  const [scope,setScope]=useState(initial.scope),[book,setBook]=useState(initial.book||books[0]?.slug||"");
  const available=books.find(item=>item.slug===book)?.chapters??[];
  const [chapter,setChapter]=useState(initial.chapter||available[0]||1);
  const [section,setSection]=useState(initial.section===null?"":String(initial.section));
  function save(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(pending)return;
    const input=new FormData(event.currentTarget);setError("");
    start(async()=>{try{const result=await relocateManagedArticle(slug,id,input);
      if(result.error){setError(result.error);return;}
      if(result.href){router.replace(result.href);router.refresh();showActionToast("Article location updated.");}
    }catch{setError("The article could not be moved. Try again.");}});
  }
  return <details data-article-location className="group min-w-0 rounded-xl border border-border-subtle">
    <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden">
      <MapPin className="size-4 shrink-0" aria-hidden="true"/> Location <ChevronDown className="ms-auto size-4 group-open:rotate-180" aria-hidden="true"/>
    </summary>
    <form className="grid min-w-0 gap-3 border-t border-border-subtle p-3" onSubmit={save}>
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
        <p className="text-xs text-fg-secondary">The article keeps its existing references and private notes. Moving places it at the end of the new location.</p>
        <button type="submit" aria-busy={pending||undefined} disabled={pending||(scope==="parashah"&&!section)||(scope==="chapter"&&!available.includes(chapter))} className={`${accountSecondaryButtonClass} w-fit`}><ButtonProgress pending={pending}><Check aria-hidden="true" className="size-4"/> Apply location</ButtonProgress></button>
      </fieldset>
      {error&&<StatusNotice tone="error">{error}</StatusNotice>}
    </form>
  </details>;
}

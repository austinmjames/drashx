import type {Metadata} from "next";
import {Suspense} from "react";
import {notFound,redirect} from "next/navigation";
import {currentUser} from "@/lib/supabase/server";
import {decodeNoteList,decodeShelf,noteId} from "@/lib/research-notebook";
import {PageLoading} from "@/app/components/page-loading";
import {pageFrame} from "@/app/components/page-frame";
import {NotebookWorkspace} from "./notebook-workspace";

type Search=Promise<{in?:string|string[]}>;
export const metadata:Metadata={title:"Private notebooks · DrashX",robots:{index:false,follow:false}};
/** `in` is one notebook's id, or "unfiled" for the notes without one. */
async function Content({searchParams}:{searchParams:Search}){
 const [{in:within=null},{supabase,user}]=await Promise.all([searchParams,currentUser()]);
 if(!supabase||!user)redirect("/login?next=/account/notebooks");
 if(within!==null&&within!=="unfiled"&&!noteId(within))notFound();
 const [notes,shelf]=await Promise.all([
  supabase.rpc("my_research_notes",{p_query:"",p_offset:0,p_notebook:within==="unfiled"?null:within,p_unfiled:within==="unfiled"}),
  supabase.rpc("my_research_notebooks"),
 ]);
 const found=shelf.error?null:decodeShelf(shelf.data);
 if(found&&within!==null&&within!=="unfiled"&&!found.notebooks.some(notebook=>notebook.id===within))redirect("/account/notebooks");
 return <main className={pageFrame()}><NotebookWorkspace key={`${user.id} ${within}`} actor={user.id} within={within} shelf={found} initial={notes.error?null:decodeNoteList(notes.data)}/></main>;
}
export default function Page({searchParams}:{searchParams:Search}){return <Suspense fallback={<PageLoading title="Private notebooks" shape="list"/>}><Content searchParams={searchParams}/></Suspense>}

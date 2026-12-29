import type {Metadata} from "next";
import {Suspense} from "react";
import {redirect} from "next/navigation";
import {currentUser} from "@/lib/supabase/server";
import {decodeNoteList} from "@/lib/research-notebook";
import {PageLoading} from "@/app/components/page-loading";
import {pageFrame} from "@/app/components/page-frame";
import {NotebookWorkspace} from "./notebook-workspace";

export const metadata:Metadata={title:"Private notebooks · DrashX",robots:{index:false,follow:false}};
async function Content(){
 const {supabase,user}=await currentUser();
 if(!supabase||!user)redirect("/login?next=/account/notebooks");
 const {data,error}=await supabase.rpc("my_research_notebook_notes",{p_query:"",p_offset:0});
 return <main className={pageFrame()}><NotebookWorkspace key={user.id} actor={user.id} initial={error?null:decodeNoteList(data)}/></main>;
}
export default function Page(){return <Suspense fallback={<PageLoading title="Private notebooks" shape="list"/>}><Content/></Suspense>}

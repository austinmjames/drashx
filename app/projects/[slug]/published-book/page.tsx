import type {Metadata} from "next";
import {Suspense} from "react";
import {notFound,redirect} from "next/navigation";
import {pageFrame} from "@/app/components/page-frame";
import {PageHeader} from "@/app/components/page-header";
import {PageLoading} from "@/app/components/page-loading";
import {currentUser} from "@/lib/supabase/server";
import {readMyPublishedBook} from "@/lib/published-books-server";
import {PublishedBookForm} from "./published-book-form";

type Props={params:Promise<{slug:string}>};
export const metadata:Metadata={title:"Published book · DrashX",robots:{index:false,follow:false}};
async function Content({params}:Props){
 const {slug}=await params,path=`/projects/${encodeURIComponent(slug)}`,{supabase,user}=await currentUser();
 if(!supabase||!user)redirect(`/login?next=${encodeURIComponent(path+"/published-book")}`);
 const {data:project}=await supabase.from("projects").select("id,title").eq("slug",slug).maybeSingle();if(!project)notFound();
 // Only the owner gets an answer. Nothing to add and nothing to remove means there is no page.
 const state=await readMyPublishedBook(project.id);if(!state||!state.enabled&&!state.url)notFound();
 return <main className={pageFrame()}><PageHeader title="Published book" back={{href:`${path}?tab=settings`,label:"Back to project settings"}}/><PublishedBookForm projectId={project.id} path={path} projectTitle={project.title} state={state}/></main>;
}
export default function Page(props:Props){return <Suspense fallback={<PageLoading title="Published book" back shape="list"/>}><Content {...props}/></Suspense>;}

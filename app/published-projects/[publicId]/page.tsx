import {listPublicProjectWorks} from "@/lib/public-work-data";
import {PublicWorkList} from "@/app/components/public-work-list";
import type { Metadata } from "next";
import { Suspense,cache } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { supabaseEnv } from "@/lib/supabase/env";
import { siteUrl } from "@/lib/site-url";
import { decodePublishedProject,publicProjectPath,publicProjectIdPattern } from "@/lib/public-project-publication";
import { ProjectBadge } from "@/app/components/project-badge";
import { Skeleton } from "@/app/components/skeleton";

type Props={params:Promise<{publicId:string}>};
const readProject=cache(async(id:string)=>{
 if(!publicProjectIdPattern.test(id))return null;
 await connection();
 const {url,key,configured}=supabaseEnv();if(!configured)return null;
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>fetch(input,{...init,cache:"no-store"})}});
 const result=await db.rpc("read_published_project",{p_public_id:id});
 return result.error?null:decodePublishedProject(result.data);
});
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const {publicId}=await params,project=await readProject(publicId);
 if(!project)return {title:"Project unavailable · DrashX",robots:{index:false,follow:false}};
 const canonical=siteUrl()+publicProjectPath(project.publicId);
 const description=project.about.slice(0,180)||"Public project information on DrashX.";
 return {title:project.title+" · DrashX",description,alternates:{canonical},robots:{index:true,follow:true},openGraph:{type:"website",title:project.title,description,url:canonical,siteName:"DrashX"},twitter:{card:"summary",title:project.title,description}};
}
async function PublicProject({params}:Props){
 const {publicId}=await params,project=await readProject(publicId);if(!project)notFound();
 return <main className="mx-auto grid w-full max-w-3xl min-w-0 content-start gap-4 px-4 py-8 sm:px-6">
  <header className="flex min-w-0 items-center gap-3"><ProjectBadge slug={project.title} badge={project.badge} size="preview"/><h1 dir="auto" className="text-2xl font-semibold wrap-anywhere">{project.title}</h1></header>
  <section className="grid gap-2 rounded-2xl bg-md-surface-container p-4"><h2 className="text-lg font-semibold">About</h2>{project.about?<p dir="auto" className="whitespace-pre-wrap wrap-anywhere leading-7">{project.about}</p>:<p className="text-sm text-fg-secondary">No public description has been provided.</p>}</section>
  <PublicWorkList works={await listPublicProjectWorks(publicId)}/>
  <p className="text-sm text-fg-secondary">Only expressly approved project details are shown. Private manuscript content and project access are not shared.</p>
 </main>;
}
export default function Page(props:Props){return <Suspense fallback={<main aria-busy="true" className="mx-auto w-full max-w-3xl p-4"><Skeleton className="h-48 w-full"/></main>}><PublicProject {...props}/></Suspense>;}

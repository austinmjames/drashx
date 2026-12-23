import {ProjectCommunity} from "@/app/components/project-community";
import {listPublicProjectWorks} from "@/lib/public-work-data";
import {PublicWorkList} from "@/app/components/public-work-list";
import type { Metadata } from "next";
import { Suspense,cache } from "react";
import { connection } from "next/server";
import { LockKeyhole } from "lucide-react";
import { createClient } from "@supabase/supabase-js";
import { supabaseEnv } from "@/lib/supabase/env";
import { siteUrl } from "@/lib/site-url";
import { decodePublishedProject,publicProjectPath,publicProjectIdPattern,publicProjectDate } from "@/lib/public-project-publication";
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
 if(!project)return {title:"Private project · DrashX",robots:{index:false,follow:false}};
 const canonical=siteUrl()+publicProjectPath(project.publicId);
 const description=project.about.slice(0,180)||"Public project information on DrashX.";
 return {title:project.title+" · DrashX",description,alternates:{canonical},robots:{index:true,follow:true},openGraph:{type:"website",title:project.title,description,url:canonical,siteName:"DrashX"},twitter:{card:"summary",title:project.title,description}};
}
async function PublicProject({params}:Props){
 const {publicId}=await params,project=await readProject(publicId);
 if(!project)return <main className="mx-auto grid w-full max-w-3xl place-content-center justify-items-center gap-3 px-4 py-12 text-center"><LockKeyhole className="size-8 text-fg-secondary" aria-hidden="true"/><h1 className="text-lg font-medium">This project is private.</h1></main>;
 return <main className="mx-auto grid w-full max-w-3xl min-w-0 content-start gap-4 px-4 py-8 sm:px-6">
  <header className="flex min-w-0 items-center gap-3"><ProjectBadge slug={project.title} badge={project.badge} size="preview"/><h1 dir="auto" className="text-2xl font-semibold wrap-anywhere">{project.title}</h1></header>
  <section className="grid gap-2 rounded-2xl bg-md-surface-container p-4"><h2 className="text-lg font-semibold">About</h2>{project.about?<p dir="auto" className="whitespace-pre-wrap wrap-anywhere leading-7">{project.about}</p>:<p className="text-sm text-fg-secondary">No public description has been provided.</p>}</section>
  {(project.startDate||project.collaboratorCount!==null)&&<dl className="grid grid-cols-2 gap-3 rounded-2xl bg-md-surface-container p-4">
   {project.startDate&&<div><dt className="text-sm text-fg-secondary">Started</dt><dd className="font-medium"><time dateTime={project.startDate}>{publicProjectDate(project.startDate)}</time></dd></div>}
   {project.collaboratorCount!==null&&<div><dt className="text-sm text-fg-secondary">Collaborators</dt><dd className="font-medium">{project.collaboratorCount}</dd></div>}
  </dl>}
  {project.progress&&<section className="grid gap-2 rounded-2xl bg-md-surface-container p-4"><h2 className="text-lg font-semibold">Project progress</h2><dl className="grid grid-cols-3 gap-2"><div><dt className="text-sm text-fg-secondary">Verses worked on</dt><dd className="font-medium">{project.progress.verses}</dd></div><div><dt className="text-sm text-fg-secondary">Commentary entries</dt><dd className="font-medium">{project.progress.commentary}</dd></div><div><dt className="text-sm text-fg-secondary">Articles</dt><dd className="font-medium">{project.progress.articles}</dd></div></dl></section>}
  <ProjectCommunity publicId={project.publicId}/>
  {project.showPublicWorks&&<PublicWorkList works={await listPublicProjectWorks(publicId)}/>}
  <p className="text-sm text-fg-secondary">Only expressly approved project details are shown. Private manuscript content and project access are not shared.</p>
 </main>;
}
export default function Page(props:Props){return <Suspense fallback={<main aria-busy="true" className="mx-auto w-full max-w-3xl p-4"><Skeleton className="h-48 w-full"/></main>}><PublicProject {...props}/></Suspense>;}

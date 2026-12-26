import {PublicResearchList} from "@/app/components/public-research-list";
import {PublishedProjectScope} from "@/app/components/project-public-scope";
import {ProjectCommunity,PublicProjectFollow} from "@/app/components/project-community";
import {listProjectPreviews,listPublicProjectWorks,readPublishedProjectIdentity} from "@/lib/public-work-data";
import {PreviewWork} from "@/app/components/preview-work";
import {PublicWorkList} from "@/app/components/public-work-list";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ExternalLink,HeartHandshake,LockKeyhole } from "lucide-react";
import { siteUrl } from "@/lib/site-url";
import { publicProjectPath,publicProjectDate } from "@/lib/public-project-publication";
import {publicProjectPreview} from "@/lib/public-project-preview";
import { ProjectBadge } from "@/app/components/project-badge";
import { Skeleton } from "@/app/components/skeleton";
import {PublicEditLink,PublicIdentityHeader} from "@/app/components/public-identity-header";
import {PublicShareButton} from "@/app/components/public-share-button";
import {currentUser} from "@/lib/supabase/server";
import {accountSecondaryButtonClass} from "@/app/components/account-fields";
type Props={params:Promise<{publicId:string}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const {publicId}=await params,project=await readPublishedProjectIdentity(publicId);
 if(!project)return {title:"Private project · DrashX",description:"This project is private.",robots:{index:false,follow:false},openGraph:null,twitter:null,alternates:null};
 const canonical=siteUrl()+publicProjectPath(project.publicId),preview=publicProjectPreview(project.title,project.about),image=canonical+"/card.png";
 const images=[{url:image,width:1200,height:630,alt:preview.title+" · DrashX project"}];
 return {title:preview.title+" · DrashX",description:preview.description,alternates:{canonical},robots:{index:true,follow:true},openGraph:{type:"website",title:preview.title,description:preview.description,url:canonical,siteName:"DrashX",images},twitter:{card:"summary_large_image",title:preview.title,description:preview.description,images:[image]}};
}
/** The database tells a project's own address only to its managers. */
async function ManagerEdit({publicId}:{publicId:string}){
 const {supabase,user}=await currentUser();if(!supabase||!user)return null;
 const {data,error}=await supabase.rpc("managed_public_project",{p_public_id:publicId});
 return !error&&typeof data==="string"&&data?<PublicEditLink href={`/projects/${encodeURIComponent(data)}#project-details`} label="Edit project"/>:null;
}
async function PublicProject({params}:Props){
 const {publicId}=await params,project=await readPublishedProjectIdentity(publicId);
 if(!project)return <main className="mx-auto grid w-full max-w-3xl place-content-center justify-items-center gap-3 px-4 py-12 text-center"><LockKeyhole className="size-8 text-fg-secondary" aria-hidden="true"/><h1 className="text-lg font-medium">This project is private.</h1></main>;
 // A one-line description sits in the header; a longer one keeps its own section. Never both.
 const brief=project.about.length<=140&&!/\n/.test(project.about.trim()),about=brief?"":project.about;
 return <main className="mx-auto grid w-full max-w-6xl min-w-0 content-start gap-3 px-4 py-4 sm:gap-4 sm:px-6 sm:py-6">
  <PublicIdentityHeader label="Public project header" art={<ProjectBadge slug={project.title} badge={project.badge} size="header"/>} title={project.title} summary={brief?project.about:null}
   actions={<><Suspense fallback={null}><ManagerEdit publicId={project.publicId}/></Suspense><PublicProjectFollow publicId={project.publicId}/><PublicShareButton url={siteUrl()+publicProjectPath(project.publicId)} title={project.title} label="Share project"/></>}
   facts={[...project.startDate?[["Started",<time key="started" dateTime={project.startDate}>{publicProjectDate(project.startDate)}</time>] as const]:[],...project.collaboratorCount!==null?[["Collaborators",project.collaboratorCount] as const]:[]]}/>
  <div className="grid min-w-0 items-start gap-4 lg:has-[aside]:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
  <ProjectCommunity publicId={project.publicId}/>
  <div className="grid min-w-0 gap-3 lg:col-start-1 lg:row-start-1">
  {(about||project.supportUrl)&&<section aria-label={about?"About project":"Support project"} className="grid min-w-0 gap-2 border-b border-border-subtle pb-3">{about&&<><h2 className="text-base font-semibold">About</h2><p dir="auto" className="whitespace-pre-wrap wrap-anywhere text-sm leading-relaxed">{about}</p></>}
   {project.supportUrl&&<a href={project.supportUrl} target="_blank" rel="noopener noreferrer nofollow ugc" referrerPolicy="no-referrer" className={accountSecondaryButtonClass+" w-fit max-w-full justify-self-start"} aria-label={`Support project (opens ${new URL(project.supportUrl).hostname} in a new tab)`}><HeartHandshake className="size-4 shrink-0" aria-hidden="true"/>Support project<ExternalLink className="size-4 shrink-0" aria-hidden="true"/></a>}
  </section>}
  {project.scopeSummary&&<PublishedProjectScope summary={project.scopeSummary}/>}
  {project.progress&&<section className="grid gap-2 rounded-2xl bg-md-surface-container p-4"><h2 className="text-lg font-semibold">Project progress</h2><dl className="grid grid-cols-3 gap-2"><div><dt className="text-sm text-fg-secondary">Verses worked on</dt><dd className="font-medium">{project.progress.verses}</dd></div><div><dt className="text-sm text-fg-secondary">Commentary entries</dt><dd className="font-medium">{project.progress.commentary}</dd></div><div><dt className="text-sm text-fg-secondary">Articles</dt><dd className="font-medium">{project.progress.articles}</dd></div></dl></section>}
  {project.showPublicWorks&&<PreviewWork works={await listProjectPreviews(publicId)}/>}
  <PublicResearchList publicId={project.publicId}/>
  {project.showPublicWorks&&<PublicWorkList works={await listPublicProjectWorks(publicId)}/>}
  <p className="text-sm text-fg-secondary">Only expressly approved project details are shown. Private manuscript content and project access are not shared.</p>
  </div></div>
 </main>;
}
export default function Page(props:Props){return <Suspense fallback={<main aria-busy="true" className="mx-auto w-full max-w-3xl p-4"><Skeleton className="h-48 w-full"/></main>}><PublicProject {...props}/></Suspense>;}

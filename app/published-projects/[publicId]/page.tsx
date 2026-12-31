import { pageFrame } from "@/app/components/page-frame";
import {PublicResearchList} from "@/app/components/public-research-list";
import {PublishedProjectScope} from "@/app/components/project-public-scope";
import {ProjectCommunity,PublicProjectFollow,PublicProjectWritingPrompt} from "@/app/components/project-community";
import {listProjectPreviews,listPublicProjectWorks,readPublishedProjectIdentity} from "@/lib/public-work-data";
import {PublicBook} from "@/app/components/public-book";
import {readPublicProjectBook} from "@/lib/published-books-server";
import {ProjectRecommendations} from "@/app/components/public-recommendations";
import {PreviewWork} from "@/app/components/preview-work";
import {PublicWorkList} from "@/app/components/public-work-list";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ExternalLink,HeartHandshake,LockKeyhole } from "lucide-react";
import { siteUrl } from "@/lib/site-url";
import { publicProjectPath,publicProjectDate } from "@/lib/public-project-publication";
import {projectShare} from "@/lib/public-identity-share";
import {identityShareMetadata} from "@/lib/public-identity-share-metadata";
import { ProjectBadge } from "@/app/components/project-badge";
import { Skeleton } from "@/app/components/skeleton";
import {PublicEditLink,PublicIdentityHeader} from "@/app/components/public-identity-header";
import {PublicShareButton} from "@/app/components/public-share-button";
import {currentUser} from "@/lib/supabase/server";
import {accountSecondaryButtonClass} from "@/app/components/account-fields";
type Props={params:Promise<{publicId:string}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{
 return identityShareMetadata("project",projectShare(await readPublishedProjectIdentity((await params).publicId)));
}
/** The database tells a project's own address only to its managers. */
async function ManagerEdit({publicId}:{publicId:string}){
 const {supabase,user}=await currentUser();if(!supabase||!user)return null;
 const {data,error}=await supabase.rpc("managed_public_project",{p_public_id:publicId});
 return !error&&typeof data==="string"&&data?<PublicEditLink href={`/projects/${encodeURIComponent(data)}#project-details`} label="Edit project"/>:null;
}
async function PublicProject({params}:Props){
 const {publicId}=await params,[project,book]=await Promise.all([readPublishedProjectIdentity(publicId),readPublicProjectBook(publicId)]);
 if(!project)return <main className="mx-auto grid w-full max-w-3xl place-content-center justify-items-center gap-3 px-4 py-12 text-center"><LockKeyhole className="size-8 text-fg-secondary" aria-hidden="true"/><h1 className="text-lg font-medium">This project is private.</h1></main>;
 // A one-line description sits in the header; a longer one keeps its own section. Never both.
 const brief=project.about.length<=140&&!/\n/.test(project.about.trim()),about=brief?"":project.about;
 return <main className={pageFrame("wide")}>
  <PublicIdentityHeader label="Public project header" art={<ProjectBadge slug={project.title} badge={project.badge} size="header"/>} title={project.title} summary={brief?project.about:null}
   actions={<><Suspense fallback={null}><ManagerEdit publicId={project.publicId}/></Suspense><PublicProjectFollow publicId={project.publicId}/><PublicShareButton url={siteUrl()+publicProjectPath(project.publicId)} title={project.title} label="Share project"/></>}
   facts={[...project.startDate?[["Started",<time key="started" dateTime={project.startDate}>{publicProjectDate(project.startDate)}</time>] as const]:[],...project.collaboratorCount!==null?[["Collaborators",project.collaboratorCount] as const]:[]]}/>
  <div className="grid min-w-0 items-start gap-4 lg:has-[aside]:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:has-[aside]:grid-rows-[auto_1fr]">
  <ProjectCommunity publicId={project.publicId}/>
  <div className="grid min-w-0 gap-3 lg:col-start-1 lg:row-span-2 lg:row-start-1">
  {(about||project.supportUrl)&&<section aria-label={about?"About project":"Support project"} className="grid min-w-0 gap-2 border-b border-border-subtle pb-3">{about&&<><h2 className="text-base font-semibold">About</h2><p dir="auto" className="whitespace-pre-wrap wrap-anywhere text-sm leading-relaxed">{about}</p></>}
   {project.supportUrl&&<a href={project.supportUrl} target="_blank" rel="noopener noreferrer nofollow ugc" referrerPolicy="no-referrer" className={accountSecondaryButtonClass+" w-fit max-w-full justify-self-start"} aria-label={`Support project (opens ${new URL(project.supportUrl).hostname} in a new tab)`}><HeartHandshake className="size-4 shrink-0" aria-hidden="true"/>Support project<ExternalLink className="size-4 shrink-0" aria-hidden="true"/></a>}
  </section>}
  {book&&<PublicBook book={book}/>}
  {project.scopeSummary&&<PublishedProjectScope summary={project.scopeSummary}/>}
  {project.progress&&<section className="grid gap-2 rounded-2xl bg-md-surface-container p-4"><h2 className="text-lg font-semibold">Project progress</h2><dl className="grid grid-cols-3 gap-2"><div><dt className="text-sm text-fg-secondary">Verses worked on</dt><dd className="font-medium">{project.progress.verses}</dd></div><div><dt className="text-sm text-fg-secondary">Commentary entries</dt><dd className="font-medium">{project.progress.commentary}</dd></div><div><dt className="text-sm text-fg-secondary">Articles</dt><dd className="font-medium">{project.progress.articles}</dd></div></dl></section>}
  {project.showPublicWorks&&<PreviewWork works={await listProjectPreviews(publicId)}/>}
  <PublicResearchList publicId={project.publicId}/>
  {project.showPublicWorks&&<PublicWorkList works={await listPublicProjectWorks(publicId)}/>}
  <PublicProjectWritingPrompt publicId={project.publicId}/>
  <p className="text-sm text-fg-secondary">Only expressly approved project details are shown. Private manuscript content and project access are not shared.</p>
  </div>
  <ProjectRecommendations publicId={project.publicId}/>
  </div>
 </main>;
}
export default function Page(props:Props){return <Suspense fallback={<main aria-busy="true" className={pageFrame()}><Skeleton className="h-48 w-full"/></main>}><PublicProject {...props}/></Suspense>;}

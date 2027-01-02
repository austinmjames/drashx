import {PublicWritingCTA} from "@/app/components/public-writing-cta";
import { pageFrame } from "@/app/components/page-frame";
import { unavailablePublicMetadata } from "@/lib/public-page-metadata";
import type {Metadata} from "next";
import Link from "next/link";
import {notFound} from "next/navigation";
import {Suspense} from "react";
import {ArrowLeft} from "lucide-react";
import {PublicWorkSelector} from "@/app/components/public-work-selector";
import {PublicProjectFollow} from "@/app/components/project-community";
import {publicProjectPath} from "@/lib/public-project-publication";
import {PublicWorkList} from "@/app/components/public-work-list";
import {ProjectBadge} from "@/app/components/project-badge";
import {WorkReading} from "@/app/components/public-work-reading";
import {PublishedWorkShareButton} from "@/app/components/published-work-share";
import {WorkLike} from "@/app/components/work-like";
import {Skeleton} from "@/app/components/skeleton";
import {readPublishedWork,readPublishedProjectIdentity,listPublicProjectWorks,listRelatedPublicWorks} from "@/lib/public-work-data";
import {publicWorkPath} from "@/lib/public-work-publication";
import {publicWorkPassage} from "@/lib/public-work-passage";
import {approvedWorkShareData,publicWorkExcerpt,publicWorkShareTitle} from "@/lib/public-work-sharing";
import {publicMetadata} from "@/lib/public-seo";
import {siteUrl} from "@/lib/site-url";
type Props={params:Promise<{publicId:string}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const work=await readPublishedWork((await params).publicId);if(!work)return unavailablePublicMetadata("Published work unavailable · DrashX");
 const path=publicWorkPath(work.id),title=publicWorkShareTitle(work.kind,work.title,work.reference);
 return publicMetadata(title+" · DrashX",publicWorkExcerpt(work.body,180),path,path+"/card.png",title+" · DrashX");
}
async function Content({params}:Props){
 const work=await readPublishedWork((await params).publicId);if(!work)notFound();
 const passage=publicWorkPassage(work),project=await readPublishedProjectIdentity(work.projectId),share=approvedWorkShareData(work,siteUrl(),project?.title??null);
 const projectPath=project?publicProjectPath(project.publicId):null;
 const works=project?.showPublicWorks?await listPublicProjectWorks(project.publicId):[];
 const hasSelector=works.some(item=>item.id!==work.id);
 return <main className={pageFrame(hasSelector?"wide":"reading")}>
 {project&&projectPath&&<section aria-label="Discover the project" className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-2xl bg-md-surface-container p-4">
  <div className="grid min-w-0 gap-2"><Link href={projectPath} className="flex w-fit items-center gap-1 rounded-xl text-xs text-fg-secondary hover:underline focus-visible:outline-2"><ArrowLeft className="size-4 shrink-0" aria-hidden="true"/> Back to project</Link>
  <Link href={projectPath} className="flex min-w-0 items-center gap-3 rounded-xl hover:underline focus-visible:outline-2"><ProjectBadge slug={project.title} badge={project.badge} size="switcher"/><span dir="auto" className="min-w-0 font-semibold wrap-anywhere">{project.title}</span></Link></div>
  <Suspense fallback={null}><PublicProjectFollow publicId={project.publicId} callToAction/></Suspense>
 </section>}
 <div className={"grid min-w-0 items-start gap-4 "+(hasSelector?"lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]":"")}>
 {hasSelector&&<div className="min-w-0 lg:col-start-2 lg:row-start-1"><PublicWorkSelector works={works} current={work}/></div>}
 <div className="grid min-w-0 gap-4 lg:col-start-1 lg:row-start-1">
 {passage&&<section aria-label="Referenced public Scripture" className="grid gap-3 rounded-2xl bg-md-surface-container p-4"><h2 className="text-sm font-semibold text-fg-secondary">{work.reference} · Scripture</h2>{passage.verses.map(verse=><div key={verse.osisId} className="grid gap-1 min-w-0"><span className="text-xs text-fg-secondary">{verse.number}</span>{verse.original&&<p lang={passage.book.languageCode} dir={passage.book.direction} className="break-words leading-relaxed text-lg">{verse.original}</p>}{verse.translation&&<p className="break-words leading-relaxed">{verse.translation}</p>}</div>)}<p className="text-xs text-fg-secondary">Public source translation: {passage.book.translationTitle}.{passage.truncated?" First 12 referenced verses shown.":""}</p><Link href={`/read/${passage.book.slug}/${passage.chapter}`} className="text-sm text-md-primary underline">Read Scripture</Link></section>}
 <WorkReading work={work}/>{passage&&<Suspense fallback={null}><PublicWritingCTA book={passage.book.slug} chapter={passage.chapter} verse={passage.start} end={passage.end}/></Suspense>}<p className="text-sm text-fg-secondary">Read-only published copy.</p>
 <div className="flex flex-wrap items-center gap-2">{share&&<PublishedWorkShareButton url={share.url} shareData={share}/>}<Suspense fallback={null}><WorkLike id={work.id}/></Suspense></div>
 <Suspense fallback={null}><ReadMore id={work.id}/></Suspense></div></div></main>;
}
async function ReadMore({id}:{id:string}){return <PublicWorkList title="Read more" works={await listRelatedPublicWorks(id)}/>;}
export default function Page(props:Props){return <Suspense fallback={<main aria-busy="true" className={pageFrame()}><Skeleton className="h-48 w-full"/></main>}><Content {...props}/></Suspense>;}

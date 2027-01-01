import {PublicWritingCTA} from "@/app/components/public-writing-cta";
import { pageFrame } from "@/app/components/page-frame";
import { unavailablePublicMetadata } from "@/lib/public-page-metadata";
import type {Metadata} from "next";
import Link from "next/link";
import {notFound} from "next/navigation";
import {publicProjectPath} from "@/lib/public-project-publication";
import {Suspense} from "react";
import {WorkReading} from "@/app/components/public-work-reading";
import {PublishedWorkShareButton} from "@/app/components/published-work-share";
import {Skeleton} from "@/app/components/skeleton";
import {readLinkShare} from "@/lib/public-work-data";
import {approvedLinkShareData,linkSharePath} from "@/lib/link-share";
import {publicWorkPassage} from "@/lib/public-work-passage";
import {publicWorkExcerpt,publicWorkShareTitle} from "@/lib/public-work-sharing";
import {publicMetadata} from "@/lib/public-seo";
import {siteUrl} from "@/lib/site-url";
type Props={params:Promise<{publicId:string}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const work=await readLinkShare((await params).publicId);
 if(!work)return unavailablePublicMetadata("Shared work unavailable · DrashX");
 const path=linkSharePath(work.id),title=publicWorkShareTitle(work.kind,work.title,work.reference);
 return {...publicMetadata(title+" · DrashX",publicWorkExcerpt(work.body,180),path,path+"/card.png",title+" · DrashX"),robots:{index:false,follow:false}};
}
async function Content({params}:Props){
 const work=await readLinkShare((await params).publicId);if(!work)notFound();
 const passage=publicWorkPassage(work),share=approvedLinkShareData(work,siteUrl()),projectPath=work.project&&publicProjectPath(work.project.id);
 return <main className={pageFrame()}>
 {work.project&&projectPath&&<p className="text-sm text-fg-secondary">From <Link href={projectPath} prefetch={false} className="inline-flex min-h-11 max-w-full items-center rounded-lg text-md-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus-ring"><bdi className="min-w-0 wrap-anywhere">{work.project.title}</bdi></Link></p>}
 {passage&&<section aria-label="Referenced public Scripture" className="grid gap-3 rounded-2xl bg-md-surface-container p-4">
 <h2 className="text-sm font-semibold text-fg-secondary">{work.reference} · Scripture</h2>
 {passage.verses.map(verse=><div key={verse.osisId} className="grid gap-1 min-w-0"><span className="text-xs text-fg-secondary">{verse.number}</span>{verse.original&&<p lang={passage.book.languageCode} dir={passage.book.direction} className="break-words leading-relaxed text-lg">{verse.original}</p>}{verse.translation&&<p className="break-words leading-relaxed">{verse.translation}</p>}</div>)}
 <p className="text-xs text-fg-secondary">Public source translation: {passage.book.translationTitle}.{passage.truncated?" First 12 referenced verses shown.":""}</p></section>}
 <WorkReading work={work}/>{passage&&<Suspense fallback={null}><PublicWritingCTA book={passage.book.slug} chapter={passage.chapter} verse={passage.start} end={passage.end}/></Suspense>}<p className="text-sm text-fg-secondary">Read-only shared copy · Anyone with this link can read it.</p>
 {share&&<div><PublishedWorkShareButton url={share.url} shareData={share}/></div>}</main>;
}
export default function Page(props:Props){return <Suspense fallback={<main aria-busy="true" className={pageFrame()}><Skeleton className="h-48 w-full"/></main>}><Content {...props}/></Suspense>;}

import { unavailablePublicMetadata } from "@/lib/public-page-metadata";
import type {Metadata} from "next";
import Link from "next/link";
import {notFound} from "next/navigation";
import {Suspense} from "react";
import {WorkReading} from "@/app/components/public-work-reading";
import {PublishedWorkShareButton} from "@/app/components/published-work-share";
import {Skeleton} from "@/app/components/skeleton";
import {readPublishedWork,readPublishedProjectIdentity} from "@/lib/public-work-data";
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
 return <main className="mx-auto grid w-full max-w-3xl min-w-0 content-start gap-5 px-4 py-8 sm:px-6">
 {passage&&<section aria-label="Referenced public Scripture" className="grid gap-3 rounded-2xl bg-md-surface-container p-4"><h2 className="text-sm font-semibold text-fg-secondary">{work.reference} · Scripture</h2>{passage.verses.map(verse=><div key={verse.osisId} className="grid gap-1 min-w-0"><span className="text-xs text-fg-secondary">{verse.number}</span>{verse.original&&<p lang={passage.book.languageCode} dir={passage.book.direction} className="break-words leading-relaxed text-lg">{verse.original}</p>}{verse.translation&&<p className="break-words leading-relaxed">{verse.translation}</p>}</div>)}<p className="text-xs text-fg-secondary">Public source translation: {passage.book.translationTitle}.{passage.truncated?" First 12 referenced verses shown.":""}</p><Link href={`/read/${passage.book.slug}/${passage.chapter}`} className="text-sm text-md-primary underline">Read Scripture</Link></section>}
 <WorkReading work={work}/><p className="text-sm text-fg-secondary">Read-only published copy.</p>
 {share&&<div><PublishedWorkShareButton url={share.url} shareData={share}/></div>}</main>;
}
export default function Page(props:Props){return <Suspense fallback={<main aria-busy="true" className="mx-auto w-full max-w-3xl p-4"><Skeleton className="h-48 w-full"/></main>}><Content {...props}/></Suspense>;}

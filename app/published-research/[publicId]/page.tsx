import { pageFrame } from "@/app/components/page-frame";
import { noindexPublicMetadata, unavailablePublicMetadata } from "@/lib/public-page-metadata";
import { clipShareText } from "@/lib/public-work-sharing";
import { PageHeader } from "@/app/components/page-header";
import {Suspense} from "react";
import {LockKeyhole} from "lucide-react";
import {readPublicResearch} from "@/lib/public-research-data";
import {approvedResearchShareData,publicResearchPath,researchSummary} from "@/lib/public-research-share";
import {siteUrl} from "@/lib/site-url";
import {PublishedWorkShareButton} from "@/app/components/published-work-share";
import {ResearchPublicationView} from "@/app/components/research-publication-view";
import {Skeleton} from "@/app/components/skeleton";

type Props={params:Promise<{publicId:string}>};
export async function generateMetadata({params}:Props){
 const result=await readPublicResearch((await params).publicId);
 if(!result)return unavailablePublicMetadata("Published research unavailable · DrashX");
 const title=clipShareText(result.snapshot.title,100);
 return noindexPublicMetadata(title+" · DrashX", researchSummary(result.snapshot)+". Explore this "+result.snapshot.kind+" on DrashX.", publicResearchPath(result.publicId),false,publicResearchPath(result.publicId)+"/card.png");
}
async function Content({params}:Props){
 const {publicId}=await params, result=await readPublicResearch(publicId);
 if(!result)return <main className="mx-auto grid w-full max-w-3xl justify-items-center gap-3 px-4 py-12 text-center"><LockKeyhole aria-hidden className="size-8 text-fg-secondary"/><h1 className="text-lg font-medium">This research is private or unavailable.</h1></main>;
 const share=approvedResearchShareData(result.publicId,result.snapshot,siteUrl());
 return <main className={pageFrame()}><PageHeader title={`Published ${result.snapshot.kind}`} back={{href:`/published-projects/${result.projectPublicId}`,label:"Back to public project"}} actions={share&&<PublishedWorkShareButton url={share.url} shareData={share}/>}/><ResearchPublicationView snapshot={result.snapshot}/><p className="text-sm text-fg-secondary">Reviewed public snapshot · Source revision {result.snapshot.sourceRevision}. This does not grant project access.</p></main>;
}
export default function Page(props:Props){return <Suspense fallback={<main aria-busy="true" className={pageFrame()}><Skeleton className="h-10 w-48"/><Skeleton className="h-64 w-full"/></main>}><Content {...props}/></Suspense>}

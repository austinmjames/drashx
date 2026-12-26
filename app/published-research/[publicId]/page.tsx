import { noindexPublicMetadata, unavailablePublicMetadata } from "@/lib/public-page-metadata";
import { clipShareText } from "@/lib/public-work-sharing";
import { PageHeader } from "@/app/components/page-header";
import {Suspense} from "react";
import {LockKeyhole} from "lucide-react";
import {readPublicResearch} from "@/lib/public-research-data";
import {ResearchPublicationView} from "@/app/components/research-publication-view";
import {Skeleton} from "@/app/components/skeleton";

type Props={params:Promise<{publicId:string}>};
export async function generateMetadata({params}:Props){
 const result=await readPublicResearch((await params).publicId);
 if(!result)return unavailablePublicMetadata("Published research unavailable · DrashX");
 const title=clipShareText(result.snapshot.title,100);
 return noindexPublicMetadata(title+" · DrashX", "Explore this reviewed public "+result.snapshot.kind+" on DrashX.", "/published-research/"+result.publicId);
}
async function Content({params}:Props){
 const {publicId}=await params, result=await readPublicResearch(publicId);
 if(!result)return <main className="mx-auto grid w-full max-w-3xl justify-items-center gap-3 px-4 py-12 text-center"><LockKeyhole aria-hidden className="size-8 text-fg-secondary"/><h1 className="text-lg font-medium">This research is private or unavailable.</h1></main>;
 return <main className="mx-auto grid w-full min-w-0 max-w-4xl gap-4 px-4 py-6 sm:px-6"><PageHeader title={`Published ${result.snapshot.kind}`} back={{href:`/published-projects/${result.projectPublicId}`,label:"Back to public project"}}/><ResearchPublicationView snapshot={result.snapshot}/><p className="text-sm text-fg-secondary">Reviewed public snapshot · Source revision {result.snapshot.sourceRevision}. This does not grant project access.</p></main>;
}
export default function Page(props:Props){return <Suspense fallback={<main aria-busy="true" className="mx-auto grid w-full max-w-4xl gap-4 p-4"><Skeleton className="h-10 w-48"/><Skeleton className="h-64 w-full"/></main>}><Content {...props}/></Suspense>}

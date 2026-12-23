import {Suspense} from "react";
import {LockKeyhole} from "lucide-react";
import {readPublicResearch} from "@/lib/public-research-data";
import {PageBackLink} from "@/app/components/page-back-link";
import {ResearchPublicationView} from "@/app/components/research-publication-view";
import {Skeleton} from "@/app/components/skeleton";
export const metadata={title:"Published research · DrashX",robots:{index:false,follow:false}};
type Props={params:Promise<{publicId:string}>};
async function Content({params}:Props){
 const {publicId}=await params, result=await readPublicResearch(publicId);
 if(!result)return <main className="mx-auto grid w-full max-w-3xl justify-items-center gap-3 px-4 py-12 text-center"><LockKeyhole aria-hidden className="size-8 text-fg-secondary"/><h1 className="text-lg font-medium">This research is private or unavailable.</h1></main>;
 return <main className="mx-auto grid w-full min-w-0 max-w-4xl gap-4 px-4 py-6 sm:px-6"><header className="flex items-center gap-2"><PageBackLink href={`/published-projects/${result.projectPublicId}`} label="Back to public project"/><h1 className="text-lg font-semibold">Published {result.snapshot.kind}</h1></header><ResearchPublicationView snapshot={result.snapshot}/><p className="text-sm text-fg-secondary">Reviewed public snapshot · Source revision {result.snapshot.sourceRevision}. This does not grant project access.</p></main>;
}
export default function Page(props:Props){return <Suspense fallback={<main aria-busy="true" className="mx-auto grid w-full max-w-4xl gap-4 p-4"><Skeleton className="h-10 w-48"/><Skeleton className="h-64 w-full"/></main>}><Content {...props}/></Suspense>}

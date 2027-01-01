import {countFeatureUse} from "@/lib/feature-use-server";
import { pageFrame } from "@/app/components/page-frame";
import { noindexPublicMetadata } from "@/lib/public-page-metadata";
import {Suspense} from "react";
import {Skeleton} from "@/app/components/skeleton";
import {loadAccountShell} from "@/lib/account-shell";
import {normalizeStrongId} from "@/lib/strongs-lookup";
import {ConcordanceSearch} from "./results";

export const metadata = noindexPublicMetadata("Strong’s concordance · DrashX", "Explore Strong’s concordance and linked Scripture entries.", "/search/concordance");
async function Content({searchParams}:{searchParams:Promise<{id?:string|string[]}>}){
 const [params,account]=await Promise.all([searchParams,loadAccountShell()]);
 await countFeatureUse("words");
 const id=normalizeStrongId(params.id);
 return <ConcordanceSearch key={id??"empty"} initialId={id} naming={account.readerNaming} signedIn={account.signedIn}/>;
}
export default function Page({searchParams}:{searchParams:Promise<{id?:string|string[]}>}){
 return <Suspense fallback={<main aria-busy="true" className={pageFrame()}><Skeleton className="h-10 w-56"/><Skeleton className="h-44 w-full"/></main>}><Content searchParams={searchParams}/></Suspense>;
}

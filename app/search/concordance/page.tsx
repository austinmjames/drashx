import { pageFrame } from "@/app/components/page-frame";
import { noindexPublicMetadata } from "@/lib/public-page-metadata";
import {Suspense} from "react";
import {Skeleton} from "@/app/components/skeleton";
import {loadAccountShell} from "@/lib/account-shell";
import {normalizeStrongId} from "@/lib/strongs-lookup";
import {ConcordanceSearch} from "./results";

export const metadata = noindexPublicMetadata("Strong’s concordance · DrashX", "Explore Strong’s concordance and linked Scripture entries.", "/search/concordance");
async function Content({searchParams}:{searchParams:Promise<{id?:string|string[];q?:string|string[]}>}){
 const [params,account]=await Promise.all([searchParams,loadAccountShell()]);
 const query=typeof params.q==="string"&&params.q.length<=100?params.q.trim():"";
 const id=normalizeStrongId(params.id)??normalizeStrongId(query);
 return <ConcordanceSearch key={id??query} initialId={id} initialQuery={id?"":query} naming={account.readerNaming}/>;
}
export default function Page({searchParams}:{searchParams:Promise<{id?:string|string[];q?:string|string[]}>}){
 return <Suspense fallback={<main aria-busy="true" className={pageFrame()}><Skeleton className="h-10 w-56 max-w-full"/><Skeleton className="h-44 w-full"/></main>}><Content searchParams={searchParams}/></Suspense>;
}

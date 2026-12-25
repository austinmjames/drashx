import { pageFrame } from "@/app/components/page-frame";
import {Suspense} from "react";
import {Skeleton} from "@/app/components/skeleton";
import {loadAccountShell} from "@/lib/account-shell";
import {normalizeStrongId} from "@/lib/strongs-lookup";
import {ConcordanceSearch} from "./results";

export const metadata={title:"Strong’s concordance · DrashX",robots:{index:false,follow:false}};
async function Content({searchParams}:{searchParams:Promise<{id?:string|string[]}>}){
 const [params,account]=await Promise.all([searchParams,loadAccountShell()]);
 const id=normalizeStrongId(params.id);
 return <ConcordanceSearch key={id??"empty"} initialId={id} naming={account.readerNaming}/>;
}
export default function Page({searchParams}:{searchParams:Promise<{id?:string|string[]}>}){
 return <Suspense fallback={<main aria-busy="true" className={pageFrame()}><Skeleton className="h-10 w-56"/><Skeleton className="h-44 w-full"/></main>}><Content searchParams={searchParams}/></Suspense>;
}

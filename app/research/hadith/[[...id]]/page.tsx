import { noindexPublicMetadata, unavailablePublicMetadata } from "@/lib/public-page-metadata";
import { readHadith } from "@/lib/hadeethenc";
import { clipShareText } from "@/lib/public-work-sharing";
import {Suspense} from "react";
import {notFound} from "next/navigation";
import Collection from "../collection-view";
import Entry from "../entry-view";
import Loading from "../loading";
import {hadeethEncTitle} from "@/lib/hadeethenc-catalog";

type Props={params:Promise<{id?:string[]}>;searchParams:Promise<{category?:string|string[];q?:string|string[];page?:string|string[]}>};
export async function generateMetadata({params}:Props){
 const {id}=await params;
 if(!id?.length)return noindexPublicMetadata(hadeethEncTitle+" · DrashX","Explore the public read-only Hadith reference collection.","/research/hadith");
 const record=id.length===1?readHadith(id[0]):null;
 if(!record)return unavailablePublicMetadata("Hadith unavailable · DrashX");
 const title=clipShareText(record.en?.csv.title??record.ar!.csv.title,100);
 return noindexPublicMetadata(title+" · DrashX","Explore a source-attributed public Hadith reference.","/research/hadith/"+id[0]);
}
async function Dispatch({params,searchParams}:Props){
 const {id}=await params;
 if(!id?.length)return <Collection searchParams={searchParams}/>;
 if(id.length!==1)notFound();
 return <Entry params={Promise.resolve({id:id[0]})}/>;
}
export default function Page(props:Props){return <Suspense fallback={<Loading/>}><Dispatch {...props}/></Suspense>}

import {Suspense} from "react";
import {notFound} from "next/navigation";
import Collection from "../collection-view";
import Entry from "../entry-view";
import Loading from "../loading";
import {hadeethEncTitle} from "@/lib/hadeethenc-catalog";
export const metadata={title:hadeethEncTitle+" · DrashX",robots:{index:false,follow:false}};
type Props={params:Promise<{id?:string[]}>;searchParams:Promise<{category?:string|string[];q?:string|string[];page?:string|string[]}>};
async function Dispatch({params,searchParams}:Props){
 const {id}=await params;
 if(!id?.length)return <Collection searchParams={searchParams}/>;
 if(id.length!==1)notFound();
 return <Entry params={Promise.resolve({id:id[0]})}/>;
}
export default function Page(props:Props){return <Suspense fallback={<Loading/>}><Dispatch {...props}/></Suspense>}

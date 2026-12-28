import {noindexPublicMetadata} from "@/lib/public-page-metadata";
import {ResearchWorkspacePage} from "./research-workspace-page";
export const metadata=noindexPublicMetadata("Biblical maps and timelines · DrashX","Explore biblical places and historical events with maps and timelines.","/research/maps-timelines");
export default function Page({searchParams}:{searchParams:Promise<{place?:string|string[];view?:string|string[]}>}){return <ResearchWorkspacePage searchParams={searchParams}/>;}

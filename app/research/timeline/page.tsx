import {noindexPublicMetadata} from "@/lib/public-page-metadata";
import {ResearchWorkspacePage} from "../maps-timelines/research-workspace-page";
export const metadata=noindexPublicMetadata("Historical timeline · DrashX","Explore sourced historical events and dates.","/research/timeline");
export default function Page({searchParams}:{searchParams:Promise<{place?:string|string[];view?:string|string[]}>}){return <ResearchWorkspacePage searchParams={searchParams} resource="timeline"/>;}

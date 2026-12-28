import {noindexPublicMetadata} from "@/lib/public-page-metadata";
import {ResearchWorkspacePage} from "../maps-timelines/research-workspace-page";
export const metadata=noindexPublicMetadata("Biblical maps · DrashX","Explore historical places and geographic evidence.","/research/maps");
export default function Page({searchParams}:{searchParams:Promise<{place?:string|string[];view?:string|string[]}>}){return <ResearchWorkspacePage searchParams={searchParams} resource="map"/>;}

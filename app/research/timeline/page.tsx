import {publicMetadata} from "@/lib/public-page-metadata";
import {ResearchWorkspacePage} from "../maps-timelines/research-workspace-page";
export const metadata=publicMetadata("Bible and religious history timeline · DrashX","Follow biblical, Jewish, Christian, Islamic and Latter-day Saint history in date order, with sources.","/research/timeline");
export default function Page({searchParams}:{searchParams:Promise<{place?:string|string[];view?:string|string[]}>}){return <ResearchWorkspacePage searchParams={searchParams} resource="timeline"/>;}

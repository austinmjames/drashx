import {publicMetadata} from "@/lib/public-page-metadata";
import {ResearchWorkspacePage} from "../maps-timelines/research-workspace-page";
export const metadata=publicMetadata("Bible maps · DrashX","Find biblical places on a map, with the verses that name them and the source for each location.","/research/maps");
export default function Page({searchParams}:{searchParams:Promise<{place?:string|string[];view?:string|string[]}>}){return <ResearchWorkspacePage searchParams={searchParams} resource="map"/>;}

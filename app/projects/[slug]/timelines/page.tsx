import { pageFrame } from "@/app/components/page-frame";
import { PageHeader } from "@/app/components/page-header";
import {Suspense} from 'react';
import {notFound,redirect} from 'next/navigation';
import {currentUser} from '@/lib/supabase/server';
import {decodeTimelineData} from '@/lib/project-timelines';
import {usedResearch} from '@/lib/research-events-server';
import {ProjectLoading} from '@/app/components/project-loading';
import {TimelineEditor} from './timeline-editor';
export const metadata={title:'Project timelines · DrashX',robots:{index:false,follow:false}};
export default function Page({params}:{params:Promise<{slug:string}>}){return <Suspense fallback={<ProjectLoading view="detail"/>}><Content params={params}/></Suspense>}
async function Content({params}:{params:Promise<{slug:string}>}){
 if(process.env.DRASHX_PROJECT_TIMELINES_ENABLED!=='1')notFound();const {slug}=await params,{supabase,user}=await currentUser();if(!supabase||!user)redirect(`/login?next=/projects/${encodeURIComponent(slug)}/timelines`);
 const {data:project}=await supabase.from('projects').select('id,title').eq('slug',slug).maybeSingle();if(!project)notFound();
 const {data,error}=await supabase.rpc('my_project_timelines',{p_project:project.id});const timelines=error?null:decodeTimelineData(data);if(!timelines)notFound();
 const canPublish=process.env.DRASHX_PROJECT_RESEARCH_PUBLICATION_ENABLED==="1"&&(await supabase.rpc("project_research_publication_available",{p_project:project.id})).data===true;
 return <main className={pageFrame("split")}><PageHeader title="Project timelines" back={{href:`/projects/${encodeURIComponent(slug)}?tab=settings`,label:"Back to project settings"}}/><TimelineEditor slug={slug} initial={timelines} research={usedResearch(timelines.items)} canPublish={canPublish}/></main>;
}

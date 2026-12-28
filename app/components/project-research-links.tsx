import {headers} from "next/headers";
import {currentReaderProjects} from "@/lib/reader-projects";
import {ProjectResearchList} from "./project-research-list";
import {ActiveProjectResearchLinksClient} from "./active-project-research-links";
import {currentUser} from "@/lib/supabase/server";
import {projectToolsAvailable} from "@/lib/project-tools-server";
import {currentProjectResume, currentWorkspaceProject, projectResumeCookie} from "@/lib/project-resume";

export async function ProjectResearchLinks({projectId,slug,title,tools=false}:{projectId:number;slug:string;title?:string;tools?:boolean}){
 if(!tools&&process.env.DRASHX_PROJECT_MAPS_ENABLED!=="1"&&process.env.DRASHX_PROJECT_TIMELINES_ENABLED!=="1")return null;
 const {supabase,user}=await currentUser();if(!supabase||!user)return null;
 const [maps,timelines,toolbox]=await Promise.all([
  process.env.DRASHX_PROJECT_MAPS_ENABLED==="1"?supabase.rpc("project_maps_available",{p_project:projectId}):Promise.resolve({data:false,error:null}),
  process.env.DRASHX_PROJECT_TIMELINES_ENABLED==="1"?supabase.rpc("project_timelines_available"):Promise.resolve({data:false,error:null}),
  tools&&projectToolsAvailable(supabase,projectId)
 ]);
 return <ProjectResearchList slug={slug} title={title} maps={!maps.error&&maps.data===true} timelines={!timelines.error&&timelines.data===true} tools={!!toolbox}/>;
}
export async function ActiveProjectResearchLinks(){
 if(process.env.DRASHX_PROJECT_MAPS_ENABLED!=="1"&&process.env.DRASHX_PROJECT_TIMELINES_ENABLED!=="1")return null;
 const [{user},projects,resume,workspace,requestHeaders]=await Promise.all([currentUser(),currentReaderProjects(),currentProjectResume(),currentWorkspaceProject(),headers()]);
 if(!user||!projects.length)return null;
 return <ActiveProjectResearchLinksClient projects={projects} resumeSlug={resume?.project.slug??null} resumeHref={resume?.href??null} activeSlug={workspace?.slug??null} storageKey={projectResumeCookie(user.id)+":rail"} initialPath={requestHeaders.get("x-drashx-navigation-path")??"/research/resources"}/>;
}

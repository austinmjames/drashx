import Link from "next/link";
import {CalendarDays,ChevronRight,Map,Wrench} from "lucide-react";
import {currentUser} from "@/lib/supabase/server";
import {projectToolsAvailable} from "@/lib/project-tools-server";
import {currentProjectResume} from "@/lib/project-resume";

export async function ProjectResearchLinks({projectId,slug,title,tools=false}:{projectId:number;slug:string;title?:string;tools?:boolean}){
 if(!tools&&process.env.DRASHX_PROJECT_MAPS_ENABLED!=="1"&&process.env.DRASHX_PROJECT_TIMELINES_ENABLED!=="1")return null;
 const {supabase,user}=await currentUser();if(!supabase||!user)return null;
 const [maps,timelines,toolbox]=await Promise.all([
  process.env.DRASHX_PROJECT_MAPS_ENABLED==="1"?supabase.rpc("project_maps_available",{p_project:projectId}):Promise.resolve({data:false,error:null}),
  process.env.DRASHX_PROJECT_TIMELINES_ENABLED==="1"?supabase.rpc("project_timelines_available"):Promise.resolve({data:false,error:null}),
  tools&&projectToolsAvailable(supabase,projectId)
 ]);
 const links=[...(!maps.error&&maps.data===true?[{name:"Project maps",path:"maps",Icon:Map,description:"Create and compare possible locations and travel routes."}]:[]),...(!timelines.error&&timelines.data===true?[{name:"Project timelines",path:"timelines",Icon:CalendarDays,description:"Create, compare and adjust a project chronology."}]:[])];
 if(toolbox)links.push({name:"Project tools",path:"tools",Icon:Wrench,description:"Sources, glossary, translation checks, approvals and version history."});
 if(!links.length)return null;
 return <section aria-label="Project research" className="grid min-w-0 gap-2"><h2 className="text-sm font-medium text-fg-secondary">Project research{title?<> · <bdi>{title}</bdi></>:null}</h2><ul className="min-w-0 divide-y divide-border-subtle overflow-hidden rounded-2xl bg-md-surface-container">{links.map(({name,path,Icon,description})=><li key={path}><Link href={`/projects/${encodeURIComponent(slug)}/${path}`} prefetch={false} className="flex min-h-12 min-w-0 items-center gap-3 px-4 py-3 text-sm hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><Icon className="size-5 shrink-0 text-md-primary" aria-hidden="true"/><span className="grid min-w-0 flex-1 gap-0.5"><span className="font-medium">{name}</span><span className="text-xs text-fg-secondary">{description}</span></span><ChevronRight className="size-4 shrink-0 text-fg-secondary rtl:rotate-180" aria-hidden="true"/></Link></li>)}</ul></section>;
}
export async function ActiveProjectResearchLinks(){
 if(process.env.DRASHX_PROJECT_MAPS_ENABLED!=="1"&&process.env.DRASHX_PROJECT_TIMELINES_ENABLED!=="1")return null;
 const [{supabase,user},resume]=await Promise.all([currentUser(),currentProjectResume()]);if(!supabase||!user||!resume)return null;
 const {data,error}=await supabase.from("projects").select("id").eq("slug",resume.project.slug).maybeSingle();if(error||!data)return null;
 return <ProjectResearchLinks projectId={data.id} slug={resume.project.slug} title={resume.project.title}/>;
}

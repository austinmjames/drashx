import {countFeatureUse} from "@/lib/feature-use-server";
import { pageFrame } from "@/app/components/page-frame";
import { StatusNotice } from "@/app/components/status-notice";
import { PageHeader } from "@/app/components/page-header";
import {Suspense} from "react";
import {notFound,redirect} from "next/navigation";
import {currentUser} from "@/lib/supabase/server";
import {loadProjectMembership} from "@/lib/project-membership";
import {projectAccessFor} from "@/lib/project-access";
import {ProjectLoading} from "@/app/components/project-loading";
import {researchCatalog} from "@/lib/research-entity-catalog";
import {mapEvidence,type ProjectMap} from "@/lib/project-maps";
import type {MapRegion} from "@/lib/research-maps";
import mapLand from "@/data/research/map-land.json";
import mapWorld from "@/data/research/map-world.json";
import {MapEditor} from "./map-editor";
export const metadata={title:"Project maps · DrashX",robots:{index:false,follow:false}};
export default function Page({params}:{params:Promise<{slug:string}>}){return <Suspense fallback={<ProjectLoading view="detail"/>}><Content params={params}/></Suspense>}
async function Content({params}:{params:Promise<{slug:string}>}){
 if(process.env.DRASHX_PROJECT_MAPS_ENABLED!=="1")notFound();
 const {slug}=await params,{supabase,user}=await currentUser();
 if(!supabase||!user)redirect(`/login?next=/projects/${encodeURIComponent(slug)}/maps`);
 const {data:project}=await supabase.from("projects").select("id,title").eq("slug",slug).maybeSingle();
 if(!project)notFound();
 const {membership}=await loadProjectMembership(supabase,project.id,user.id);
 if(!membership||(await supabase.rpc("project_maps_available",{p_project:project.id})).data!==true)notFound();
 const {data,error}=await supabase.rpc("list_project_maps",{p_project:project.id});
 await countFeatureUse("maps");
 const canPublish=process.env.DRASHX_PROJECT_RESEARCH_PUBLICATION_ENABLED==="1"&&(await supabase.rpc("project_research_publication_available",{p_project:project.id})).data===true;
 return <main className={pageFrame("full")}>{error||!Array.isArray(data)?<><PageHeader title="Project maps" back={{href:`/projects/${encodeURIComponent(slug)}`,label:"Back to project"}}/><StatusNotice tone="error" retry>Maps could not be loaded.</StatusNotice></>:<MapEditor slug={slug} canPublish={canPublish} project={project.id} maps={data as ProjectMap[]} evidence={mapEvidence(researchCatalog().entities)} world={mapWorld.world as MapRegion} regions={mapLand.regions as MapRegion[]} canEdit={projectAccessFor(membership).canEditProject}/>}</main>
}

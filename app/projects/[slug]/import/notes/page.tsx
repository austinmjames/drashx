import type {Metadata} from "next";
import {Suspense} from "react";
import {notFound,redirect} from "next/navigation";
import {connection} from "next/server";
import {pageFrame} from "@/app/components/page-frame";
import {PageHeader} from "@/app/components/page-header";
import {ProOnly} from "@/app/components/pro-only";
import {ProjectLoading} from "@/app/components/project-loading";
import {StatusNotice} from "@/app/components/status-notice";
import {photoNotesEnabled} from "@/lib/photo-notes-feature";
import {projectAccessFor} from "@/lib/project-access";
import {loadImportPro} from "@/lib/project-import-pro";
import {loadProjectMembership} from "@/lib/project-membership";
import {readProjectVerseNumbering} from "@/lib/project-verse-numbering";
import {currentUser} from "@/lib/supabase/server";
import {NotesImport} from "./notes-import";

export const metadata:Metadata={title:"Handwritten notes · DrashX",robots:{index:false,follow:false}};
type Params=Promise<{slug:string}>;
async function Content({params}:{params:Params}){
 // The deployment may be built with photo notes off and enabled at request time.
 await connection();
 const [{slug},{supabase,user}]=await Promise.all([params,currentUser()]),path=`/projects/${encodeURIComponent(slug)}`;
 if(!photoNotesEnabled())notFound();
 if(!supabase||!user)redirect(`/login?next=${path}/import/notes`);
 const {data:project}=await supabase.from("projects").select("id,title").eq("slug",slug).maybeSingle();if(!project)notFound();
 const {membership}=await loadProjectMembership(supabase,project.id,user.id);
 if(!membership||!projectAccessFor(membership).allows("add_commentary"))notFound();
 const [numbering,pro,open]=await Promise.all([readProjectVerseNumbering(supabase,project.id),loadImportPro(supabase,project.id),supabase.rpc("project_import_commit_available",{p_project:project.id,p_kind:"commentary"})]);
 if(open.data!==true)notFound();
 return <main className={pageFrame()}><PageHeader title="Handwritten notes" back={{href:`${path}/import`,label:"Back to import"}}/>
  {pro===null?<StatusNotice tone="error" retry>Your access to importing could not be checked.</StatusNotice>:!pro?<ProOnly>Pro lets you add your handwritten notes to a project.</ProOnly>
   :<NotesImport path={path} projectTitle={project.title} numbering={numbering.value}/>}
 </main>;
}
export default function Page({params}:{params:Params}){return <Suspense fallback={<ProjectLoading view="detail"/>}><Content params={params}/></Suspense>;}

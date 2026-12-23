import { Suspense } from "react";
import { notFound,redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { loadProjectMembership } from "@/lib/project-membership";
import { projectAccessFor } from "@/lib/project-access";
import { readProjectVerseNumbering } from "@/lib/project-verse-numbering";
import { ProjectLoading } from "@/app/components/project-loading";
import { PageBackLink,pageBackTitleRowClass } from "@/app/components/page-back-link";
import type {ImportReceipt} from "@/lib/project-import-review";
import type {ProjectImportKind} from "@/lib/project-import-csv";
import { ImportReviewClient } from "./import-review-client";
export default function ImportPage({params}:{params:Promise<{slug:string}>}){
 return <Suspense fallback={<ProjectLoading view="detail"/>}><Content params={params}/></Suspense>;
}
async function Content({params}:{params:Promise<{slug:string}>}){
 if(process.env.DRASHX_PROJECT_IMPORT_PREVIEW_ENABLED!=="1")notFound();
 const {slug}=await params,{supabase,user}=await currentUser();
 if(!supabase||!user)redirect(`/login?next=/projects/${encodeURIComponent(slug)}/import`);
 const {data:project}=await supabase.from("projects").select("id,title,slug").eq("slug",slug).maybeSingle();if(!project)notFound();
 const {membership}=await loadProjectMembership(supabase,project.id,user.id);if(!membership)notFound();
 const access=projectAccessFor(membership),allowed:ProjectImportKind[]=[];
 if(access.allows("add_commentary"))allowed.push("commentary");if(access.allows("edit_translation"))allowed.push("translation");if(!allowed.length)notFound();
 const [numbering,capability]=await Promise.all([readProjectVerseNumbering(supabase,project.id),supabase.rpc("project_import_preview_available",{p_project:project.id})]);if(capability.error||capability.data!==true)notFound();
 const recent=process.env.DRASHX_PROJECT_IMPORT_COMMIT_ENABLED==="1"?await supabase.rpc("project_import_recent_receipt",{p_project:project.id}):null;
 const initialReceipt=recent&&!recent.error&&recent.data&&typeof recent.data.batchId==="string"&&Number.isSafeInteger(recent.data.count)&&recent.data.count>0&&typeof recent.data.undone==="boolean"&&typeof recent.data.undoAvailable==="boolean"?recent.data as ImportReceipt:null;
 return <main className="mx-auto grid w-full max-w-3xl min-w-0 gap-4 px-4 py-6 sm:px-6"><header className={pageBackTitleRowClass}><PageBackLink href={`/projects/${encodeURIComponent(slug)}?tab=settings`} label="Back to project settings"/><h1 className="text-2xl font-semibold">Import preview</h1></header><ImportReviewClient slug={slug} projectTitle={project.title} allowed={allowed} defaultNumbering={numbering.value} initialReceipt={initialReceipt}/></main>;
}

import { pageFrame } from "@/app/components/page-frame";
import { PageHeader } from "@/app/components/page-header";
import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight,NotebookPen } from "lucide-react";
import { photoNotesEnabled } from "@/lib/photo-notes-feature";
import { notFound,redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { loadProjectMembership } from "@/lib/project-membership";
import { projectAccessFor } from "@/lib/project-access";
import { readProjectVerseNumbering } from "@/lib/project-verse-numbering";
import { ProjectLoading } from "@/app/components/project-loading";
import type {ImportReceipt} from "@/lib/project-import-review";
import type {ProjectImportKind} from "@/lib/project-import-csv";
import { loadImportPro } from "@/lib/project-import-pro";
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
 const [numbering,pro,capability]=await Promise.all([readProjectVerseNumbering(supabase,project.id),loadImportPro(supabase,project.id),supabase.rpc("project_import_preview_available",{p_project:project.id})]);if(capability.error||capability.data!==true)notFound();
 const recent=process.env.DRASHX_PROJECT_IMPORT_COMMIT_ENABLED==="1"?await supabase.rpc("project_import_recent_receipt",{p_project:project.id}):null;
 const initialReceipt=recent&&!recent.error&&recent.data&&typeof recent.data.batchId==="string"&&Number.isSafeInteger(recent.data.count)&&recent.data.count>0&&typeof recent.data.undone==="boolean"&&typeof recent.data.undoAvailable==="boolean"?recent.data as ImportReceipt:null;
 return <main className={pageFrame()}><PageHeader title="Import preview" back={{href:`/projects/${encodeURIComponent(slug)}?tab=settings`,label:"Back to project settings"}}/>{photoNotesEnabled()&&access.allows("add_commentary")&&<Link prefetch={false} href={`/projects/${encodeURIComponent(slug)}/import/notes`} className="flex min-h-12 items-center gap-3 rounded-2xl bg-md-surface-container px-4 py-3 text-sm font-medium hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><NotebookPen className="size-4 shrink-0" strokeWidth={1.5} aria-hidden="true"/><span className="flex-1">Handwritten notes</span><ChevronRight className="size-4 shrink-0 rtl:rotate-180" aria-hidden="true"/></Link>}<ImportReviewClient pro={pro} slug={slug} projectTitle={project.title} allowed={allowed} defaultNumbering={numbering.value} initialReceipt={initialReceipt}/></main>;
}

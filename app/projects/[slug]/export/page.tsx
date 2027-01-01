import {countFeatureUse} from "@/lib/feature-use-server";
import { pageFrame } from "@/app/components/page-frame";
import { StatusNotice } from "@/app/components/status-notice";
import { PageHeader } from "@/app/components/page-header";
import { PageLoading } from "@/app/components/page-loading";
import {loadResearchExportPicker} from "@/lib/project-research-export-server";
import Link from "next/link";
import {SectionExportButton} from "@/app/components/section-export-button";
import {readSection} from "@/lib/section-reader";
import {parseSectionTarget} from "@/lib/project-section-translation";
import {loadProjectCredits} from "@/lib/publication-credit-data";
import {restoreContributorCredits} from "@/lib/publication-credits";
import { currentReaderProjects } from "@/lib/reader-projects";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import type { Metadata } from "next";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadExportArticlePicker, loadExportProject } from "@/lib/project-export-data";
import { readProjectBrowseTradition } from "@/lib/project-browse-tradition-server";
import { projectExportNaming } from "@/lib/project-browse-tradition";
import { loadAccountShell } from "@/lib/account-shell";
import { parseExportBookCoverage } from "@/lib/export-book-picker";
import { defaultsForExport, parseExportOptions } from "@/lib/project-export-options";
import { listEditions, projectToolsAvailable, readProjectDocument } from "@/lib/project-tools-server";
import { ExportStudio, type ExportTools } from "./studio";
import { loadPdfAllowance } from "@/lib/pdf-export-limit-server";
import { pdfAllowanceText } from "@/lib/pdf-export-limit";

export const metadata: Metadata = { title:"PDF export · DrashX", robots:{index:false,follow:false} };

export default function ProjectExportPage({ params,searchParams }: { params: Promise<{slug: string}>;searchParams:Promise<{mode?:string}> }) {
  return <Suspense fallback={<PageLoading title="Export" shape="export" back />}>
    <ProjectExport params={params} searchParams={searchParams}/>
  </Suspense>;
}

async function ProjectExport({params,searchParams}: {params: Promise<{slug: string}>;searchParams:Promise<{mode?:string}>}) {
  // Supabase computes session expiry; defer it to an actual request.
  await connection();
  const {slug} = await params;
  const [access,directory] = await Promise.all([loadExportProject(slug),currentReaderProjects()]);
  if (access.kind === "auth") redirect(`/login?next=${encodeURIComponent(`/projects/${slug}/export`)}`);
  if (access.kind === "missing") notFound();
  await countFeatureUse("export");
  const sectionStart=directory.find(project=>project.slug===slug)?.sectionStartHref;
  const sectionParts=sectionStart?.split("/sections/")[1]?.split("/")??[];
  const sectionTarget=sectionParts.length>1?parseSectionTarget(sectionParts[0],sectionParts.slice(1).join("/")):null;
  if(sectionTarget&&(await searchParams).mode!=="verses"){
    const [source,allowance]=await Promise.all([readSection(sectionTarget.work,[],1),loadPdfAllowance(access.supabase,access.project.id)]);
    return <main className={pageFrame()}>
     <PageHeader title="Export" back={{href:`/projects/${slug}`,label:"Back to project"}}/>
     {source.kind==="ok"?<section className="grid gap-3 rounded-2xl bg-md-surface-container p-4"><h2 className="text-lg font-semibold">{source.work.title}</h2><p className="text-sm text-fg-secondary">The original text with your saved translations. Sections without a translation are marked.</p>{allowance&&<p className="text-sm text-fg-secondary">{pdfAllowanceText(allowance)} A single section is not counted.</p>}<SectionExportButton href={`/projects/${slug}/sections/export?work=${source.work.id}`} label="Export work (PDF)"/><Link href={sectionStart!} className="text-sm text-md-primary underline">Choose an individual section</Link></section>:<StatusNotice tone="error" retry>The source could not be loaded.</StatusNotice>}
     <Link href={`/projects/${slug}/export?mode=verses`} className="inline-flex min-h-11 items-center text-sm text-md-primary underline">Review credits and chapter-and-verse export</Link>
    </main>;
  }
  const [account, coverageResponse, articlePicker,creditCatalog,researchPicker,tools,projectTradition,pdfAllowance] = await Promise.all([
    loadAccountShell(), access.supabase.rpc("project_progress",{p_project_id:access.project.id}),
    loadExportArticlePicker(access.supabase,access.project.id,access.books).catch(()=>null),
    loadProjectCredits(access.supabase,access.project.id),
    loadResearchExportPicker(access.supabase,access.project.id),
    loadExportTools(access.supabase,access.project.id,access.isAdmin),
    readProjectBrowseTradition(access.supabase,access.project.id),
    loadPdfAllowance(access.supabase,access.project.id),
  ]);
  const coverage = coverageResponse.error ? null : parseExportBookCoverage(coverageResponse.data);
  const defaults = defaultsForExport(access.project.title, access.legacyIds);
  const stored = access.project.export_settings;
  const saved = parseExportOptions(
    stored && typeof stored === "object" && !Array.isArray(stored) ? { bookIds: access.legacyIds, ...stored } : stored,
    access.books, true, access.numbering,
  );
  return <main className="mx-auto flex w-full max-w-[96rem] flex-1 flex-col gap-4 px-4 py-4 sm:px-6 sm:py-6">
    <PageHeader title="Export" back={{href:`/projects/${slug}`,label:"Back to project"}}/>
    {access.books.length ? <ExportStudio options={restoreContributorCredits(typeof saved==="string"?defaults:saved,creditCatalog)} books={access.books}
      coverage={coverage} readerNaming={projectExportNaming(projectTradition.value,account.readerNaming)} projectNamingInherited={projectTradition.value!==null} projectNumbering={access.numbering} taxonomy={access.taxonomy}
      articlePicker={articlePicker} researchPicker={researchPicker} tools={tools} pdfAllowance={pdfAllowance} creditCatalog={creditCatalog} isOwner={access.isOwner} canEdit={access.canEdit} endpoint={`/projects/${slug}/export/pdf`}/> : <p>No books are available to export yet.</p>}
  </main>;
}

async function loadExportTools(db: SupabaseClient, project: number, canRecord: boolean): Promise<ExportTools | null> {
  if (!await projectToolsAvailable(db, project)) return null;
  const [layouts, editions] = await Promise.all([readProjectDocument(db, project, "layouts"), listEditions(db, project)]);
  return { project, layouts, editions, canRecord };
}

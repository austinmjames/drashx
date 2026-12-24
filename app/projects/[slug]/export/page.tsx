import {loadResearchExportPicker} from "@/lib/project-research-export-server";
import Link from "next/link";
import {SectionExportButton} from "@/app/components/section-export-button";
import {readSection} from "@/lib/section-reader";
import {parseSectionTarget} from "@/lib/project-section-translation";
import {loadProjectCredits} from "@/lib/publication-credit-data";
import {restoreContributorCredits} from "@/lib/publication-credits";
import { ProjectBadge } from "@/app/components/project-badge";
import { currentReaderProjects } from "@/lib/reader-projects";
import { PageBackLink, pageBackTitleRowClass } from "@/app/components/page-back-link";
import { FileDown, LibraryBig, Lock } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import type { Metadata } from "next";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Skeleton } from "@/app/components/skeleton";
import { loadExportArticlePicker, loadExportProject } from "@/lib/project-export-data";
import { loadAccountShell } from "@/lib/account-shell";
import { parseExportBookCoverage } from "@/lib/export-book-picker";
import { defaultsForExport, parseExportOptions } from "@/lib/project-export-options";
import { listEditions, projectToolsAvailable, readProjectDocument } from "@/lib/project-tools-server";
import { ExportStudio, type ExportTools } from "./studio";

export const metadata: Metadata = { title:"PDF export · DrashX", robots:{index:false,follow:false} };

export default function ProjectExportPage({ params,searchParams }: { params: Promise<{slug: string}>;searchParams:Promise<{mode?:string}> }) {
  return <Suspense fallback={<main className="mx-auto grid w-full max-w-6xl gap-4 p-6" aria-busy="true"><Skeleton className="h-10 w-64"/><Skeleton className="h-48 w-full"/></main>}>
    <ProjectExport params={params} searchParams={searchParams}/>
  </Suspense>;
}

async function ProjectExport({params,searchParams}: {params: Promise<{slug: string}>;searchParams:Promise<{mode?:string}>}) {
  // Supabase computes session expiry; defer it to an actual request.
  await connection();
  const {slug} = await params;
  const [access,directory] = await Promise.all([loadExportProject(slug),currentReaderProjects()]);
  const badge=directory.find(project=>project.slug===slug)?.badge;
  if (access.kind === "auth") redirect(`/login?next=${encodeURIComponent(`/projects/${slug}/export`)}`);
  if (access.kind === "missing") notFound();
  const sectionStart=directory.find(project=>project.slug===slug)?.sectionStartHref;
  const sectionParts=sectionStart?.split("/sections/")[1]?.split("/")??[];
  const sectionTarget=sectionParts.length>1?parseSectionTarget(sectionParts[0],sectionParts.slice(1).join("/")):null;
  if(sectionTarget&&(await searchParams).mode!=="verses"){
    const source=await readSection(sectionTarget.work,[],1);
    return <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 py-8 sm:px-6">
     <div className={pageBackTitleRowClass}><PageBackLink href={`/projects/${slug}`} label="Back to project"/><h1 className="text-2xl font-semibold">Export</h1></div>
     {source.kind==="ok"?<section className="grid gap-3 rounded-2xl bg-md-surface-container p-4"><h2 className="text-lg font-semibold">{source.work.title}</h2><p className="text-sm text-fg-secondary">Export the original text and your saved project translations. Untranslated sections remain identified; attribution and approved credits are included. Large works can be exported one section at a time.</p><SectionExportButton href={`/projects/${slug}/sections/export?work=${source.work.id}`} label="Export work (PDF)"/><Link href={sectionStart!} className="text-sm text-md-primary underline">Choose an individual section</Link></section>:<p>The source could not be loaded. Try again later.</p>}
     <Link href={`/projects/${slug}/export?mode=verses`} className="inline-flex min-h-11 items-center text-sm text-md-primary underline">Review credits and chapter-and-verse export</Link>
    </main>;
  }
  const [account, coverageResponse, articlePicker,creditCatalog,researchPicker,tools] = await Promise.all([
    loadAccountShell(), access.supabase.rpc("project_progress",{p_project_id:access.project.id}),
    loadExportArticlePicker(access.supabase,access.project.id,access.books).catch(()=>null),
    loadProjectCredits(access.supabase,access.project.id),
    loadResearchExportPicker(access.supabase,access.project.id),
    loadExportTools(access.supabase,access.project.id,access.isAdmin),
  ]);
  const coverage = coverageResponse.error ? null : parseExportBookCoverage(coverageResponse.data);
  const defaults = defaultsForExport(access.project.title, access.legacyIds);
  const stored = access.project.export_settings;
  const saved = parseExportOptions(
    stored && typeof stored === "object" && !Array.isArray(stored) ? { bookIds: access.legacyIds, ...stored } : stored,
    access.books, true, access.numbering,
  );
  return <main className="mx-auto flex w-full max-w-[96rem] flex-1 flex-col gap-6 px-4 py-8 md:px-6">
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className={pageBackTitleRowClass}>
          <PageBackLink href={`/projects/${slug}`} label="Back to project" />
          <h1 className="flex items-center gap-2 text-2xl font-semibold"><FileDown aria-hidden="true" className="size-5" /> Export</h1>
        </div>
        <button type="button" disabled aria-label="Published Editions unavailable" title="Published Editions unavailable"
          className="relative inline-flex min-h-11 items-center gap-2 rounded-full border border-border-subtle px-3 text-sm text-fg-secondary opacity-65">
          <LibraryBig aria-hidden="true" className="size-4" /> Published Editions <Lock aria-hidden="true" className="size-3"/>
        </button>
      </div>
      <p className="flex min-w-0 items-center gap-2 text-fg-secondary"><ProjectBadge slug={slug} name={access.project.title} badge={badge}/><bdi className="min-w-0 wrap-anywhere">{access.project.title}</bdi></p>
      <p className="text-fg-secondary">Choose your content and layout, then preview a KDP hardcover or download a standard PDF if it falls outside the hardcover page limits.</p>
    </div>
    {access.books.length ? <ExportStudio options={restoreContributorCredits(typeof saved==="string"?defaults:saved,creditCatalog)} books={access.books}
      coverage={coverage} readerNaming={account.readerNaming} projectNumbering={access.numbering} taxonomy={access.taxonomy}
      articlePicker={articlePicker} researchPicker={researchPicker} tools={tools} creditCatalog={creditCatalog} isOwner={access.isOwner} canEdit={access.canEdit} endpoint={`/projects/${slug}/export/pdf`}/> : <p>No books are available to export yet.</p>}
  </main>;
}

async function loadExportTools(db: SupabaseClient, project: number, canRecord: boolean): Promise<ExportTools | null> {
  if (!await projectToolsAvailable(db, project)) return null;
  const [layouts, editions] = await Promise.all([readProjectDocument(db, project, "layouts"), listEditions(db, project)]);
  return { project, layouts, editions, canRecord };
}

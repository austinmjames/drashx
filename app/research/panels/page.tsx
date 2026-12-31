import { noindexPublicMetadata } from "@/lib/public-page-metadata";
import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/app/components/page-header";
import { Skeleton } from "@/app/components/skeleton";
import { loadAccountShell } from "@/lib/account-shell";
import type { PanelPlace } from "@/lib/research-panels";
import { parseReference } from "@/lib/references";
import { findCatalogBook } from "@/lib/scripture";
import { ResearchPanels } from "./research-panels";
import { StudioShell } from "@/app/projects/[slug]/commentary/[book]/[chapter]/studio-shell";
import { readProjectVersePanel } from "@/app/projects/[slug]/commentary/[book]/[chapter]/chapter-batch";
import { LiveCommentaryOrder } from "@/app/projects/[slug]/commentary/[book]/[chapter]/order-live";
import { guestReaderDraftsEnabled } from "@/lib/guest-reader-feature";
import { currentWorkspaceProject } from "@/lib/project-resume";
import { currentReaderProjects } from "@/lib/reader-projects";
import { readerFontClass } from "@/lib/reader-fonts";
import { relatedTraditions, researchCollection } from "@/lib/related-passage-collection";
import { currentUser } from "@/lib/supabase/server";
import { loadOpeningTradition } from "@/lib/timeline-religion-server";

export const metadata: Metadata = noindexPublicMetadata("Two passages · DrashX", "Read and compare two Scripture passages side by side.", "/research/panels");
type Query = Record<string, string | string[] | undefined>;
const text = (value: string | string[] | undefined) => typeof value === "string" ? value.slice(0, 100) : "";

function place(value: string): PanelPlace | null {
  const ref = value ? parseReference(value.replaceAll("-", " ")) ?? parseReference(value) : null, book = ref && findCatalogBook(ref.slug);
  if (!book) return null;
  const chapter = ref.chapter ?? book.chapters[0];
  return book.chapters.includes(chapter) ? { slug: book.slug, chapter, verse: ref.verseStart } : null;
}

export default function Page({ searchParams }: { searchParams: Promise<Query> }) {
  return <main className={`flex w-full min-w-0 flex-1 flex-col py-2 ${readerFontClass}`}>
    <Suspense fallback={<div aria-busy="true" className="grid gap-2 px-2 sm:px-6"><PageHeader title="Two passages" back={{ href: "/research/resources", label: "Back to Resources" }} /><div className="grid gap-2 md:grid-cols-2"><Skeleton className="h-72 w-full" /><Skeleton className="h-72 w-full" /></div></div>}><Panels searchParams={searchParams} /></Suspense>
  </main>;
}
async function Panels({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams;
  const [{ readerNaming }, { user, supabase }, project, projects, tradition] = await Promise.all([loadAccountShell(), currentUser(), currentWorkspaceProject(), currentReaderProjects(), loadOpeningTradition(relatedTraditions)]);
  const left = place(text(query.left)) ?? { slug: "genesis", chapter: 1, verse: null }, right = place(text(query.right)) ?? left;
  const passages = <ResearchPanels naming={readerNaming} start={{ linked: query.linked !== "0", left, right, moved: null }}
    startTexts={{ left: text(query["left-text"]) || "original", right: text(query["right-text"]) || "translation" }} />;
  // The reader's own commentary panel (AUS-302): the open project's, or an invitation to start one.
  const shell = <StudioShell key={project?.slug ?? "none"} pair naming={readerNaming} researchScope={researchCollection(tradition)} reader={passages} notebook={user && !user.is_anonymous ? user.id : undefined} receiptAccount={user?.id} guestDrafts={guestReaderDraftsEnabled()}
    {...project ? { project: project.slug, projectIdentity: project, projectDirectory: projects, panels: {}, readPanel: readProjectVersePanel } : {}} />;
  const { data } = project && supabase ? await supabase.from("projects").select("id").eq("slug", project.slug).maybeSingle() : { data: null };
  return data ? <LiveCommentaryOrder projectId={data.id}>{shell}</LiveCommentaryOrder> : shell;
}

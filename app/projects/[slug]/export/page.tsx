import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import type { Metadata } from "next";
import { Skeleton } from "@/app/components/skeleton";
import { loadExportProject } from "@/lib/project-export-data";
import { defaultsForExport, parseExportOptions } from "@/lib/project-export-options";
import { ExportStudio } from "./studio";

export const metadata: Metadata = { title:"KDP hardcover export · DrashX", robots:{index:false,follow:false} };

export default function ProjectExportPage({ params }: { params: Promise<{slug: string}> }) {
  return <Suspense fallback={<main className="mx-auto grid w-full max-w-6xl gap-4 p-6" aria-busy="true"><Skeleton className="h-10 w-64"/><Skeleton className="h-48 w-full"/></main>}>
    <ProjectExport params={params}/>
  </Suspense>;
}

async function ProjectExport({params}: {params: Promise<{slug: string}>}) {
  // Supabase computes session expiry; defer it to an actual request.
  await connection();
  const {slug} = await params;
  const access = await loadExportProject(slug);
  if (access.kind === "auth") redirect(`/login?next=${encodeURIComponent(`/projects/${slug}/export`)}`);
  if (access.kind === "missing") notFound();
  const defaults = defaultsForExport(access.project.title,access.books);
  const saved = parseExportOptions(access.project.export_settings,access.books);
  return <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 md:px-6">
    <Link className="inline-flex min-h-11 w-fit items-center underline" href={`/projects/${slug}`}>Back to project</Link>
    <div>
      <h1 className="text-2xl font-semibold">KDP hardcover export</h1>
      <p className="text-fg-secondary">{access.project.title}</p>
    </div>
    <p className="rounded-xl border border-border-subtle p-4 md:hidden">Open this project on a computer or tablet to build a PDF.</p>
    <div className="hidden md:block">
      {access.books.length ? <ExportStudio options={typeof saved === "string" ? defaults : saved} books={access.books} canEdit={access.canEdit} endpoint={`/projects/${slug}/export/pdf`}/> : <p>Add a book to this project before exporting.</p>}
    </div>
  </main>;
}

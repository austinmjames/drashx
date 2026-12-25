import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PageHeader } from "@/app/components/page-header";
import { ProOnly } from "@/app/components/pro-only";
import { ProjectLoading } from "@/app/components/project-loading";
import { currentUser } from "@/lib/supabase/server";
import { decodeImportAccess, decodeImportSources, WORK_KINDS, workSummary, type ImportSource } from "@/lib/work-import";
import { DeleteSavedCopy } from "./delete-saved-copy";
import { ImportPlanner } from "./import-planner";

export const metadata: Metadata = { title: "Import my work · DrashX", robots: { index: false, follow: false } };

function FreeImport({ saved }: { saved: ImportSource[] }) {
  return <>
    <ProOnly>Pro lets you start a new project from the commentary, translations and articles you wrote in others.</ProOnly>
    {saved.length > 0 && <section aria-labelledby="saved-copies" className="grid min-w-0 gap-1"><h2 id="saved-copies" className="text-base font-semibold">Saved from projects you left</h2>
      <ul className="divide-y divide-border-subtle">{saved.map(source => <li key={source.source} className="flex min-h-14 min-w-0 items-center gap-1 py-1">
        <span className="grid min-w-0 flex-1"><span dir="auto" className="text-sm font-medium wrap-anywhere">{source.title}</span><span className="text-xs text-fg-secondary">{workSummary(source)}</span></span><DeleteSavedCopy source={source} />
      </li>)}</ul></section>}
  </>;
}
async function Content() {
  const { supabase, user } = await currentUser();
  if (!supabase || !user) redirect("/login?next=/projects/import");
  const [{ data, error }, access] = await Promise.all([supabase.rpc("my_import_sources"), supabase.rpc("my_work_import_access")]);
  const sources = error ? null : decodeImportSources(data), allowed = access.error ? null : decodeImportAccess(access.data);
  if (!sources || !allowed) notFound();
  const usable = sources.filter(source => WORK_KINDS.some(kind => source[kind] > 0));
  return <main className="mx-auto grid w-full max-w-2xl min-w-0 flex-1 content-start gap-5 px-4 py-8 sm:px-6">
    <PageHeader title="Import my work" back={{ href: "/projects/new", label: "Back to New project" }} />
    {!allowed.pro ? <FreeImport saved={usable.filter(source => source.savedAt)} /> : usable.length ? <ImportPlanner sources={usable} /> : <p className="text-sm text-fg-secondary">You have not written anything in a project yet.</p>}
  </main>;
}
export default function Page() {
  return <Suspense fallback={<ProjectLoading view="create" />}><Content /></Suspense>;
}

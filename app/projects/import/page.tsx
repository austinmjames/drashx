import type { Metadata } from "next";
import Link from "next/link";
import { Gem } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { actionButtonClass } from "@/app/components/action-button";
import { PageHeader } from "@/app/components/page-header";
import { ProjectLoading } from "@/app/components/project-loading";
import { currentUser } from "@/lib/supabase/server";
import { decodeImportAccess, decodeImportSources, WORK_KINDS, workSummary, type ImportSource } from "@/lib/work-import";
import { DeleteSavedCopy } from "./delete-saved-copy";
import { ImportPlanner } from "./import-planner";

export const metadata: Metadata = { title: "Import my work · DrashX", robots: { index: false, follow: false } };

function ProOnly({ saved }: { saved: ImportSource[] }) {
  return <>
    <section className="grid justify-items-start gap-3 rounded-2xl bg-md-surface-container p-4">
      <p className="text-sm">Pro lets you start a new project from the commentary, translations and articles you wrote in others.</p>
      <Link href="/pricing" className={actionButtonClass("primary")}><Gem className="size-4" aria-hidden="true" />See Pro</Link>
    </section>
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
    {!allowed.pro ? <ProOnly saved={usable.filter(source => source.savedAt)} /> : usable.length ? <ImportPlanner sources={usable} /> : <p className="text-sm text-fg-secondary">You have not written anything in a project yet.</p>}
  </main>;
}
export default function Page() {
  return <Suspense fallback={<ProjectLoading view="create" />}><Content /></Suspense>;
}

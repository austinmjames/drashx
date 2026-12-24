import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PageHeader } from "@/app/components/page-header";
import { ProjectLoading } from "@/app/components/project-loading";
import { currentUser } from "@/lib/supabase/server";
import { decodeImportSources, WORK_KINDS } from "@/lib/work-import";
import { ImportPlanner } from "./import-planner";

export const metadata: Metadata = { title: "Import my work · DrashX", robots: { index: false, follow: false } };

async function Content() {
  const { supabase, user } = await currentUser();
  if (!supabase || !user) redirect("/login?next=/projects/import");
  const { data, error } = await supabase.rpc("my_import_sources");
  const sources = error ? null : decodeImportSources(data);
  if (!sources) notFound();
  const usable = sources.filter(source => WORK_KINDS.some(kind => source[kind] > 0));
  return <main className="mx-auto grid w-full max-w-2xl min-w-0 flex-1 content-start gap-5 px-4 py-8 sm:px-6">
    <PageHeader title="Import my work" back={{ href: "/projects/new", label: "Back to New project" }} />
    {usable.length ? <ImportPlanner sources={usable} /> : <p className="text-sm text-fg-secondary">You have not written anything in a project yet.</p>}
  </main>;
}
export default function Page() {
  return <Suspense fallback={<ProjectLoading view="create" />}><Content /></Suspense>;
}

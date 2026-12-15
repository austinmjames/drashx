import { ArrowLeft, FolderPlus } from "lucide-react";
import { accountButtonClass, accountControlClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import { LegalFormError } from "@/app/components/legal-form-error";
import { Skeleton } from "@/app/components/skeleton";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createProject } from "@/app/actions/projects";
import { NotConfigured } from "@/app/components/not-configured";
import type { CatalogBook } from "@/app/projects/book-picker";
import { ProjectBookChoices } from "./project-book-choices";
import { supabaseEnv } from "@/lib/supabase/env";
import { currentUser } from "@/lib/supabase/server";

export default function NewProjectPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-16" aria-busy="true"><Skeleton className="h-11 w-40" /><Skeleton className="h-20 w-full" /><Skeleton className="h-24 w-full" /></main>}>
      <NewProject searchParams={searchParams} />
    </Suspense>
  );
}

async function NewProject({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  if (!supabaseEnv().configured) {
    return (
      <main className="mx-auto w-full max-w-2xl px-6 py-16">
        <NotConfigured />
      </main>
    );
  }
  const { supabase, user } = await currentUser();
  if (!supabase || !user) redirect("/login?next=/projects/new");

  const { data: works } = await supabase.from("works").select("id, title, sort_order").order("sort_order");
  const { data: books } = await supabase
    .from("books")
    .select("id, title, osis_code, sort_order, work_id")
    .order("sort_order");
  const catalog: CatalogBook[] = (books ?? []).map((book) => ({
    id: book.id as number,
    title: book.title as string,
    osisCode: book.osis_code as string,
    sortOrder: book.sort_order as number,
    workId: book.work_id as number,
    workTitle: (works ?? []).find((work) => work.id === book.work_id)?.title ?? "Books",
  }));

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4 py-8 sm:px-6 sm:py-16">
      <Link href="/projects" className={`${accountSecondaryButtonClass} w-fit`}>
        <ArrowLeft aria-hidden="true" className="size-4" /> Back to projects
      </Link>
      <h1 className="font-display text-[28px] font-semibold">New project</h1>
      {params.error === "invalid" ? <LegalFormError>Add a name and choose at least one book.</LegalFormError> : null}
      {params.error === "save" ? <LegalFormError>The project could not be saved. Please try again.</LegalFormError> : null}
      {catalog.length ? (
        <form action={createProject} className="flex flex-col gap-4">
          <label className="grid gap-1 text-sm font-medium">
            Project name
            <input name="title" required className={accountControlClass} />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Description (optional)
            <textarea name="description" rows={3} className={`${accountControlClass} py-2`} />
          </label>
          <ProjectBookChoices books={catalog} />
          <button type="submit" className={`${accountButtonClass} w-full sm:w-fit`}>
            <FolderPlus aria-hidden="true" className="size-4" /> Create project
          </button>
        </form>
      ) : <LegalFormError>No books are available right now. Try again in a moment.</LegalFormError>}
    </main>
  );
}

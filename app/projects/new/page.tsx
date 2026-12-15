import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createProject } from "@/app/actions/projects";
import { NotConfigured } from "@/app/components/not-configured";
import { BookPicker, type CatalogBook } from "@/app/projects/book-picker";
import { supabaseEnv } from "@/lib/supabase/env";
import { currentUser } from "@/lib/supabase/server";

export default function NewProjectPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<main className="mx-auto w-full max-w-2xl px-6 py-16">Loading…</main>}>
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
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-16">
      <h1 className="text-2xl font-semibold">New project</h1>
      <div className="flex flex-col gap-3 md:hidden">
        <p className="text-sm text-fg-secondary">Create projects on a tablet or desktop.</p>
        <Link href="/projects" className="inline-flex min-h-11 w-fit items-center underline">Back to projects</Link>
      </div>
      {params.error === "invalid" ? (
        <p className="hidden text-sm text-red-700 md:block dark:text-red-400">Add a name and choose at least one book.</p>
      ) : null}
      {params.error === "save" ? (
        <p className="hidden text-sm text-red-700 md:block dark:text-red-400">The project could not be saved.</p>
      ) : null}
      <form action={createProject} className="hidden flex-col gap-4 md:flex">
        <label className="flex flex-col gap-1 text-sm">
          Name
          <input
            name="title"
            required
            className="rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Description
          <textarea
            name="description"
            rows={3}
            className="rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
          />
        </label>
        <BookPicker books={catalog} selected={["Gen", "Matt"]} />
        <button
          type="submit"
          className="w-fit rounded bg-zinc-900 px-4 py-2 text-sm text-white dark:bg-zinc-100 dark:text-zinc-900"
        >
          Create project
        </button>
      </form>
    </main>
  );
}

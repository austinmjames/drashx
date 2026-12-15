import { FolderPlus } from "lucide-react";
import { accountButtonClass } from "@/app/components/account-fields";
import { Skeleton } from "@/app/components/skeleton";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { NotConfigured } from "@/app/components/not-configured";
import { supabaseEnv } from "@/lib/supabase/env";
import { currentUser } from "@/lib/supabase/server";

export default function ProjectsPage() {
  return (
    <Suspense fallback={<main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-16" aria-busy="true"><Skeleton className="h-11 w-full" /><Skeleton className="h-20 w-full" /></main>}>
      <ProjectList />
    </Suspense>
  );
}

async function ProjectList() {
  if (!supabaseEnv().configured) {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-16">
        <h1 className="text-2xl font-semibold">Projects</h1>
        <NotConfigured />
      </main>
    );
  }

  const { supabase, user } = await currentUser();
  if (!supabase || !user) redirect("/login?next=/projects");
  await supabase.rpc("accept_my_invites");

  const { data: memberships } = await supabase
    .from("project_members")
    .select("role, project_id")
    .eq("user_id", user.id);
  const ids = (memberships ?? []).map((row) => row.project_id as number);
  const { data: projects } = ids.length
    ? await supabase
        .from("projects")
        .select("id, slug, title, description")
        .in("id", ids)
        .order("updated_at", { ascending: false })
    : { data: [] };
  const roleByProject = new Map(
    (memberships ?? []).map((row) => [row.project_id as number, row.role as string]),
  );

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-16">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Projects</h1>
        <Link
          href="/projects/new"
          className={accountButtonClass}
        >
          <FolderPlus aria-hidden="true" className="size-4" /> New project
        </Link>
      </div>
      {(projects ?? []).length === 0 ? (
        <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          You are not in a project yet. Create one, or open an invite link sent by an owner.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {(projects ?? []).map((project) => (
            <li key={project.id} className="rounded border border-zinc-200 p-4 dark:border-zinc-800">
              <Link href={`/projects/${project.slug}`} className="inline-flex min-h-11 min-w-11 max-w-full items-center font-medium underline [overflow-wrap:anywhere]">
                {project.title}
              </Link>
              <p className="mt-1 text-sm capitalize text-zinc-500">
                {roleByProject.get(project.id as number)}
              </p>
              {project.description ? (
                <p className="mt-2 text-sm leading-6">{project.description}</p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

import { ProjectBadge } from "@/app/components/project-badge";
import { currentReaderProjects } from "@/lib/reader-projects";
import { FolderPlus } from "lucide-react";
import { accountButtonClass } from "@/app/components/account-fields";
import { ProjectLoading } from "@/app/components/project-loading";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { NotConfigured } from "@/app/components/not-configured";
import { PROJECT_ACCESS_LABELS, projectAccessFor } from "@/lib/project-access";
import { loadOwnProjectMemberships } from "@/lib/project-membership";
import { supabaseEnv } from "@/lib/supabase/env";
import { currentUser } from "@/lib/supabase/server";

export default function ProjectsPage() {
  return (
    <Suspense fallback={<ProjectLoading view="list" />}>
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

  const memberships = await loadOwnProjectMemberships(supabase, user.id);
  const ids = (memberships ?? []).map((row) => row.project_id as number);
  const [{ data: projects }, directory] = await Promise.all([ids.length
    ? supabase
        .from("projects")
        .select("id, slug, title, description")
        .in("id", ids)
        .order("updated_at", { ascending: false })
    : { data: [] }, currentReaderProjects()]);
  const badges = new Map(directory.map(project => [project.slug, project.badge]));
  const roleByProject = new Map(
    memberships.map((row) => [row.project_id as number, PROJECT_ACCESS_LABELS[projectAccessFor(row).level]]),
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
        <p className="text-sm leading-6 text-fg-secondary">
          You are not in a project yet. Create one, or open an invite link sent by an owner.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {(projects ?? []).map((project) => (
            <li key={project.id} className="rounded-[1.25rem] bg-md-surface-container p-4">
              <Link href={`/projects/${project.slug}`} className="inline-flex min-h-12 min-w-12 max-w-full items-center gap-2 rounded-lg font-medium text-md-primary [overflow-wrap:anywhere] hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring">
                <ProjectBadge slug={project.slug} badge={badges.get(project.slug)} />
                <bdi className="min-w-0">{project.title}</bdi>
              </Link>
              <p className="mt-1 text-sm capitalize text-fg-secondary">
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

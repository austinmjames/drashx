import {LandingReferralReminder} from "@/app/components/landing-referral-reminder";
import {loadInviteCreditOptions} from "@/lib/publication-credit-data";
import { ProjectBadge } from "@/app/components/project-badge";
import { currentReaderProjects } from "@/lib/reader-projects";
import { FolderPlus, Mail } from "lucide-react";
import { ProjectInvitationResponse } from "@/app/components/project-invitation-response";
import { StatusNotice } from "@/app/components/status-notice";
import { decodeInboundInvitations, formatInvitationExpiry } from "@/lib/project-invitations";
import { accountButtonClass } from "@/app/components/account-fields";
import { ProjectLoading } from "@/app/components/project-loading";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { NotConfigured } from "@/app/components/not-configured";
import { PROJECT_ACCESS_LABELS, PROJECT_PERMISSION_LABELS, projectAccessFor } from "@/lib/project-access";
import { loadOwnProjectMemberships } from "@/lib/project-membership";
import { supabaseEnv } from "@/lib/supabase/env";
import { currentUser } from "@/lib/supabase/server";

export default function ProjectsPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  return (
    <Suspense fallback={<ProjectLoading view="list" />}>
      <ProjectList searchParams={searchParams}/>
    </Suspense>
  );
}

async function ProjectList({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  // The build-time environment can differ from the running deployment. Do not
  // pre-render the unconfigured fallback into an authenticated request shell.
  await connection();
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

  const [memberships,invitesResult,query]=await Promise.all([loadOwnProjectMemberships(supabase,user.id),supabase.rpc("my_project_invitations"),searchParams]);
  const invitations=decodeInboundInvitations(invitesResult.data);
  const creditOptions=invitations.length?await loadInviteCreditOptions(supabase):null;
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
      {!invitations.length&&!query.inviteResponse&&<Suspense fallback={null}><LandingReferralReminder landing="/projects"/></Suspense>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Projects</h1>
        <Link
          href="/projects/new"
          className={accountButtonClass}
        >
          <FolderPlus aria-hidden="true" className="size-4" /> New project
        </Link>
      </div>
      {(invitations.length>0||query.inviteResponse)&&<section id="invitations" aria-labelledby="invitations-title" className="grid min-w-0 gap-3 scroll-mt-32">
        <h2 id="invitations-title" className="flex items-center gap-2 text-base font-semibold"><Mail aria-hidden="true" className="size-5"/>Project invitations{invitations.length>0&&<span className="rounded-full bg-md-primary px-2 py-0.5 text-xs text-md-on-primary">{invitations.length}</span>}</h2>
        {query.inviteResponse==="declined"&&<StatusNotice tone="success">Invitation declined.</StatusNotice>}
        {query.inviteResponse==="unavailable"&&<StatusNotice tone="warning">The invitation changed or is no longer available. Review the latest invitation, or finish account verification and legal acceptance.</StatusNotice>}
        <ul className="grid gap-2">
          {invitations.map(invite=><li key={invite.kind+":"+invite.id} className="grid min-w-0 gap-2 rounded-2xl bg-md-surface-container p-3">
            <p dir="auto" className="font-medium wrap-anywhere">{invite.projectTitle}</p>
            <p className="text-sm text-fg-secondary wrap-anywhere">From {invite.inviterUsername} · {PROJECT_ACCESS_LABELS[invite.accessLevel]} · Expires {formatInvitationExpiry(invite.expiresAt)}</p>
            {invite.accessLevel==="custom"&&<p className="text-xs text-fg-secondary">{invite.permissions.length?invite.permissions.map(x=>PROJECT_PERMISSION_LABELS[x]).join(", "):"Read-only access"}</p>}
            <ProjectInvitationResponse kind={invite.kind} id={invite.id} revision={invite.revision} creditOptions={creditOptions}/>
          </li>)}
        </ul>
      </section>}
      {(projects ?? []).length === 0 ? (
        <p className="text-sm leading-6 text-fg-secondary">
          You are not in a project yet. Create one, or open an invite link sent by an owner.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {(projects ?? []).map((project) => (
            <li key={project.id} className="rounded-[1.25rem] bg-md-surface-container p-4">
              <Link href={`/projects/${project.slug}`} className="inline-flex min-h-12 min-w-12 max-w-full items-center gap-2 rounded-lg font-medium text-md-primary [overflow-wrap:anywhere] hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring">
                <ProjectBadge slug={project.slug} name={project.title} badge={badges.get(project.slug)} />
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

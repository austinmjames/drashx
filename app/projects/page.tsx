import { pageFrame } from "@/app/components/page-frame";
import { RedirectSuccessToast } from "@/app/components/action-toast";
import { PageHeader } from "@/app/components/page-header";
import { infoPillClass } from "@/app/components/neutral-pill";
import { AddActionLink, actionButtonClass } from "@/app/components/action-button";
import {LandingReferralReminder} from "@/app/components/landing-referral-reminder";
import {loadInviteCreditOptions} from "@/lib/publication-credit-data";
import { ProjectBadge } from "@/app/components/project-badge";
import { currentReaderProjects } from "@/lib/reader-projects";
import { FolderPlus, Mail, Upload } from "lucide-react";
import { ProjectInvitationResponse } from "@/app/components/project-invitation-response";
import { StatusNotice } from "@/app/components/status-notice";
import { decodeInboundInvitations, formatInvitationExpiry } from "@/lib/project-invitations";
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
      <main className={pageFrame()}>
        <PageHeader title="Projects"/>
        <NotConfigured />
      </main>
    );
  }

  const { supabase, user } = await currentUser();
  if (!supabase || !user) redirect("/login?next=/projects");
  await supabase.rpc("accept_my_invites");

  const [memberships,invitesResult,query]=await Promise.all([loadOwnProjectMemberships(supabase,user.id),supabase.rpc("my_project_invitations"),searchParams]);
  const backupAvailable=process.env.DRASHX_PROJECT_BACKUP_ENABLED==="1"&&(await supabase.rpc("project_backup_available")).data===true;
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
    <main className={pageFrame()}>
      {!invitations.length&&!query.inviteResponse&&<Suspense fallback={null}><LandingReferralReminder landing="/projects"/></Suspense>}
      {(query.left==="1"||query.left==="gone")&&<RedirectSuccessToast message={query.left==="1"?"You left the project.":"You’re no longer in this project."} parameter="left" value={query.left}/>}
      <PageHeader title="Projects" actions={<AddActionLink href="/projects/new" label="New project" icon={FolderPlus} variant="primary"/>}/>
      {backupAvailable&&<Link prefetch={false} href="/projects/import/backup" className={actionButtonClass("outlined")+" justify-self-start"}><Upload aria-hidden="true" className="size-4"/>Restore backup</Link>}
      {(invitations.length>0||query.inviteResponse)&&<section id="invitations" aria-labelledby="invitations-title" className="grid min-w-0 gap-3 scroll-mt-32">
        <h2 id="invitations-title" className="flex items-center gap-2 text-base font-semibold"><Mail aria-hidden="true" className="size-5"/>Project invitations{invitations.length>0&&<span className="rounded-full bg-inverted px-2 py-0.5 text-xs text-fg-inverted">{invitations.length}</span>}</h2>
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
          Start with a single chapter and add more whenever you are ready, or open an invite link.
        </p>
      ) : (
        <ul className="divide-y divide-border-subtle overflow-hidden rounded-2xl bg-md-surface-container">
          {(projects ?? []).map((project) => (
            <li key={project.id}>
              <Link href={`/projects/${project.slug}`} className="flex min-h-14 min-w-0 items-center gap-3 px-3 py-2 hover:bg-md-surface-high focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring">
                <ProjectBadge slug={project.slug} name={project.title} badge={badges.get(project.slug)} />
                <span className="grid min-w-0 flex-1">
                  <bdi className="text-sm font-medium wrap-anywhere">{project.title}</bdi>
                  {project.description ? <span dir="auto" className="truncate text-xs text-fg-secondary">{project.description}</span> : null}
                </span>
                <span className={infoPillClass}>{roleByProject.get(project.id as number)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

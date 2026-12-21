import { ProjectBadge } from "@/app/components/project-badge";
import { currentReaderProjectDirectory } from "@/lib/reader-projects";
import { ProjectBadgeSettings } from "./project-badge-settings";
import { FormSelectMenu } from "@/app/components/select-menu";
import { PageBackLink, pageBackTitleRowClass } from "@/app/components/page-back-link";
import { readProjectTranslationSettings } from "@/lib/project-translation-base";
import { TranslationSettings } from "./translation-settings";
import { PendingSubmitButton } from "@/app/components/pending-submit-button";
import { readProjectVerseNumbering } from "@/lib/project-verse-numbering";
import { VERSE_NUMBERINGS, verseNumberingName } from "@/lib/verse-numbering";
import { AccessFields } from "./access-fields";
import { ProjectProgress, type ProjectProgressData } from "./project-progress";
import { ProFeaturePrompts } from "@/app/projects/pro-feature-prompts";
import { ProjectLoading } from "@/app/components/project-loading";
import { RedirectErrorToast, RedirectSuccessToast } from "@/app/components/action-toast";
import { StatusNotice } from "@/app/components/status-notice";
import { BookOpen, ChevronDown, FileDown, FolderOpen, History, Lock, Settings2, Shield, Trash2, UserPlus, Users } from "lucide-react";
import { accountButtonClass, accountControlClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import {
  changeMemberRole,
  createSingleUseInvite,
  inviteMember,
  removeMember,
  revokeInvite,
  renameProject,
  updateProjectDescription,
  updateProjectVerseNumbering,
} from "@/app/actions/projects";
import { hasComplimentaryProjectPro } from "@/lib/project-plan";
import { PROJECT_ACCESS_LABELS, projectAccessFor } from "@/lib/project-access";
import { loadProjectMembership } from "@/lib/project-membership";
import { projectPassageHref } from "@/lib/project-passage";
import { CopyLink } from "@/app/components/copy-link";
import { NotConfigured } from "@/app/components/not-configured";
import { supabaseEnv } from "@/lib/supabase/env";
import { currentUser } from "@/lib/supabase/server";

const fieldClass = accountControlClass;
const projectSections = [
  { id: "details", label: "Basic details", icon: FolderOpen },
  { id: "people", label: "Manage users", icon: Users },
  { id: "settings", label: "Settings", icon: Settings2 },
] as const;
const tabClass = "inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-full px-2 text-center text-xs font-medium focus-visible:outline-2 focus-visible:outline-focus-ring sm:gap-2 sm:px-4 sm:text-sm";

const sectionToggleClass = "flex min-h-12 cursor-pointer list-none items-center gap-3 rounded-2xl px-4 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden";

type MemberSummary = { user_id: string; role: string; access_level?: unknown; permissions?: unknown };
type InviteSummary = {
  id: number;
  email: string | null;
  role: string;
  token: string | null;
  expires_at: string;
  access_level?: unknown;
  invite_kind?: string | null;
  revoked_at?: string | null;
  accepted_at?: string | null;
};

export default function ProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<ProjectLoading view="detail" />}>
      <ProjectDetail params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ProjectDetail({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const activeSection = projectSections.find(section => section.id === query.tab)?.id ?? "details";
  if (!supabaseEnv().configured) {
    return (
      <main className="mx-auto w-full max-w-2xl px-6 py-16">
        <NotConfigured />
      </main>
    );
  }

  const { supabase, user } = await currentUser();
  if (!supabase || !user) redirect(`/login?next=/projects/${slug}`);
  await supabase.rpc("accept_my_invites");

  const { data: project } = await supabase
    .from("projects")
    .select("id, slug, title, description, created_at, owner_id")
    .eq("slug", slug)
    .maybeSingle();
  if (!project) notFound();

  const { membership, granularAccess } = await loadProjectMembership(supabase, project.id, user.id);
  if (!membership) notFound();

  const role = membership.role as string;
  const { level, canEditProject: canEdit, isOwner, allows } = projectAccessFor(membership);
  const mayWrite = allows("add_commentary") || allows("edit_translation");

  const [{ data: members }, { data: invites, error: inviteLoadError }, { data: progress, error: progressError }, { data: memberIcons }, directory] = await Promise.all([
    activeSection === "people" ? supabase.from("project_members").select(granularAccess ? "user_id, role, access_level, permissions" : "user_id, role").eq("project_id", project.id).overrideTypes<MemberSummary[], { merge: false }>() : Promise.resolve({ data: [] }),
    isOwner && activeSection === "people"
      ? supabase.from("project_invites").select(granularAccess
          ? "id, email, role, token, expires_at, access_level, invite_kind, revoked_at, accepted_at"
          : "id, email, role, token, expires_at, invite_kind, revoked_at, accepted_at")
          .eq("project_id", project.id).order("created_at", { ascending: false }).overrideTypes<InviteSummary[], { merge: false }>()
      : Promise.resolve({ data: [] as InviteSummary[], error: null }),
    activeSection === "details" ? supabase.rpc("project_progress", { p_project_id: project.id }) : Promise.resolve({ data: null, error: null }),
    isOwner && activeSection === "people" ? supabase.rpc("studio_member_icons", { p_project: project.id }) : Promise.resolve({ data: [] }),
    currentReaderProjectDirectory(),
  ]);
  let inviteLoad = { data: invites, error: inviteLoadError };
  if (inviteLoad.error && isOwner && activeSection === "people") {
    inviteLoad = await supabase.from("project_invites")
      .select(granularAccess ? "id, email, role, token, expires_at, access_level" : "id, email, role, token, expires_at")
      .eq("project_id", project.id).is("accepted_at", null).order("created_at", { ascending: false })
      .overrideTypes<InviteSummary[], { merge: false }>();
  }
  const loadedInvites = inviteLoad.data;
  const loadedInviteError = inviteLoad.error;
  const badge=directory.projects.find(item=>item.slug===project.slug)?.badge;
  const initials = new Map((memberIcons ?? []).map((member: { user_id: string; initials: string }) => [member.user_id, member.initials]));

  const inviteRows = loadedInvites ?? [];
  const linkInvitesReady = !loadedInviteError && inviteRows.every((invite) => invite.invite_kind !== undefined);
  const pendingInvites = inviteRows.filter((invite) => !invite.accepted_at && !invite.revoked_at);
  const closedLinkInvites = inviteRows.filter((invite) => invite.invite_kind === "link" && (invite.accepted_at || invite.revoked_at));
  const inviteError = typeof query.inviteError === "string" ? query.inviteError : "";
  const inviteNotice = (
    inviteError === "invalid" ? "Enter a valid email address and choose an access level."
    : inviteError === "invalid-link" ? "Choose an access level for the single-use link."
    : inviteError === "duplicate" ? "That email already has a pending invite. Copy its link below, or revoke it to create a new one."
    : inviteError === "revoke" ? "This invite could not be revoked. It may have already been accepted or removed."
    : inviteError === "create" ? "Could not create the invite link. Try again."
    : inviteError === "create-link" ? "Could not create the single-use link. Try again."
    : null
  );
  const openInvites = Boolean(inviteNotice || query.inviteCreated === "1" || query.inviteCreated === "link" || query.inviteRevoked === "1");
  const [translationSettings, numbering] = activeSection === "settings"
    ? await Promise.all([readProjectTranslationSettings(supabase, project.id), readProjectVerseNumbering(supabase, project.id)])
    : [null, null];
  const error = typeof query.error === "string" ? query.error : "";
  const projectError = error === "forbidden" ? "You do not have edit access for that change."
    : error === "invalid" ? "Enter a project name."
    : error === "description" ? "The description could not be saved. Try again."
    : "The change could not be saved. Try again.";
  const memberError = error === "role" || error === "member-save";
  const memberMessage = error === "role" ? "Choose a valid access level." : "Could not change this collaborator’s access. Refresh and try again.";

  return (
    <main className="mx-auto flex w-full min-w-0 max-w-4xl flex-1 flex-col gap-5 px-4 py-5 sm:gap-6 sm:px-6 sm:py-8">
      <header className="grid min-w-0 gap-3">
        <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1">
            <div className={pageBackTitleRowClass}>
              <PageBackLink href="/projects" label="Back to projects" />
              <h1 dir="auto" className="flex min-w-0 items-center gap-2 text-2xl font-semibold [overflow-wrap:anywhere]"><ProjectBadge slug={project.slug} badge={badge}/><bdi>{project.title}</bdi></h1>
            </div>
            <p className="mt-1 text-xs font-medium text-fg-secondary">{isOwner ? "Project owner" : PROJECT_ACCESS_LABELS[level]}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link className={accountButtonClass} href={projectPassageHref(slug, "genesis", 1)}>
              <BookOpen aria-hidden="true" className="size-4 shrink-0" /> Open editor
            </Link>
            <div className="hidden md:block">
              <Link href={`/projects/${slug}/export`} className={accountSecondaryButtonClass}>
                <FileDown aria-hidden="true" className="size-4 shrink-0" /> Export
              </Link>
            </div>
          </div>
        </div>
        {project.description ? <p dir="auto" className="max-w-prose whitespace-pre-wrap text-sm leading-6 text-fg-secondary [overflow-wrap:anywhere]">{project.description}</p> : null}
      </header>

      <nav aria-label="Project details sections" className="grid grid-cols-[1.1fr_1.15fr_0.85fr] gap-1 rounded-2xl bg-md-surface-container p-1 sm:flex sm:w-fit sm:rounded-full">
        {projectSections.map(({ id, label, icon: Icon }) => (
          <Link key={id} href={`/projects/${encodeURIComponent(slug)}?tab=${id}`} scroll={false}
            aria-current={activeSection === id ? "page" : undefined}
            className={`${tabClass} ${activeSection === id ? "bg-md-secondary-container text-md-on-secondary-container" : "text-fg-secondary hover:bg-md-surface-high"}`}>
            <Icon aria-hidden="true" className="size-4 shrink-0" />
            <span>{label}</span>
          </Link>
        ))}
      </nav>

      {activeSection === "details" ? (
        <section id="project-details" aria-label="Basic details" className="grid min-w-0 gap-4">
      {error && !memberError ? (
        <StatusNotice tone="error">{projectError}</StatusNotice>
      ) : query.renamed === "1" && canEdit ? (
        <RedirectSuccessToast message="Project renamed." parameter="renamed" />
      ) : query.descriptionSaved === "1" && canEdit ? (
        <RedirectSuccessToast message="Description saved." parameter="descriptionSaved" />
      ) : query.created === "1" && canEdit ? (
        <RedirectSuccessToast message="Project created." parameter="created" />
      ) : null}
      {error && query.saveFailed === "1" ? <RedirectErrorToast message={projectError} parameter="saveFailed" /> : null}
      <ProjectProgress
        progress={progressError ? null : progress as ProjectProgressData | null}
        startedAt={project.created_at}
        slug={project.slug}
      />

          {canEdit && <details open={Boolean(error && !memberError) || undefined} className="group rounded-2xl bg-md-surface-container">
            <summary className={sectionToggleClass}>
              <FolderOpen aria-hidden="true" className="size-5 shrink-0" />
              <span className="flex-1">Edit project details</span>
              <ChevronDown aria-hidden="true" className="size-4 shrink-0 group-open:rotate-180" />
            </summary>
            <div className="border-t border-border-subtle p-4">
            <div className="grid min-w-0 gap-4 sm:grid-cols-2">
              <form action={renameProject} className="flex min-w-0 flex-col items-start gap-3">
                <input type="hidden" name="slug" value={project.slug} />
                <label className="grid w-full gap-1 text-sm font-medium">
                  Project name
                  <input name="title" required defaultValue={project.title} className={fieldClass} />
                </label>
                <PendingSubmitButton pendingLabel="Saving name…" className={accountSecondaryButtonClass}>Save name</PendingSubmitButton>
              </form>
              <form action={updateProjectDescription} className="flex min-w-0 flex-col items-start gap-3">
                <input type="hidden" name="slug" value={project.slug} />
                <div className="grid w-full gap-1">
                  <label htmlFor="project-description" className="text-sm font-medium">Description</label>
                  <textarea id="project-description" name="description" rows={2} defaultValue={project.description} className={`${fieldClass} py-2`} />
                </div>
                <PendingSubmitButton pendingLabel="Saving description…" className={accountSecondaryButtonClass}>Save description</PendingSubmitButton>
              </form>
            </div>
            </div>
          </details>}
          <ProFeaturePrompts complimentaryPro={hasComplimentaryProjectPro(user, project.owner_id, role)} />
        </section>
      ) : null}

      {activeSection === "settings" ? (
        <section id="project-settings" aria-labelledby="project-settings-heading" className="grid min-w-0 scroll-mt-24 gap-4">
          <h2 id="project-settings-heading" className="text-lg font-medium">Settings</h2>
          {isOwner&&directory.badgesReady&&<ProjectBadgeSettings slug={project.slug} saved={badge}/>}
          <div className="rounded-2xl bg-md-surface-container p-4">
          <div className="grid min-w-0 gap-5 sm:grid-cols-2">
            {translationSettings && <TranslationSettings slug={slug} settings={translationSettings} owner={isOwner} result={query.translation} />}
            {numbering ? <section aria-labelledby="numbering-title" className="grid content-start gap-2">
              <h2 id="numbering-title" className="font-semibold">Verse numbering</h2>
              <p id="numbering-description" className="text-sm text-fg-secondary">Shared by everyone in this project. Changing it won’t move your writing or break saved links.</p>
              {query.numberingError && <StatusNotice tone="error">{query.numberingError === "forbidden"
                ? "Only the project owner can change verse numbering." : "Verse numbering could not be saved. Try again."}</StatusNotice>}
              {query.numberingSaved === "1" && <RedirectSuccessToast message="Verse numbering saved." parameter="numberingSaved" />}
              {isOwner && numbering.available ? <form action={updateProjectVerseNumbering.bind(null, project.slug)} className="grid justify-items-start gap-2">
                <FormSelectMenu key={numbering.value} label="Verse numbering" descriptionId="numbering-description" name="numbering" fullWidth initial={numbering.value} options={VERSE_NUMBERINGS}/>
                <PendingSubmitButton className={accountSecondaryButtonClass} pendingLabel="Saving verse numbering…">Save verse numbering</PendingSubmitButton>
              </form> : <p className="text-sm">{verseNumberingName(numbering.value)}</p>}
            </section> : null}
          </div>
          </div>
          {(mayWrite || isOwner) && <ul className="divide-y divide-border-subtle overflow-hidden rounded-2xl bg-md-surface-container">
            {[
              ...(mayWrite ? [{label:"Revision history",Icon:History}] : []),
              ...(isOwner ? [{label:"Transfer ownership",Icon:Shield},{label:"Delete project",Icon:Trash2}] : []),
            ].map(({label,Icon})=><li key={label}>
              <button type="button" disabled title={`${label} unavailable`} aria-label={`${label} unavailable`}
                className="flex min-h-12 w-full cursor-not-allowed items-center gap-3 px-4 py-2 text-start text-sm text-fg-secondary">
                <Icon aria-hidden="true" className="size-4 shrink-0"/>
                <span className="flex-1">{label}</span>
                <Lock aria-hidden="true" className="size-3.5 shrink-0"/>
              </button>
            </li>)}
          </ul>}
        </section>
      ) : null}

      {activeSection === "people" ? <div className="grid min-w-0 gap-4">
      <section id="project-people" aria-labelledby="project-people-heading" className="flex scroll-mt-24 flex-col gap-2">
        <h2 id="project-people-heading" className="flex items-center gap-2 text-sm font-semibold"><Users aria-hidden="true" className="size-5 shrink-0" /> People</h2>
        {memberError ? (
          <StatusNotice tone="error">{memberMessage}</StatusNotice>
        ) : null}
        {query.memberFailed === "1" && memberError ? <RedirectErrorToast message={memberMessage} parameter="memberFailed" /> : null}
        {query.accessSaved === "1" && isOwner ? <RedirectSuccessToast message="Access updated." parameter="accessSaved" /> : null}
        {query.memberRemoved === "1" && isOwner ? <RedirectSuccessToast message="Collaborator removed." parameter="memberRemoved" /> : null}
        <ul className="divide-y divide-border-subtle overflow-hidden rounded-2xl bg-md-surface-container">
          {(members ?? []).map((member) => {
            const memberAccess = projectAccessFor(member);
            const memberId = member.user_id;
            const isSelf = memberId === user.id;
            const label = PROJECT_ACCESS_LABELS[memberAccess.level];
            const memberLabel = `${initials.get(memberId) || "Collaborator"} · ${memberId.slice(0, 8)}`;
            return (
              <li key={memberId} className="min-w-0 text-sm">
                {isOwner && memberAccess.level !== "owner" ? (
                  <details className="group/member">
                    <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-3 py-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring hover:bg-md-surface-high [&::-webkit-details-marker]:hidden">
                      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{memberLabel}<span className="sr-only">: Manage access</span></span>
                      <span className="rounded-full bg-md-secondary-container px-2 py-1 text-xs font-medium text-md-on-secondary-container">{label}</span>
                      <ChevronDown aria-hidden="true" className="size-4 shrink-0 group-open/member:rotate-180" />
                    </summary>
                    <div className="grid gap-3 px-3 pb-3">
                      <form action={changeMemberRole} className="grid gap-3">
                        <input type="hidden" name="slug" value={project.slug} />
                        <input type="hidden" name="userId" value={memberId} />
                        <AccessFields key={`${memberAccess.level}:${memberAccess.permissions.join(",")}`}
                          initial={memberAccess.level} selected={memberAccess.level === "custom" ? memberAccess.permissions : []} granularAccess={granularAccess} />
                        <PendingSubmitButton pendingLabel="Saving access…" className={`${accountSecondaryButtonClass} w-fit`}>Save access</PendingSubmitButton>
                      </form>
                      <form action={removeMember}>
                        <input type="hidden" name="slug" value={project.slug} />
                        <input type="hidden" name="userId" value={memberId} />
                        <PendingSubmitButton pendingLabel="Removing collaborator…" aria-label={`Remove collaborator ${memberLabel}`}
                          className="min-h-11 rounded-lg px-3 font-medium text-status-error hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring">Remove collaborator</PendingSubmitButton>
                      </form>
                    </div>
                  </details>
                ) : (
                  <div className="flex min-h-12 items-center gap-3 px-3 py-2">
                    <span className="min-w-0 flex-1 font-medium">{isSelf ? "You" : memberAccess.isOwner ? "Project owner" : "Collaborator"}{isSelf && memberAccess.isOwner ? " · Project owner" : ""}</span>
                    <span className="rounded-full bg-md-secondary-container px-2 py-1 text-xs font-medium text-md-on-secondary-container">{label}</span>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {isOwner ? (
        <details id="project-invites" open={openInvites || undefined} className="group scroll-mt-24 rounded-2xl bg-md-surface-container">
          <summary className={sectionToggleClass}>
            <UserPlus aria-hidden="true" className="size-5 shrink-0" />
            <span className="flex-1">Invite collaborators</span>
            <ChevronDown aria-hidden="true" className="size-5 shrink-0 group-open:rotate-180" />
          </summary>
          <div className="grid gap-4 px-5 pb-5 pt-1">
            <p className="text-sm leading-6 text-fg-secondary">
              Email invites need that address. A single-use link has no recipient: anyone who opens an unused link can sign in and accept it once.
            </p>
            {inviteNotice ? <StatusNotice tone="error">{inviteNotice}</StatusNotice> : null}
            {inviteNotice && query.inviteFailed === "1"
              ? <RedirectErrorToast message={inviteNotice} parameter="inviteFailed" /> : null}
            {loadedInviteError ? <StatusNotice tone="error">Could not load pending invites. Refresh to try again.</StatusNotice> : null}
            {query.inviteCreated === "1" ? <RedirectSuccessToast message="Invite link created." parameter="inviteCreated" /> : null}
            {query.inviteCreated === "link" ? <RedirectSuccessToast message="Single-use link created." parameter="inviteCreated" /> : null}
            {query.inviteRevoked === "1" ? <RedirectSuccessToast message="Invite revoked." parameter="inviteRevoked" /> : null}
            <form action={inviteMember} className="grid gap-3">
              <input type="hidden" name="slug" value={project.slug} />
              <label className="flex min-w-0 flex-col gap-1 text-sm">
                Email
                <input name="email" type="email" autoComplete="off" required className={fieldClass} />
              </label>
              <AccessFields granularAccess={granularAccess} />
              <PendingSubmitButton pendingLabel="Creating link…" className={`${accountSecondaryButtonClass} w-fit`}>Create link</PendingSubmitButton>
            </form>
            {linkInvitesReady ? (
              <form action={createSingleUseInvite} className="grid gap-3 border-t border-border-subtle pt-4">
                <input type="hidden" name="slug" value={project.slug} />
                <p className="text-sm font-medium">Single-use link</p>
                <p className="text-sm leading-6 text-fg-secondary">
                  Create a link without an email. It expires in 14 days, works once, and stops working if you revoke it. Membership is not publication credit.
                </p>
                <AccessFields granularAccess={granularAccess} />
                <PendingSubmitButton pendingLabel="Creating single-use link…" className={`${accountSecondaryButtonClass} w-fit`}>Create single-use link</PendingSubmitButton>
              </form>
            ) : null}
            {pendingInvites.length ? (
              <ul aria-label="Pending invitations" className="grid gap-2">
                {pendingInvites.map((invite) => {
                  const linkInvite = invite.invite_kind === "link";
                  const inviteName = linkInvite ? "Single-use link" : invite.email || "Invite";
                  return (
                    <li key={invite.id} className="grid gap-2 rounded-2xl bg-surface p-3 text-sm">
                      <div className="min-w-0 [overflow-wrap:anywhere]">
                        <p className="font-medium">{inviteName}</p>
                        <p className="text-fg-secondary">
                          Pending · {PROJECT_ACCESS_LABELS[projectAccessFor(invite).level]} · Expires{" "}
                          <time dateTime={invite.expires_at}>
                            {new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(invite.expires_at))}
                          </time>
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {invite.token ? <CopyLink path={`/invite/${encodeURIComponent(invite.token)}`} email={linkInvite ? undefined : invite.email ?? undefined} /> : null}
                        <form action={revokeInvite}>
                          <input type="hidden" name="slug" value={project.slug} />
                          <input type="hidden" name="inviteId" value={String(invite.id)} />
                          <input type="hidden" name="inviteKind" value={linkInvite ? "link" : "email"} />
                          <PendingSubmitButton pendingLabel="Revoking invite…" aria-label={`Revoke invite for ${inviteName}`} className="min-h-12 rounded-full px-4 font-medium text-md-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring">Revoke</PendingSubmitButton>
                        </form>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : null}
            {closedLinkInvites.length ? (
              <ul aria-label="Used or revoked single-use links" className="grid gap-2">
                {closedLinkInvites.map((invite) => (
                  <li key={invite.id} className="rounded-2xl bg-surface p-3 text-sm">
                    <p className="font-medium">Single-use link</p>
                    <p className="text-fg-secondary">
                      {invite.revoked_at ? "Revoked" : "Claimed"} · {PROJECT_ACCESS_LABELS[projectAccessFor(invite).level]}
                    </p>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </details>
      ) : null}
      </div> : null}
    </main>
  );
}

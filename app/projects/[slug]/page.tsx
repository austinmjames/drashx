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
import { BookOpen, ChevronDown, FileDown, Pencil, UserPlus } from "lucide-react";
import { accountControlClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import {
  changeMemberRole,
  inviteMember,
  removeMember,
  leaveProject,
  revokeInvite,
  renameProject,
  updateProjectDescription,
  updateProjectVerseNumbering,
} from "@/app/actions/projects";
import { hasComplimentaryProjectPro } from "@/lib/project-plan";
import { PROJECT_ACCESS_LABELS, projectAccessFor } from "@/lib/project-access";
import { loadProjectMembership } from "@/lib/project-membership";
import { OWNER_LEAVE_MESSAGE, leaveErrorMessage, leaveRemoveWorkEnabled, parseLeavePreview } from "@/lib/leave-project";
import { projectPassageHref } from "@/lib/project-passage";
import { CopyLink } from "@/app/components/copy-link";
import { NotConfigured } from "@/app/components/not-configured";
import { supabaseEnv } from "@/lib/supabase/env";
import { currentUser } from "@/lib/supabase/server";

const fieldClass = accountControlClass;

type MemberSummary = { user_id: string; role: string; access_level?: unknown; permissions?: unknown };
type InviteSummary = { id: number; email: string; role: string; token: string; expires_at: string; access_level?: unknown };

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
  const { level, canEditProject: canEdit, isOwner } = projectAccessFor(membership);

  const [{ data: members }, { data: invites, error: inviteLoadError }, { data: progress, error: progressError }, { data: memberIcons }] = await Promise.all([
    supabase.from("project_members").select(granularAccess ? "user_id, role, access_level, permissions" : "user_id, role").eq("project_id", project.id).overrideTypes<MemberSummary[], { merge: false }>(),
    isOwner
      ? supabase.from("project_invites").select(granularAccess ? "id, email, role, token, expires_at, access_level" : "id, email, role, token, expires_at")
          .eq("project_id", project.id).is("accepted_at", null).order("created_at", { ascending: false }).overrideTypes<InviteSummary[], { merge: false }>()
      : Promise.resolve({ data: [], error: null }),
    supabase.rpc("project_progress", { p_project_id: project.id }),
    isOwner ? supabase.rpc("studio_member_icons", { p_project: project.id }) : Promise.resolve({ data: [] }),
  ]);
  const initials = new Map((memberIcons ?? []).map((member: { user_id: string; initials: string }) => [member.user_id, member.initials]));

  const inviteError = typeof query.inviteError === "string" ? query.inviteError : "";
  const inviteNotice = (
    inviteError === "invalid" ? "Enter a valid email address and choose an access level."
    : inviteError === "duplicate" ? "That email already has a pending invite. Copy its link below, or revoke it to create a new one."
    : inviteError === "revoke" ? "This invite could not be revoked. It may have already been accepted or removed."
    : inviteError === "create" ? "Could not create the invite link. Try again."
    : null
  );
  const openInvites = Boolean(inviteNotice || query.inviteCreated === "1" || query.inviteRevoked === "1");
  const translationSettings = await readProjectTranslationSettings(supabase,project.id);
  const numbering = await readProjectVerseNumbering(supabase, project.id);
  const error = typeof query.error === "string" ? query.error : "";
  const projectError = error === "forbidden" ? "You do not have edit access for that change."
    : error === "invalid" ? "Enter a project name."
    : error === "description" ? "The description could not be saved. Try again."
    : "The change could not be saved. Try again.";
  // Claude (#278): leave-project state. The remove-my-work preview is read-only (dry run).
  const leaveNotice = leaveErrorMessage(query.leaveError);
  const removeWorkEnabled = leaveRemoveWorkEnabled();
  const leavePreview = !isOwner && removeWorkEnabled
    ? parseLeavePreview((await supabase.rpc("leave_project", { p_project_id: project.id, p_remove_work: true, p_dry_run: true })).data)
    : null;
  const memberError = error === "role" || error === "member-save";
  const memberMessage = error === "role" ? "Choose a valid access level." : "Could not change this collaborator’s access. Refresh and try again.";

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6 sm:py-16">
      <div className="flex flex-col gap-2">
        <Link href="/projects" className="inline-flex min-h-11 w-fit items-center text-sm underline">
          All projects
        </Link>
        <h1 className="break-words text-2xl font-semibold">{project.title}</h1>
        <p className="text-sm text-fg-secondary">{PROJECT_ACCESS_LABELS[level]}{isOwner ? " · Project owner" : ""}</p>
        {project.description ? (
          <p className={`break-words text-sm leading-6 ${canEdit ? "md:hidden" : ""}`}>{project.description}</p>
        ) : null}
      </div>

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
      {canEdit ? (
        <details key={project.title} open={error === "invalid" || error === "save" ? true : undefined} className="w-fit max-w-full rounded-2xl bg-md-surface-container">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-2xl px-4 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden">
            <Pencil aria-hidden="true" className="size-4 shrink-0" /> Rename project
          </summary>
          <form action={renameProject} className="flex w-[min(20rem,calc(100vw-2rem))] max-w-full flex-col gap-3 p-4 pt-1">
            <input type="hidden" name="slug" value={project.slug} />
            <label className="flex flex-col gap-1 text-sm">
              Project name
              <input name="title" required defaultValue={project.title} className={fieldClass} />
            </label>
            <PendingSubmitButton pendingLabel="Saving name…" className={`${accountSecondaryButtonClass} w-fit`}>Save name</PendingSubmitButton>
          </form>
        </details>
      ) : null}
      <section className="grid justify-items-start gap-2">
        <div className="flex flex-wrap gap-2">
          <Link className={accountSecondaryButtonClass} href={projectPassageHref(slug, "genesis", 1)}>
            <BookOpen aria-hidden="true" className="size-4 shrink-0" /> Open project reader
          </Link>
          <div className="hidden md:block">
            <Link href={`/projects/${slug}/export`} className={accountSecondaryButtonClass}>
              <FileDown aria-hidden="true" className="size-4" /> Export PDF
            </Link>
          </div>
        </div>
      </section>

      <ProjectProgress
        progress={progressError ? null : progress as ProjectProgressData | null}
        startedAt={project.created_at}
        slug={project.slug}
      />

      {canEdit ? (
        <p className="text-sm text-fg-secondary md:hidden">The project description is read-only on phones.</p>
      ) : null}

      {canEdit ? (
        <form action={updateProjectDescription} className="hidden flex-col gap-4 md:flex">
          <input type="hidden" name="slug" value={project.slug} />
          <label className="flex flex-col gap-1 text-sm">
            Description
            <textarea
              name="description"
              rows={3}
              defaultValue={project.description}
              className={fieldClass}
            />
          </label>
          <PendingSubmitButton pendingLabel="Saving description…" className={`${accountSecondaryButtonClass} w-fit`}>
            <Pencil aria-hidden="true" className="size-4" /> Save description
          </PendingSubmitButton>
        </form>
      ) : null}
      {translationSettings && <TranslationSettings slug={slug} settings={translationSettings} owner={isOwner} result={query.translation} />}
      <section aria-labelledby="numbering-title" className="grid gap-3">
        <h2 id="numbering-title" className="text-sm font-medium">Verse numbering</h2>
        <p id="numbering-description" className="text-sm text-fg-secondary">Shared by everyone in this project. Changing it won’t move your writing or break saved links.</p>
        {query.numberingError && <StatusNotice tone="error">{query.numberingError === "forbidden"
          ? "Only the project owner can change verse numbering." : "Verse numbering could not be saved. Try again."}</StatusNotice>}
        {query.numberingSaved === "1" && <RedirectSuccessToast message="Verse numbering saved." parameter="numberingSaved" />}
        {isOwner && numbering.available ? <form action={updateProjectVerseNumbering.bind(null, project.slug)} className="grid justify-items-start gap-2">
          <select aria-labelledby="numbering-title" aria-describedby="numbering-description" name="numbering" className={fieldClass} defaultValue={numbering.value}>
            {VERSE_NUMBERINGS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
          <PendingSubmitButton className={`${accountSecondaryButtonClass} w-fit`} pendingLabel="Saving verse numbering…">Save verse numbering</PendingSubmitButton>
        </form> : <p className="text-sm">{verseNumberingName(numbering.value)}</p>}
      </section>
      <section id="project-people" aria-labelledby="project-people-heading" className="flex scroll-mt-24 flex-col gap-3">
        <h2 id="project-people-heading" className="text-sm font-medium">People</h2>
        {memberError ? (
          <StatusNotice tone="error">{memberMessage}</StatusNotice>
        ) : null}
        {query.memberFailed === "1" && memberError ? <RedirectErrorToast message={memberMessage} parameter="memberFailed" /> : null}
        {query.accessSaved === "1" && isOwner ? <RedirectSuccessToast message="Access updated." parameter="accessSaved" /> : null}
        {query.memberRemoved === "1" && isOwner ? <RedirectSuccessToast message="Collaborator removed." parameter="memberRemoved" /> : null}
        <ul className="grid gap-2">
          {(members ?? []).map((member) => {
            const memberAccess = projectAccessFor(member);
            const memberId = member.user_id;
            const isSelf = memberId === user.id;
            const label = PROJECT_ACCESS_LABELS[memberAccess.level];
            const memberLabel = `${initials.get(memberId) || "Collaborator"} · ${memberId.slice(0, 8)}`;
            return (
              <li key={memberId} className="grid min-w-0 gap-2 rounded-2xl bg-md-surface-container p-3 text-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <span>{label}{memberAccess.isOwner ? " · Project owner" : ""}{isSelf ? " (you)" : ""}</span>
                  {isOwner && !isSelf ? <span className="text-fg-secondary">{memberLabel}</span> : null}
                </div>
                {isOwner && memberAccess.level !== "owner" ? (
                  <details className="rounded-xl bg-surface">
                    <summary className="min-h-11 cursor-pointer rounded-xl px-3 py-3 font-medium focus-visible:outline-2 focus-visible:outline-focus-ring">
                      Manage access<span className="sr-only"> for {memberLabel}</span>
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
                ) : null}
              </li>
            );
          })}
        </ul>
        {/* Claude (#278): Leave project. Owners must transfer ownership first (#236). */}
        <div id="project-leave" className="grid scroll-mt-24 gap-2">
          {leaveNotice ? <StatusNotice tone="error">{leaveNotice}</StatusNotice> : null}
          {leaveNotice ? <RedirectErrorToast message={leaveNotice} parameter="leaveError" /> : null}
          {isOwner ? (
            (members ?? []).length > 1 ? <p className="text-sm leading-6 text-fg-secondary">{OWNER_LEAVE_MESSAGE}</p> : null
          ) : (
            <details className="rounded-2xl bg-md-surface-container">
              <summary className="min-h-11 cursor-pointer rounded-2xl px-3 py-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-focus-ring">Leave project</summary>
              <div className="grid gap-3 px-3 pb-3 text-sm leading-6">
                <p>You’ll lose access to this project. Your commentary, replies, articles and translation edits stay in the manuscript with your name on them.</p>
                <form action={leaveProject}>
                  <input type="hidden" name="slug" value={project.slug} />
                  <input type="hidden" name="mode" value="keep" />
                  <PendingSubmitButton pendingLabel="Leaving project…"
                    className="min-h-11 rounded-lg px-3 font-medium text-status-error hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring">Leave project</PendingSubmitButton>
                </form>
                {leavePreview ? (
                  <details className="rounded-xl bg-surface">
                    <summary className="min-h-11 cursor-pointer rounded-xl px-3 py-3 font-medium focus-visible:outline-2 focus-visible:outline-focus-ring">Leave and remove my work</summary>
                    <form action={leaveProject} className="grid gap-3 px-3 pb-3">
                      <input type="hidden" name="slug" value={project.slug} />
                      <input type="hidden" name="mode" value="remove" />
                      <p>This can’t be undone. It removes only work recorded as yours, and never the project or anyone else’s work.</p>
                      <ul className="grid list-disc gap-1 ps-5">
                        <li>{leavePreview.commentariesRemoved} commentary notes and {leavePreview.repliesRemoved} replies removed.</li>
                        <li>{leavePreview.commentariesPlaceholdered + leavePreview.introNotesPlaceholdered} notes that others replied to are replaced with a neutral placeholder so their replies stay.</li>
                        <li>{leavePreview.introNotesRemoved} introduction notes removed.</li>
                        <li>Not removed: {leavePreview.translationsNotRemoved} translation verses you last edited, and all introduction articles, because the earlier authors aren’t recorded.</li>
                      </ul>
                      <label className="flex min-h-11 items-start gap-3">
                        <input type="checkbox" name="confirmRemove" value="yes" required className="mt-1 size-5 shrink-0" />
                        <span>I understand this permanently removes my work listed above.</span>
                      </label>
                      <PendingSubmitButton pendingLabel="Leaving and removing work…"
                        className="min-h-11 w-fit rounded-lg px-3 font-medium text-status-error hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring">Leave and remove my work</PendingSubmitButton>
                    </form>
                  </details>
                ) : null}
              </div>
            </details>
          )}
        </div>
      </section>

      {isOwner ? (
        <details id="project-invites" open={openInvites || undefined} className="group scroll-mt-24 rounded-3xl bg-md-surface-container">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 rounded-3xl px-5 py-3 font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden">
            <UserPlus aria-hidden="true" className="size-5 shrink-0" />
            <span className="flex-1">Invite collaborators</span>
            <ChevronDown aria-hidden="true" className="size-5 shrink-0 group-open:rotate-180" />
          </summary>
          <div className="grid gap-4 px-5 pb-5 pt-1">
            <p className="text-sm leading-6 text-fg-secondary">
              Create a link, then send it yourself. They’ll need to sign in with the email address you enter.
            </p>
            {inviteNotice ? <StatusNotice tone="error">{inviteNotice}</StatusNotice> : null}
            {inviteNotice && query.inviteFailed === "1"
              ? <RedirectErrorToast message={inviteNotice} parameter="inviteFailed" /> : null}
            {inviteLoadError ? <StatusNotice tone="error">Could not load pending invites. Refresh to try again.</StatusNotice> : null}
            {query.inviteCreated === "1" ? <RedirectSuccessToast message="Invite link created." parameter="inviteCreated" /> : null}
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
            {invites?.length ? (
              <ul aria-label="Pending invitations" className="grid gap-2">
                {invites.map((invite) => (
                    <li key={invite.id} className="grid gap-2 rounded-2xl bg-surface p-3 text-sm">
                      <div className="min-w-0 [overflow-wrap:anywhere]">
                        <p className="font-medium">{invite.email}</p>
                        <p className="text-fg-secondary">
                          {PROJECT_ACCESS_LABELS[projectAccessFor(invite).level]} · Expires{" "}
                          <time dateTime={invite.expires_at}>
                            {new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(invite.expires_at))}
                          </time>
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <CopyLink path={`/invite/${encodeURIComponent(invite.token)}`} email={invite.email} />
                        <form action={revokeInvite}>
                          <input type="hidden" name="slug" value={project.slug} />
                          <input type="hidden" name="inviteId" value={String(invite.id)} />
                          <PendingSubmitButton pendingLabel="Revoking invite…" aria-label={`Revoke invite for ${invite.email}`} className="min-h-12 rounded-full px-4 font-medium text-md-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring">Revoke</PendingSubmitButton>
                        </form>
                      </div>
                    </li>
                ))}
              </ul>
            ) : null}
          </div>
        </details>
      ) : null}
      <ProFeaturePrompts complimentaryPro={hasComplimentaryProjectPro(user, project.owner_id, role)} />
    </main>
  );
}

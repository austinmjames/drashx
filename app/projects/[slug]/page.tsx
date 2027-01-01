import {NewProjectGuidance} from "@/app/components/new-project-guidance";
import { ProjectBackupDownload } from "./backup-download";
import { DisclosureSummary } from "@/app/components/disclosure-summary";
import { pageFrame } from "@/app/components/page-frame";
import { SaveSelect } from "@/app/components/save-select";
import { segmentClass, segmentStackedClass, segmentTrackClass } from "@/app/components/segment-class";
import { pageTitleClass } from "@/app/components/page-header";
import {RemoveMember} from "./remove-member";
import {LeaveProject} from "./leave-project";
import {leaveProject} from "./leave-project-actions";
import {previewMemberCleanup,removeMemberWithChoice} from "./remove-member-actions";
import {infoPillClass} from "@/app/components/neutral-pill";
import { actionButtonClass } from "@/app/components/action-button";
import {ProjectResearchLinks} from "@/app/components/project-research-links";
import {decodeScopeCatalog} from "@/lib/project-public-scope";
import {readNamedProjectTranslations} from "@/lib/named-project-translations-server";
import {ProjectSupportManager} from "@/app/components/project-support-manager";
import {ProjectAnnouncementManager,ProjectLatestUpdate} from "@/app/components/project-community";
import {memberBioMap} from "@/lib/project-member-bios";
import {ProjectMemberBio} from "./project-member-bio";
import { ComparePlansLink } from "./compare-plans-link";
import { DirectInviteForm } from "./direct-invite-form";
import { SingleUseInviteForm } from "./single-use-invite-form";
import { PendingInviteAccess } from "./pending-invite-access";
import { decodeEmailOutbox,decodeUsernameOutbox,formatInvitationExpiry,type EmailInvitation } from "@/lib/project-invitations";
import { decodeSingleInviteRows,singleInvitePath } from "@/lib/single-use-invitations";
import { InlineProjectDetail } from "./inline-project-detail";
import { ProjectPublication } from "./project-publication";
import { ProjectPublicPageLink, resolveProjectPublicPageHref } from "./project-public-page-link";
import { decodeProjectPublication,publicProjectIconNeedsReview } from "@/lib/public-project-publication";
import {decodeProjectWordContributions} from "@/lib/project-word-contributions";
import {decodeProjectContributions} from "@/lib/project-member-contributions";
import {WordContributionLegend,MemberWordContributions} from "./member-word-contributions";
import {MemberContributionCounts} from "./member-contribution-counts";
import {MemberAccessDisclosure} from "./member-access-disclosure";
import {IdentityCardTrigger} from "@/app/components/identity-card-provider";
import {memberNames,memberAvatars} from "@/lib/collaboration-identity";
import {ProfileAvatar} from "@/app/components/profile-avatar";
import { BROWSE_TRADITION_CHOICES } from "@/lib/project-browse-tradition";
import { readProjectBrowseTradition } from "@/lib/project-browse-tradition-server";
import { PendingRouteLink } from "@/app/components/pending-route-link";
import { ProjectBadge } from "@/app/components/project-badge";
import { currentReaderProjectDirectory } from "@/lib/reader-projects";
import { ProjectBadgeSettings } from "./project-badge-settings";
import { PageBackLink } from "@/app/components/page-back-link";
import { readProjectTranslationSettings } from "@/lib/project-translation-base";
import { TranslationSettings } from "./translation-settings";
import { PendingSubmitButton } from "@/app/components/pending-submit-button";
import { readProjectVerseNumbering } from "@/lib/project-verse-numbering";
import { VERSE_NUMBERINGS, verseNumberingName } from "@/lib/verse-numbering";
import { AccessFields } from "./access-fields";
import { ProjectProgress, type ProjectProgressData } from "./project-progress";
import { ProjectMilestoneLoader } from "./project-milestone-loader";
import { decodeManagedWorks } from "@/lib/public-work-publication";
import { decodeManagedLinkShares } from "@/lib/link-share";
import { ProFeaturePrompts } from "@/app/projects/pro-feature-prompts";
import { ProjectLoading } from "@/app/components/project-loading";
import { RedirectErrorToast, RedirectSuccessToast } from "@/app/components/action-toast";
import { RedirectError } from "@/app/components/redirect-error";
import { StatusNotice } from "@/app/components/status-notice";
import { ChevronDown, ChevronRight, Download, Upload, FolderOpen, Settings, UserPlus, UsersRound } from "lucide-react";
import { accountControlClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import {
  changeMemberRole,
  inviteMember,
  emailExistingInvite,
  revokeUsernameInvite,
  revokeSingleUseInvite,
  revokeInvite,
  saveProjectDetail,
  updateProjectVerseNumbering,
  updateProjectBrowseTradition,
} from "@/app/actions/projects";
import { hasComplimentaryProjectPro } from "@/lib/project-plan";
import { PROJECT_ACCESS_LABELS, projectAccessFor } from "@/lib/project-access";
import { loadProjectMembership } from "@/lib/project-membership";
import { CopyLink } from "@/app/components/copy-link";
import { NotConfigured } from "@/app/components/not-configured";
import { supabaseEnv } from "@/lib/supabase/env";
import { currentUser } from "@/lib/supabase/server";

const fieldClass = accountControlClass;
const projectSections = [
  { id: "details", label: "Details", icon: FolderOpen },
  { id: "people", label: "People", icon: UsersRound },
  { id: "settings", label: "Settings", icon: Settings },
] as const;
const tabClass = `${segmentClass} ${segmentStackedClass} sm:px-4`;

const sectionToggleClass = "flex min-h-12 cursor-pointer list-none items-center gap-3 rounded-2xl px-4 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden";

type MemberSummary = { user_id: string; role: string; access_level?: unknown; permissions?: unknown };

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
      <main className={pageFrame()}>
        <NotConfigured />
      </main>
    );
  }

  const { supabase, user } = await currentUser();
  if (!supabase || !user) redirect(`/login?next=/projects/${slug}`);
  await supabase.rpc("accept_my_invites");

  const { data: project } = await supabase
    .from("projects")
    .select("id, slug, title, description, created_at, updated_at, owner_id")
    .eq("slug", slug)
    .maybeSingle();
  if (!project) notFound();

  const { membership, granularAccess } = await loadProjectMembership(supabase, project.id, user.id);
  if (!membership) notFound();

  const role = membership.role as string;
  const { level, canEditProject: canEdit, isOwner, isAdmin, allows } = projectAccessFor(membership);
  const mayWrite = allows("add_commentary") || allows("edit_translation");
  const replaceAvailable=activeSection==="settings"&&(allows("edit_translation")||allows("edit_commentary"))&&process.env.DRASHX_MANUSCRIPT_REPLACE_ENABLED==="1"&&(await supabase.rpc("manuscript_replace_available")).data===true;
  const backupAvailable=isOwner&&activeSection==="settings"&&process.env.DRASHX_PROJECT_BACKUP_ENABLED==="1"&&(await supabase.rpc("project_backup_available")).data===true;
  const importPreviewAvailable=activeSection==="settings"&&mayWrite&&process.env.DRASHX_PROJECT_IMPORT_PREVIEW_ENABLED==="1"&&(await supabase.rpc("project_import_preview_available",{p_project:project.id})).data===true;

  const [inviteCapability,pendingAccessCapability,singleCapability]=isOwner&&activeSection==="people"?await Promise.all([supabase.rpc("project_invitation_capability"),supabase.rpc("pending_invite_access_capability"),supabase.rpc("single_use_invite_capability")]):[null,null,null];
  const invitationSchema=!!inviteCapability&&!inviteCapability.error;
  const directAvailable=invitationSchema&&inviteCapability?.data===true&&granularAccess;
  const singleSchema=!!singleCapability&&!singleCapability.error;
  const singleAvailable=singleSchema&&singleCapability?.data===true&&granularAccess;
  const pendingAccessAvailable=!!pendingAccessCapability&&!pendingAccessCapability.error&&pendingAccessCapability.data===true&&granularAccess;
  const emailColumns=granularAccess?"id, email, role, token, expires_at, access_level":"id, email, role, token, expires_at";
  const [{ data: members }, { data: invites, error: inviteLoadError }, { data: progress, error: progressError }, memberIdentity,memberAvatarResult,memberAliasResult,memberPublicResult,wordResult,countResult,directory,publicationResult, {data:usernameOutbox,error:usernameOutboxError},singleOutbox] = await Promise.all([
    (activeSection === "people"||activeSection==="details") ? supabase.from("project_members").select(granularAccess ? "user_id, role, access_level, permissions" : "user_id, role").eq("project_id", project.id).overrideTypes<MemberSummary[], { merge: false }>() : Promise.resolve({ data: [] }),
    isOwner && activeSection === "people"
      ? invitationSchema?supabase.rpc("my_project_email_invites",{p_project:project.id}):supabase.from("project_invites").select(emailColumns)
          .eq("project_id", project.id).is("accepted_at", null).order("created_at", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
    activeSection === "details" ? supabase.rpc("project_progress", { p_project_id: project.id }) : Promise.resolve({ data: null, error: null }),
    activeSection === "people" ? supabase.rpc("studio_member_names",{p_project:project.id}) : Promise.resolve({data:[],error:null}),
    activeSection === "people" ? supabase.rpc("studio_member_looks",{p_project:project.id}) : Promise.resolve({data:[],error:null}),
    activeSection === "people" ? supabase.rpc("review_mention_candidates",{p_project:project.id}) : Promise.resolve({data:[],error:null}),
    activeSection === "people" ? supabase.rpc("studio_member_public_handles",{p_project:project.id}) : Promise.resolve({data:[],error:null}),
    activeSection === "people" ? supabase.rpc("project_member_word_contributions",{p_project:project.id}) : Promise.resolve({data:null,error:null}),
    activeSection === "people" ? supabase.rpc("project_member_contributions",{p_project:project.id}) : Promise.resolve({data:null,error:null}),
    currentReaderProjectDirectory(),
    isOwner&&activeSection==="details"?supabase.rpc("my_project_publication",{p_project:project.id}):Promise.resolve({data:null,error:null}),
    invitationSchema?supabase.rpc("my_project_invite_outbox",{p_project:project.id}):Promise.resolve({data:[],error:null}),
    singleSchema?supabase.rpc("my_single_use_project_invites",{p_project:project.id}):Promise.resolve({data:[],error:null}),
  ]);
  const bioResult=activeSection==="people"?await supabase.rpc("studio_member_bios",{p_project:project.id}):null;
  const bios=memberBioMap(bioResult?.error?null:bioResult?.data);
  const [linkCapability,linkRows,workCapability,workRows,publicPageResult]=activeSection==="details"?await Promise.all([supabase.rpc("link_share_available"),supabase.rpc("project_link_shares",{p_project:project.id}),supabase.rpc("work_publication_available"),supabase.rpc("project_work_publications",{p_project:project.id}),supabase.rpc("my_project_public_page_path",{p_project:project.id})]):[];
  const publication=publicationResult.error?null:decodeProjectPublication(publicationResult.data);
  const scopeResult=publication?.enabled&&isOwner&&activeSection==="details"?await supabase.rpc("my_project_scope_catalog",{p_project:project.id}):null;
  const publicScope=scopeResult?.error?null:decodeScopeCatalog(scopeResult?.data);
  const publicPageHref=resolveProjectPublicPageHref(publicPageResult?.error?null:publicPageResult?.data,publication);
  const projectHasPublicPage=isOwner?publication?.published===true&&publication.enabled:!!publicPageHref&&/^\/published-projects\/[0-9a-f-]{36}$/.test(publicPageHref);
  const canManageShareLinks=isOwner&&(linkCapability?.data===true||Array.isArray(linkRows?.data)&&linkRows.data.length>0);
  const canManagePublicWorks=workCapability?.data===true||Array.isArray(workRows?.data)&&workRows.data.length>0;
  const hasDashboardManagement=isAdmin||!!publication||canManageShareLinks||canManagePublicWorks;
  const wordContributions=wordResult.error?null:decodeProjectWordContributions(wordResult.data);
  const contributions=countResult.error?null:decodeProjectContributions(countResult.data);
  const unavailableWords=!!wordResult.error&&!["PGRST202","42883"].includes(wordResult.error.code??"")||!!wordResult.data&&!wordContributions;
  const badge=directory.projects.find(item=>item.slug===project.slug)?.badge;
  const names=memberNames(memberIdentity.error?null:memberIdentity.data),avatars=memberAvatars(memberAvatarResult.error?null:memberAvatarResult.data);
  const aliases=new Map<string,string>();if(!memberAliasResult.error&&Array.isArray(memberAliasResult.data))for(const row of memberAliasResult.data){if(typeof row?.user_id==="string"&&typeof row.label==="string"&&/^@[a-z][a-z0-9-]{2,29}$/.test(row.label))aliases.set(row.user_id,row.label);}
  const publicHandles=new Map<string,string>();if(!memberPublicResult.error&&Array.isArray(memberPublicResult.data))for(const row of memberPublicResult.data){if(typeof row?.user_id==="string"&&typeof row.handle==="string"&&/^[a-z][a-z0-9-]{2,29}$/.test(row.handle))publicHandles.set(row.user_id,row.handle);}

  const singleInvites=decodeSingleInviteRows(singleOutbox.data);
  const pendingSingles=singleInvites.filter(i=>i.state==="pending");
  const pastSingles=singleInvites.filter(i=>i.state!=="pending");
  const usernameInvites=decodeUsernameOutbox(usernameOutbox);
  const pendingUsernames=usernameInvites.filter(i=>i.state==="pending");
  const pastUsernames=usernameInvites.filter(i=>i.state!=="pending");
  const emailInvites=decodeEmailOutbox(invites);
  const pendingEmails=emailInvites.filter((i):i is EmailInvitation&{token:string}=>(i.state===undefined||i.state==="pending")&&typeof i.token==="string");
  const expiredEmails=emailInvites.filter(i=>i.state==="expired");
  const declinedEmails=emailInvites.filter(i=>i.state==="declined");
  const mailStatus=query.mailStatus==="accepted"?"accepted":query.mailStatus==="unconfirmed"?"unconfirmed":null;
  const inviteError = typeof query.inviteError === "string" ? query.inviteError : "";
  const inviteNotice = (
    inviteError === "invalid" ? directAvailable?"Enter a valid username or email and choose access.":"Enter a valid email address and choose an access level."
    : inviteError === "duplicate" ? "That email already has a pending invite. Copy its link below, or revoke it to create a new one."
    : inviteError === "revoke" ? "This invite could not be revoked. It may have already been accepted or removed."
    : inviteError === "create" ? "Could not create the invite link. Try again."
    : inviteError === "request" ? "Could not request the invitation. Try again."
    : inviteError === "rate" ? "Invitation request limit reached. Try again later."
    : inviteError === "access" ? "The invitation may have changed, expired or been accepted. Refresh and try again."
    : null
  );
  const openInvites = Boolean(query.openInvite==="1" || inviteNotice || query.inviteCreated === "1" || query.inviteRevoked === "1" || query.usernameRequested==="1" || query.inviteAccessSaved==="1" || query.singleInviteCreated==="1" || mailStatus);
  const [translationSettings, numbering, browseTradition,namedTranslations] = activeSection === "settings"
    ? await Promise.all([readProjectTranslationSettings(supabase, project.id), readProjectVerseNumbering(supabase, project.id),readProjectBrowseTradition(supabase,project.id),readNamedProjectTranslations(supabase,project.id)])
    : [null, null, null,undefined];

  const error = typeof query.error === "string" ? query.error : "";
  const projectError = error === "forbidden" ? "You do not have edit access for that change."
    : error === "invalid" ? "Enter a project name."
    : error === "description" ? "The description could not be saved. Try again."
    : "The change could not be saved. Try again.";
  const memberError = error === "role" || error === "member-save";
  const memberMessage = error === "role" ? "Choose a valid access level." : "Could not change this collaborator’s access. Refresh and try again.";

  return (
    <main className={pageFrame("split")}>
      <header className="flex min-w-0 items-center justify-between gap-2">
        <div className="-ms-3 flex min-w-0 flex-1 items-center gap-1">
          <PageBackLink href="/projects" label="Back to projects" />
          {activeSection==="details"
            ? <div className="min-w-0 flex-1"><InlineProjectDetail key={project.slug+":title"} field="title" heading publicIdentity={projectHasPublicPage} initial={{value:project.title,revision:project.updated_at}} save={canEdit?saveProjectDetail.bind(null,project.slug,"title"):undefined}/></div>
            : <h1 dir="auto" className={pageTitleClass}>{project.title}</h1>}
        </div>
        <span className={infoPillClass}>{PROJECT_ACCESS_LABELS[level]}</span>
      </header>

      <nav aria-label="Project details sections" className={`${segmentTrackClass} grid grid-cols-3 sm:flex sm:w-fit`}>
        {projectSections.map(({ id, label, icon: Icon }) => (
          <PendingRouteLink key={id} href={`/projects/${encodeURIComponent(slug)}?tab=${id}`} scroll={false}
            aria-current={activeSection === id ? "page" : undefined}
            className={tabClass}>
            <Icon aria-hidden="true" className="size-4 shrink-0" />
            <span>{label}</span>
          </PendingRouteLink>
        ))}
      </nav>

      {activeSection === "details" ? (
        <section id="project-details" aria-label="Details" className="grid min-w-0 gap-4">
      {isAdmin&&!progressError&&(Object.keys(query).length===0||(Object.keys(query).length===1&&query.tab==="details"))&&
        <Suspense fallback={null}><ProjectMilestoneLoader projectId={project.id} slug={project.slug}
          createdAt={project.created_at} isOwner={isOwner} isAdmin={isAdmin} memberCount={members?.length??null}
          progress={progress} canPublish={publication?.enabled===true&&publication.detailsReady}
          isPublic={projectHasPublicPage} workEnabled={workCapability?.data===true&&!workCapability.error}
          linkEnabled={linkCapability?.data===true&&!linkCapability.error}
          hasSharedWork={!!workRows?.error||!!linkRows?.error||decodeManagedWorks(workRows?.data).some(w=>w.kind==="commentary"&&w.visible)||decodeManagedLinkShares(linkRows?.data).some(w=>w.kind==="commentary"&&w.visible)}/>
        </Suspense>}
      {query.inviteAccepted==="1"&&<RedirectSuccessToast message="You joined this project." parameter="inviteAccepted"/>}
      {error && !memberError ? (
        <RedirectError parameter="saveFailed"><StatusNotice tone="error">{projectError}</StatusNotice></RedirectError>
      ) : query.renamed === "1" && canEdit ? (
        <RedirectSuccessToast message="Project renamed." parameter="renamed" />
      ) : query.descriptionSaved === "1" && canEdit ? (
        <RedirectSuccessToast message="Description saved." parameter="descriptionSaved" />
      ) : query.created === "1" && canEdit ? (
        <RedirectSuccessToast message="Project created." parameter="created" />
      ) : null}
      {query.created==="1"&&isOwner&&<NewProjectGuidance slug={project.slug}/>}
      {query.publicationError==="1"&&<StatusNotice tone="error">Project visibility was not changed. Review the current details and try again.</StatusNotice>}
      {query.publicationSaved==="1"&&<RedirectSuccessToast message="Project visibility updated." parameter="publicationSaved"/>}
      {query.publicationIconSaved==="1"&&<RedirectSuccessToast message="Public project icon updated." parameter="publicationIconSaved"/>}
      {query.publicationIconError==="1"&&<RedirectErrorToast message="The public icon was not changed. Refresh and review it again." parameter="publicationIconError"/>}
      <div data-project-dashboard className={`group/dashboard grid min-w-0 items-start gap-3 sm:gap-4 ${hasDashboardManagement?"lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]":"lg:has-[[data-project-latest-update]]:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]"}`}>
      <section aria-label="Project details" className="grid min-w-0 gap-2 rounded-2xl bg-md-surface-container p-3 sm:p-4 lg:col-start-1 lg:row-start-1">
        <div className="grid min-w-0 grid-cols-[4.5rem_minmax(0,1fr)] items-start gap-2 sm:grid-cols-[5rem_minmax(0,1fr)] sm:gap-4">
          <div data-project-identity-badge className="grid min-w-0 justify-items-center pt-1">
            {isOwner&&directory.badgesReady?<ProjectBadgeSettings slug={project.slug} name={project.title} saved={badge}/>:<ProjectBadge slug={project.slug} name={project.title} badge={badge} size="preview"/>}
          </div>
          <div data-project-identity-fields className="grid min-w-0 gap-1">
            <InlineProjectDetail key={project.slug+":description"} field="description" publicIdentity={projectHasPublicPage} initial={{value:project.description,revision:project.updated_at}} save={canEdit?saveProjectDetail.bind(null,project.slug,"description"):undefined}/>
          </div>
        </div>
        {canEdit&&projectHasPublicPage&&<p className="text-xs text-fg-secondary">Changes here can appear on the public page.</p>}
        {isOwner&&publication?.enabled&&publication.detailsReady&&!publication.identityAutoSync&&publicProjectIconNeedsReview(publication)&&<a href="#project-publication" className="flex min-h-11 min-w-0 items-center gap-2 rounded-xl px-2 text-sm text-fg-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><span className="flex-1"><span className="font-medium">Update public icon</span><span className="block text-xs text-fg-secondary">The public page still shows the last approved icon.</span></span><ChevronRight aria-hidden="true" className="size-4 shrink-0 rtl:rotate-180"/></a>}
        <dl data-project-identity-meta className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1 border-t border-border-subtle pt-2 text-xs text-fg-secondary">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5"><dt>Started</dt><dd className="font-medium text-fg-primary"><time dateTime={project.created_at}>{new Intl.DateTimeFormat("en-US",{dateStyle:"medium",timeZone:"UTC"}).format(new Date(project.created_at))}</time></dd></div>
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5"><dt>Members</dt><dd className="font-medium tabular-nums text-fg-primary">{members?.length??"Unavailable"}</dd></div>
        </dl>
        <div data-project-context-actions className="flex min-w-0 flex-wrap items-center gap-2">
          <ProjectPublicPageLink href={publicPageHref}/>
          <PendingRouteLink prefetch={false} href={`/projects/${encodeURIComponent(slug)}/export`} className={actionButtonClass("outlined")+" shrink-0"}>
            <Download aria-hidden="true" className="size-4 shrink-0" /> {typeof progress?.commentaries==="number"&&progress.commentaries>0?"Preview & export":"Export"}
          </PendingRouteLink>
        </div>
      </section>
      <ProjectLatestUpdate projectId={project.id} canManage={isAdmin} publicPath={publicPageHref}/>
      <div data-project-core-progress className={`min-w-0 lg:col-start-1 lg:row-start-2 ${hasDashboardManagement?"":"lg:col-end-[-1]"}`}>
        <ProjectProgress progress={progressError ? null : progress as ProjectProgressData | null} slug={project.slug}/>
      </div>
      {hasDashboardManagement&&<div data-project-management className="grid min-w-0 content-start gap-3 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:group-has-[[data-project-latest-update]]/dashboard:row-span-1 lg:group-has-[[data-project-latest-update]]/dashboard:row-start-2">
        {(isAdmin||publication?.enabled||publication?.published||canManageShareLinks||canManagePublicWorks)&&<h2 className="sr-only">Sharing</h2>}
                {isAdmin&&<ProjectAnnouncementManager projectId={project.id} slug={project.slug}/>}
        {publication&&<ProjectPublication slug={project.slug} value={publication} scope={publicScope}/>}
        {(canManageShareLinks||canManagePublicWorks)&&<section aria-label="Project publishing tools" className="divide-y divide-border-subtle overflow-hidden rounded-2xl bg-md-surface-container">
          {canManageShareLinks&&<PendingRouteLink prefetch={false} className="flex min-h-11 min-w-0 items-center gap-2 px-3 py-2 text-sm font-medium hover:bg-md-surface-high focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring" href={"/projects/"+encodeURIComponent(project.slug)+"/link-share"}><span className="min-w-0 flex-1">Manage share links</span><ChevronRight className="size-4 shrink-0 rtl:rotate-180" aria-hidden="true"/></PendingRouteLink>}
          {canManagePublicWorks&&<PendingRouteLink prefetch={false} className="flex min-h-11 min-w-0 items-center gap-2 px-3 py-2 text-sm font-medium hover:bg-md-surface-high focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring" href={"/projects/"+encodeURIComponent(project.slug)+"/publication"}><span className="min-w-0 flex-1">Manage public works</span><ChevronRight className="size-4 shrink-0 rtl:rotate-180" aria-hidden="true"/></PendingRouteLink>}
        </section>}
      </div>}
      </div>
        </section>
      ) : null}

      {activeSection === "settings" ? (
        <section id="project-settings" aria-labelledby="project-settings-heading" className="grid min-w-0 scroll-mt-24 gap-4">
          <h2 id="project-settings-heading" className="sr-only">Settings</h2>
          <ProjectResearchLinks tools projectId={project.id} slug={slug}/>
          {hasComplimentaryProjectPro(user, project.owner_id, role)&&<ProFeaturePrompts complimentaryPro/>}
          {isAdmin&&<ProjectSupportManager projectId={project.id} slug={slug}/>}
          {backupAvailable&&<ProjectBackupDownload slug={slug}/>}
          {replaceAvailable&&<Link prefetch={false} href={`/projects/${encodeURIComponent(slug)}/find-replace`} className="flex min-h-12 items-center gap-3 rounded-2xl bg-md-surface-container px-4 py-3 text-sm font-medium hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><span className="flex-1">Find &amp; Replace</span><ChevronRight className="size-4 shrink-0 rtl:rotate-180" aria-hidden="true"/></Link>}
          {importPreviewAvailable&&<Link prefetch={false} href={`/projects/${encodeURIComponent(slug)}/import`} className="flex min-h-12 items-center gap-3 rounded-2xl bg-md-surface-container px-4 py-3 text-sm font-medium hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><Upload className="size-4 shrink-0" aria-hidden="true"/><span className="flex-1">Import commentary or translation</span><ChevronRight className="size-4 shrink-0 rtl:rotate-180" aria-hidden="true"/></Link>}
          <div className="rounded-2xl bg-md-surface-container p-4">
          <div className="grid min-w-0 gap-5 sm:grid-cols-2">
            {translationSettings && <TranslationSettings slug={slug} settings={translationSettings} owner={isOwner} result={query.translation} named={namedTranslations}/> }
            {numbering ? <section aria-labelledby="numbering-title" className="grid content-start gap-2">
              <h2 id="numbering-title" className="font-semibold">Verse numbering</h2>
              <p id="numbering-description" className="text-sm text-fg-secondary">Shared by everyone in this project. Your writing and links stay in place.</p>
              {query.numberingError && <StatusNotice tone="error">{query.numberingError === "forbidden"
                ? "Only the project owner can change verse numbering." : "Verse numbering could not be saved. Try again."}</StatusNotice>}
              {query.numberingSaved === "1" && <RedirectSuccessToast message="Verse numbering saved." parameter="numberingSaved" />}
              {isOwner && numbering.available ? <form action={updateProjectVerseNumbering.bind(null, project.slug)}>
                <SaveSelect label="Verse numbering" descriptionId="numbering-description" name="numbering" initial={numbering.value} options={VERSE_NUMBERINGS} saveLabel="Save verse numbering" pendingLabel="Saving verse numbering…"/>
              </form> : <p className="text-sm">{verseNumberingName(numbering.value)}</p>}
            </section> : null}
            {browseTradition?.available&&<section aria-labelledby="project-browse-tradition-title" className="grid content-start gap-2">
              <h2 id="project-browse-tradition-title" className="font-semibold">Project religion</h2>
              <p id="project-browse-tradition-description" className="text-sm text-fg-secondary">The collection members see first in Browse texts and the default book names for exports. Members can choose different names in Export.</p>
              {query.browseTraditionError&&<StatusNotice tone="error">{query.browseTraditionError==="forbidden"?"Only the project owner can change this preference.":"Project religion could not be saved. Try again."}</StatusNotice>}
              {query.browseTraditionSaved==="1"&&<RedirectSuccessToast message="Project religion saved." parameter="browseTraditionSaved"/>}
              {isOwner?<form action={updateProjectBrowseTradition.bind(null,project.slug)}>
                <SaveSelect name="tradition" label="Project religion" initial={browseTradition.value??""} options={BROWSE_TRADITION_CHOICES} descriptionId="project-browse-tradition-description" saveLabel="Save project religion" pendingLabel="Saving project religion…"/>
              </form>:<p className="text-sm">{BROWSE_TRADITION_CHOICES.find(option=>option.value===(browseTradition.value??""))?.label}</p>}
            </section>}
          </div>
          </div>
          
        </section>
      ) : null}

      {activeSection === "people" ? <div className="grid min-w-0 gap-4">
      <section id="project-people" aria-labelledby="project-people-heading" className="flex scroll-mt-24 flex-col gap-2">
        <h2 id="project-people-heading" className="sr-only">People</h2>
        {memberError ? (
          <RedirectError parameter="memberFailed"><StatusNotice tone="error">{memberMessage}</StatusNotice></RedirectError>
        ) : null}
        {query.accessSaved === "1" && isOwner ? <RedirectSuccessToast message="Access updated." parameter="accessSaved" /> : null}
        {wordContributions&&<WordContributionLegend value={wordContributions}/>}
        {unavailableWords&&<StatusNotice tone="warning">Word contribution shares are temporarily unavailable.</StatusNotice>}
        <ul className="divide-y divide-border-subtle overflow-hidden rounded-2xl bg-md-surface-container">
          {(members ?? []).map((member) => {
            const memberAccess = projectAccessFor(member);
            const memberId = member.user_id;
            const isSelf = memberId === user.id;
            const label = PROJECT_ACCESS_LABELS[memberAccess.level];
            const alias=aliases.get(memberId),name=names.get(memberId),handle=publicHandles.get(memberId);
            const memberLabel=name??alias??(isSelf?"You":"Collaborator");
            const identity=<span className="flex min-w-0 flex-1 items-center gap-2"><ProfileAvatar style={avatars.get(memberId)} fallback={name?[...name][0]:undefined}/><span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2"><span className="font-medium wrap-anywhere">{memberLabel}</span>{alias&&name&&<span className="text-xs text-fg-secondary wrap-anywhere">{alias}</span>}{isSelf&&memberLabel!=="You"&&<span className="text-xs text-fg-secondary">You</span>}</span></span>;
            const accessBody=isOwner&&memberAccess.level!=="owner"?(<div className="grid gap-3 px-3 pb-3">
                      {handle&&process.env.DRASHX_IDENTITY_CARDS_ENABLED!=="1"&&<Link href={"/people/"+handle} className={accountSecondaryButtonClass+" justify-self-start"}>View profile</Link>}
                      <form action={changeMemberRole} className="grid gap-3">
                        <input type="hidden" name="slug" value={project.slug} />
                        <input type="hidden" name="userId" value={memberId} />
                        <AccessFields key={`${memberAccess.level}:${memberAccess.permissions.join(",")}`}
                          initial={memberAccess.level} selected={memberAccess.level === "custom" ? memberAccess.permissions : []} granularAccess={granularAccess} />
                        <PendingSubmitButton pendingLabel="Saving access…" className={`${accountSecondaryButtonClass} w-fit`}>Save access</PendingSubmitButton>
                      </form>
                      <RemoveMember name={memberLabel} preview={previewMemberCleanup.bind(null,project.slug,memberId)} remove={removeMemberWithChoice.bind(null,project.slug,memberId)}/>
                    </div>):null;
            return (
              <li key={memberId} className="min-w-0 text-sm">
                {isOwner && memberAccess.level !== "owner" ? (process.env.DRASHX_IDENTITY_CARDS_ENABLED==="1"&&alias?<MemberAccessDisclosure label={label} name={memberLabel} identity={<IdentityCardTrigger username={alias} fallbackHref={handle?"/people/"+handle:undefined} className="min-w-0 flex-1">{identity}</IdentityCardTrigger>}>{accessBody}</MemberAccessDisclosure>:
                  <details className="group/member">
                    <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-3 py-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring hover:bg-md-surface-high [&::-webkit-details-marker]:hidden">
                      {identity}<span className="sr-only">: Manage access</span>
                      <span className={infoPillClass}>{label}</span>
                      <ChevronDown aria-hidden="true" className="size-4 shrink-0 group-open/member:rotate-180" />
                    </summary>
                    {accessBody}
                  </details>
                ) : (
                  <div className="flex min-h-12 items-center gap-3 px-3 py-2">
                    <IdentityCardTrigger username={alias} fallbackHref={handle?"/people/"+handle:undefined} className="min-w-0 flex-1">{identity}</IdentityCardTrigger>
                    <span className={infoPillClass}>{label}</span>
                  </div>
                )}
                {bios.has(memberId)&&<ProjectMemberBio bio={bios.get(memberId)!}/>}
                {wordContributions?.members.has(memberId)&&<MemberWordContributions counts={wordContributions.members.get(memberId)!} totals={wordContributions.totals} unassigned={wordContributions.unassigned}>{contributions?.members.has(memberId)&&<MemberContributionCounts counts={contributions.members.get(memberId)!} totals={contributions.totals}/>}</MemberWordContributions>}
              </li>
            );
          })}
        </ul>
      </section>
      {role!=="owner"&&project.owner_id!==user.id&&<LeaveProject title={project.title} leave={leaveProject.bind(null,{id:project.id,slug:project.slug})}/>}

      {isOwner ? <>
        <details id="project-invites" open={openInvites || undefined} className="group scroll-mt-24 rounded-2xl bg-md-surface-container">
          <summary className={sectionToggleClass}>
            <UserPlus aria-hidden="true" className="size-5 shrink-0" />
            <span className="flex-1">Invite collaborators</span>
            <ChevronDown aria-hidden="true" className="size-5 shrink-0 group-open:rotate-180" />
          </summary>
          <div className="grid gap-4 px-5 pb-5 pt-1">
            <p className="text-sm leading-6 text-fg-secondary">
              {directAvailable?"Invite with an exact username or email. The recipient decides whether to join.":"Create an invitation link for a specific email address. The recipient signs in with that address."}
            </p>
            {inviteNotice ? <RedirectError parameter="inviteFailed"><StatusNotice tone="error">{inviteNotice}</StatusNotice></RedirectError> : null}
            {query.usernameRequested==="1"&&<StatusNotice tone="success">Invitation requested. If the username is eligible, the recipient can accept in DrashX.</StatusNotice>}
            {mailStatus==="accepted"&&<StatusNotice tone="success">Email accepted by the mail provider. Delivery is not confirmed.</StatusNotice>}
            {mailStatus==="unconfirmed"&&<StatusNotice tone="warning">Email delivery is not confirmed. If the invitation is still pending, its link is available to copy below.</StatusNotice>}
            {query.inviteCreated === "1" ? <RedirectSuccessToast message="Invitation link ready." parameter="inviteCreated" /> : null}
            {query.inviteRevoked === "1" ? <RedirectSuccessToast message="Invite revoked." parameter="inviteRevoked" /> : null}
            {query.singleInviteCreated==="1"&&<RedirectSuccessToast message="Single-use link ready to copy." parameter="singleInviteCreated"/>}
            {query.inviteAccessSaved==="1"&&<RedirectSuccessToast message="Invitation access updated." parameter="inviteAccessSaved"/>}
            {directAvailable?<DirectInviteForm slug={project.slug}/>:<form action={inviteMember} className="grid gap-3">
              <input type="hidden" name="slug" value={project.slug} />
              <label className="flex min-w-0 flex-col gap-1 text-sm">
                Email
                <input name="email" type="email" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} required className={fieldClass} />
              </label>
              <AccessFields granularAccess={granularAccess} />
              <PendingSubmitButton pendingLabel="Creating link…" className={`${accountSecondaryButtonClass} w-fit`}>Create link</PendingSubmitButton>
            </form>}
            {singleAvailable&&<SingleUseInviteForm slug={project.slug}/>}
            {(members??[]).some(member=>member.user_id!==project.owner_id)&&!hasComplimentaryProjectPro(user,project.owner_id,role)&&<Suspense fallback={null}><ComparePlansLink/></Suspense>}
          </div>
        </details>
        {/* Nothing waiting, nothing past and nothing failed: no empty card. */}
        {(inviteLoadError||usernameOutboxError||singleOutbox.error||singleInvites.length>0||usernameInvites.length>0||pendingEmails.length>0||expiredEmails.length>0||declinedEmails.length>0)&&<section aria-labelledby="pending-invitations-heading" className="grid min-w-0 gap-3 rounded-2xl bg-md-surface-container p-3">
          <h2 id="pending-invitations-heading" className="text-sm font-semibold">Pending invites{!inviteLoadError&&!usernameOutboxError&&!singleOutbox.error&&<> ({pendingSingles.length+pendingUsernames.length+pendingEmails.length})</>}</h2>
          {inviteLoadError||usernameOutboxError||singleOutbox.error ? <StatusNotice tone="error" retry>Pending invites could not be loaded.</StatusNotice> : null}
            {pendingSingles.length>0&&<ul aria-label="Single-use invitation links" className="grid gap-2">{pendingSingles.map(invite=><li key={invite.id} className="grid gap-2 rounded-2xl bg-surface p-3 text-sm"><p className="font-medium">Single-use link</p><p className="text-fg-secondary">{PROJECT_ACCESS_LABELS[invite.level]} · Unused · Expires {formatInvitationExpiry(invite.expiresAt)}</p>{pendingAccessAvailable&&<PendingInviteAccess slug={project.slug} kind="single" id={invite.id} revision={invite.revision} level={invite.level} permissions={invite.permissions} recipient="single-use invitation"/>}<div className="flex flex-wrap items-center gap-2">{invite.token&&singleInvitePath(invite.token)&&<CopyLink path={singleInvitePath(invite.token)!} email="single-use invitation"/>}<form action={revokeSingleUseInvite}><input type="hidden" name="slug" value={project.slug}/><input type="hidden" name="inviteId" value={invite.id}/><PendingSubmitButton pendingLabel="Revoking…" aria-label="Revoke single-use link" className={accountSecondaryButtonClass}>Revoke</PendingSubmitButton></form></div></li>)}</ul>}
            {pendingUsernames.length>0&&<ul aria-label="Requested username invitations" className="grid gap-2">
              {pendingUsernames.map(invite=><li key={invite.id} className="grid gap-2 rounded-2xl bg-surface p-3 text-sm">
                <div className="min-w-0"><p className="font-medium wrap-anywhere">@{invite.requestedUsername}</p><p className="text-fg-secondary">{PROJECT_ACCESS_LABELS[invite.accessLevel]} · Requested · Expires {formatInvitationExpiry(invite.expiresAt)}</p></div>
                {pendingAccessAvailable&&invite.revision!==undefined&&<PendingInviteAccess slug={project.slug} kind="username" id={invite.id} revision={invite.revision} level={invite.accessLevel} permissions={invite.permissions??[]} recipient={"@"+invite.requestedUsername}/>}
                <form action={revokeUsernameInvite}><input type="hidden" name="slug" value={project.slug}/><input type="hidden" name="inviteId" value={invite.id}/><PendingSubmitButton pendingLabel="Revoking…" aria-label={`Revoke invitation for @${invite.requestedUsername}`} className="min-h-11 rounded-full px-4 font-medium text-fg-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring">Revoke</PendingSubmitButton></form>
              </li>)}
            </ul>}
            {pendingEmails.length ? (
              <ul aria-label="Pending invitations" className="grid gap-2">
                {pendingEmails.map((invite) => (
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
                      {pendingAccessAvailable&&invite.revision!==undefined&&(()=>{const level=projectAccessFor(invite).level;return level!=="owner"?<PendingInviteAccess slug={project.slug} kind="email" id={invite.id} revision={invite.revision} level={level} permissions={invite.permissions??[]} recipient={invite.email}/>:null;})()}
                      <div className="flex flex-wrap items-center gap-2">
                        <CopyLink path={`/invite/${encodeURIComponent(invite.token)}`} email={invite.email} />
                        {directAvailable&&<form action={emailExistingInvite}><input type="hidden" name="slug" value={project.slug}/><input type="hidden" name="inviteId" value={invite.id}/><PendingSubmitButton pendingLabel="Requesting email…" aria-label={`Email invite for ${invite.email}`} className={accountSecondaryButtonClass}>Email link</PendingSubmitButton></form>}
                        <form action={revokeInvite}>
                          <input type="hidden" name="slug" value={project.slug} />
                          <input type="hidden" name="inviteId" value={String(invite.id)} />
                          <PendingSubmitButton pendingLabel="Revoking invite…" aria-label={`Revoke invite for ${invite.email}`} className="min-h-12 rounded-full px-4 font-medium text-fg-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring">Revoke</PendingSubmitButton>
                        </form>
                      </div>
                    </li>
                ))}
              </ul>
            ) : null}
            {(pastUsernames.length>0||expiredEmails.length>0||declinedEmails.length>0||pastSingles.length>0)&&<details className="rounded-xl bg-surface p-3 text-sm">
              <DisclosureSummary>Previous invitations</DisclosureSummary>
              <ul className="mt-2 grid gap-2 text-fg-secondary">{pastSingles.map(invite=><li key={`single-${invite.id}`}>Single-use link · {invite.state}</li>)}{pastUsernames.map(invite=><li key={`username-${invite.id}`} className="wrap-anywhere">@{invite.requestedUsername} · {invite.state}</li>)}{declinedEmails.map(invite=><li key={`declined-${invite.id}`} className="wrap-anywhere">{invite.email} · Declined</li>)}{expiredEmails.map(invite=><li key={`email-${invite.id}`} className="flex flex-wrap items-center justify-between gap-2"><span className="wrap-anywhere">{invite.email} · Expired</span><form action={revokeInvite}><input type="hidden" name="slug" value={project.slug}/><input type="hidden" name="inviteId" value={invite.id}/><PendingSubmitButton pendingLabel="Removing…" aria-label={`Remove expired invite for ${invite.email}`} className="min-h-11 rounded-full px-3 font-medium text-fg-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring">Remove</PendingSubmitButton></form></li>)}</ul>
            </details>}
        </section>}
      </> : null}
      </div> : null}
    </main>
  );
}

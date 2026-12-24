import {decodeContributionTotals} from "@/lib/profile-portfolio";
import {profileSectionVisibilityColumns,profileSectionVisibilityFields,emptyProfileSectionVisibility,readProfileSectionVisibility} from "@/lib/profile-section-visibility";
import {safePrivateCount} from "@/lib/profile-follow";
import {ProfileVisibilitySwitch} from "./profile-visibility-switch";
import {decodeProjectBioVisibility} from "@/lib/project-member-bios";
import {loadPublicationCredit,loadProjectCreditSettings} from "@/lib/publication-credit-data";
import { PageBackLink, pageBackTitleRowClass } from "@/app/components/page-back-link";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronDown, Eye, Globe2, Heart, Link2, LockKeyhole, Pencil, Save, Shield, UserRound, Share2, LibraryBig } from "lucide-react";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { currentPrivacyPublication } from "@/lib/privacy-publication";
import { decodeUsernameStatus, usernameExplanation } from "@/lib/username-status";
import { parseAvatarSelection } from "@/lib/avatar-selection";
import {defaultAvatar} from "@/lib/avatar-options";
import { CollaborationName } from "./collaboration-name";
import { PresetAvatarPicker } from "./preset-avatar-picker";
import { currentUser } from "@/lib/supabase/server";
import { emptyDraft, profileInterests, publicProfileHref } from "@/lib/public-profile";
import { accountButtonClass, accountControlClass } from "@/app/components/account-fields";
import { RedirectSuccessToast } from "@/app/components/action-toast";
import { actionButtonClass } from "@/app/components/action-button";
import { PendingSubmitButton } from "@/app/components/pending-submit-button";
import { StatusNotice } from "@/app/components/status-notice";
import { Skeleton } from "@/app/components/skeleton";
import { saveProfileDraft, unpublishProfile } from "./actions";
import { TraditionFields } from "./tradition-fields";
import { ProfileForm } from "./profile-form";
import { siteUrl } from "@/lib/site-url";
import { ProfileLanguageField } from "./profile-language-field";
import { ProfilePreviewJump } from "./profile-preview-jump";
import { profileEditorSnapshot } from "@/lib/profile-editor-revision";
import { profileColumnUnavailable } from "@/lib/profile-publication-intent.mjs";

export const metadata: Metadata = { title:"Profile · DrashX", robots:{index:false,follow:false} };
const field = accountControlClass;
const label = "grid min-w-0 content-start gap-1 text-sm font-medium";
const check = "flex min-h-11 min-w-0 items-center gap-2.5 text-sm";
const section = "min-w-0";
const summary = "flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 py-2 text-sm font-medium hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden";

function SectionArrow() {
  return <ChevronDown aria-hidden="true" className="ms-auto size-4 shrink-0 group-open:rotate-180" />;
}

async function ProfileDraftPage({searchParams}: {searchParams:Promise<{error?:string; saved?:string; unpublished?:string; collaborationSaved?:string;creditSaved?:string;projectCreditSaved?:string}>}) {
  const query=await searchParams;
  const {supabase,user}=await currentUser();
  if(!supabase||!user)redirect("/login?next=/profile");
  const fields = "public_name,handle,bio,status,religion,show_religion,denomination,show_denomination,interests,primary_language,published,publication_consent_at,author_url,organization_name,organization_url,project_titles,show_projects,image_data,avatar_style,show_avatar_public,show_avatar_project,updated_at";
  const [withDiscovery, projects, privacy, identity, usernameResult] = await Promise.all([
    supabase.from("public_profile_drafts").select(`${fields},search_discoverable`).eq("user_id",user.id).maybeSingle(),
    supabase.from("projects").select("id,title").eq("owner_id",user.id).order("id"),
    currentPrivacyPublication(supabase),
    supabase.from("profiles").select("collaboration_name,collaboration_revision").eq("id",user.id).maybeSingle(),
    supabase.rpc("my_username_status"),
  ]);
  const [linkAvailable,ownLinks,workAvailable,ownPublications,totalsResult]=await Promise.all([supabase.rpc("link_share_available"),supabase.rpc("my_link_shares"),supabase.rpc("work_publication_available"),supabase.rpc("my_work_publications"),supabase.rpc("my_profile_contribution_totals")]);
  const [credit,projectCredits,bioVisibilityResult,sectionResult,followCounts,bookstoreResult,customCapability,expandedCapability,slotsCapability,studioCapability,redesignCapability]=await Promise.all([loadPublicationCredit(supabase),loadProjectCreditSettings(supabase),supabase.rpc("my_project_bio_visibility"),supabase.from("public_profile_drafts").select(profileSectionVisibilityColumns).eq("user_id",user.id).maybeSingle(),supabase.rpc("my_follow_counts"),supabase.from("public_profile_drafts").select("bookstore_url,show_bookstore_public").eq("user_id",user.id).maybeSingle(),supabase.rpc("profile_custom_avatar_capability"),supabase.rpc("profile_custom_avatar_expanded_capability"),supabase.rpc("profile_custom_avatar_slots_capability"),supabase.rpc("profile_custom_avatar_studio_capability"),supabase.rpc("profile_custom_avatar_redesign_capability")]);
  const bioVisibility=bioVisibilityResult.error?null:decodeProjectBioVisibility(bioVisibilityResult.data);
  const sectionMissing=!!sectionResult.error&&profileSectionVisibilityFields.some(([key])=>profileColumnUnavailable(sectionResult.error,key));
  const sectionVisibility=sectionResult.error?null:(sectionResult.data===null?emptyProfileSectionVisibility():readProfileSectionVisibility(sectionResult.data));
  const sectionsKnown=sectionMissing||sectionVisibility!==null;
  const counts=!followCounts.error&&Array.isArray(followCounts.data)?followCounts.data[0]:null;
  const hasDiscovery=!profileColumnUnavailable(withDiscovery.error,"search_discoverable");
  const draftResult=hasDiscovery?withDiscovery:await supabase.from("public_profile_drafts").select(fields).eq("user_id",user.id).maybeSingle();
  const snapshot=sectionsKnown&&!draftResult.error&&!projects.error?profileEditorSnapshot(draftResult.data,hasDiscovery):null;
  const username=usernameResult.error?null:decodeUsernameStatus(usernameResult.data);
  const bookstoreAvailable=!bookstoreResult.error&&(bookstoreResult.data===null||(typeof bookstoreResult.data.bookstore_url==="string"&&typeof bookstoreResult.data.show_bookstore_public==="boolean"));
  const d={...(snapshot?.draft??emptyDraft),...(bookstoreAvailable?bookstoreResult.data??{bookstore_url:"",show_bookstore_public:false}:{}),...(sectionVisibility??{}),followers_count:safePrivateCount(counts?.followers),following_count:safePrivateCount(counts?.following),...(bioVisibility?{show_bio_project:bioVisibility.visible,show_bio_public:bioVisibility.publicVisible}:{}),handle:username?.handle??snapshot?.draft.handle??null};
  const publicHref = snapshot?publicProfileHref(d):null;
  const errors:Record<string,string> = {
    "project-credit-invalid":"Choose a valid project Credit name.",
    "project-credit-stale":"The choice could not be saved. Review current project membership and Pro eligibility.",
    "credit-invalid":"Choose a Credit name of up to 80 characters.",
    "credit-stale":"Your publication credit was not saved. Reload and review your current choice.",
    "collaboration-name":"Choose a name of 1–80 characters.",
    "collaboration-stale":"Your name was changed elsewhere. Reload and try again.",
    "username-invalid":"Choose a valid URL-safe username.",
    "username-pro":"Further username changes require Pro.",
    "username-cooldown":"Your username is not eligible to change yet.",
    avatar:"Choose a valid avatar.",
    "avatar-unavailable":"Custom avatar editing is temporarily unavailable.",
    fields:"Check the length of each field and use a lowercase URL handle.",
    website:"Enter an HTTPS website without sign-in credentials.",
    bookstore:"Enter a valid HTTP or HTTPS bookstore URL without sign-in credentials.",
    projects:"Choose up to six projects that you own.",
    image:"Choose a JPEG, PNG, or WebP picture under 700 KB.",
    save:"The profile could not be saved.",
    stale:"Your profile changed since this editor was opened. No changes were saved. The latest saved values are below; review them before editing.",
    tradition:"Choose a religion and denomination, or enter your own under Other.",
    language:"Choose an available primary language.",
    publish:"Enter a display name and handle before publishing.",
    privacy:"Accept the current Privacy Policy in Settings before publishing.",
    handle:"That public handle is already taken.",
    unpublish:"The profile could not be unpublished.",
  };

  const published = Boolean(publicHref);
  const handleHint = "profile-handle-help";
  const urlPrefix=new URL(siteUrl()).hostname+"/people/";
  const profileProjectList=(projects.data??[]).map(p=>({id:Number(p.id),title:String(p.title)}));
  const manageLinks=linkAvailable.data===true||Array.isArray(ownLinks.data)&&ownLinks.data.length>0;
  const manageWorks=workAvailable.data===true||Array.isArray(ownPublications.data)&&ownPublications.data.length>0||!totalsResult.error&&decodeContributionTotals(totalsResult.data);
  const initialPanel = ["image","language"].includes(query.error??"")?"details":["website","bookstore"].includes(query.error??"")?"websites":["tradition","projects"].includes(query.error??"")?"visibility":query.error==="privacy"?"privacy":"identity";
  return <main className="mx-auto grid w-full max-w-6xl min-w-0 flex-1 content-start gap-3 px-3 py-4 sm:px-6 sm:py-6">
    <header className="grid gap-1 border-b border-border-subtle pb-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <div className={pageBackTitleRowClass}>
            <PageBackLink href="/profile/view" label="Back to Profile" />
            <h1 className="text-2xl font-semibold">Profile</h1>
          </div>
          {snapshot && <span className="inline-flex items-center gap-1.5 rounded-full bg-md-secondary-container px-2.5 py-1 text-xs font-medium text-md-on-secondary-container">
            {published ? <Globe2 aria-hidden="true" className="size-3.5" /> : <LockKeyhole aria-hidden="true" className="size-3.5" />}
            {published ? "Public" : "Not published"}
          </span>}
        </div>
        {snapshot && publicHref && <Link className={actionButtonClass("quiet",true)} href={publicHref} prefetch={false} aria-label="View public profile" title="View public profile"><Eye className="size-5" aria-hidden="true" /></Link>}
      </div>
      <p className="max-w-prose text-sm text-fg-secondary">Edit your public profile. Account details and private project contents stay private.</p>
    </header>
    {query.projectCreditSaved==="1"&&<RedirectSuccessToast message="Project Credit saved." parameter="projectCreditSaved"/>}
    {query.creditSaved==="1"&&<RedirectSuccessToast message="Publication credit saved." parameter="creditSaved"/>}
    {query.collaborationSaved==="1"&&<RedirectSuccessToast message="Name saved." parameter="collaborationSaved"/>}
    {query.saved==="1" && <RedirectSuccessToast message="Profile saved." parameter="saved"/>}
    {query.unpublished==="1" && <RedirectSuccessToast message="Profile unpublished." parameter="unpublished"/>}
    {query.error && errors[query.error] && <StatusNotice tone="error">{errors[query.error]}</StatusNotice>}
    {!snapshot||!username ? <StatusNotice tone="warning">Your saved profile could not be loaded. Reload this page before editing; no changes were made.</StatusNotice> :
      <ProfileForm projectBioAvailable={!!bioVisibility?.enabled} key={snapshot.revision} action={saveProfileDraft} unpublishAction={unpublishProfile} initial={{...d,avatar_style:d.show_avatar_public&&d.show_avatar_project?d.avatar_style??defaultAvatar:defaultAvatar,show_avatar_public:true,show_avatar_project:true,show_photo_public:false}} revision={snapshot.revision} projects={profileProjectList} identity={
          <section aria-label="Profile identity" className="grid min-w-0 gap-3 rounded-2xl bg-md-surface-container p-3 sm:p-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold"><UserRound aria-hidden="true" className="size-4"/> Profile identity</h2>
            <div className="grid min-w-0 grid-cols-[5.5rem_minmax(0,1fr)] items-start gap-3 sm:grid-cols-[6.5rem_minmax(0,1fr)]">
              <PresetAvatarPicker initial={parseAvatarSelection(draftResult.data?.avatar_style)} customAvailable={!customCapability.error&&customCapability.data===true} expandedAvailable={!expandedCapability.error&&expandedCapability.data===true} slotsAvailable={!slotsCapability.error&&slotsCapability.data===true} studioAvailable={!studioCapability.error&&studioCapability.data===true} redesignAvailable={!redesignCapability.error&&redesignCapability.data===true} publiclyVisible={draftResult.data?.show_avatar_public===true} projectVisible={draftResult.data?.show_avatar_project===true} revision={snapshot.revision}/>
              <div className="grid min-w-0 gap-2">
                {!identity.error&&identity.data&&Number.isSafeInteger(identity.data.collaboration_revision)&&<CollaborationName name={identity.data.collaboration_name} revision={String(identity.data.collaboration_revision)}/>}
                {identity.error&&<StatusNotice tone="warning">Your name could not be loaded.</StatusNotice>}
                <label className={label}>Status update<input name="status" form="profile-editor" className={field} defaultValue={d.status} maxLength={160}/></label>
                <label className={label}>Bio<textarea name="bio" aria-label="Bio" form="profile-editor" className={`${field} py-2`} defaultValue={d.bio} maxLength={2000} rows={3}/></label>
              </div>
            </div>
              <label className={label}>Username
                <span className="flex min-h-12 min-w-0 items-center rounded-lg border border-border-control bg-surface px-3 focus-within:ring-2 focus-within:ring-focus-ring">
                  <span aria-hidden="true" className="shrink-0 text-xs font-normal text-fg-secondary">{urlPrefix}</span>
                  <input name="handle" form="profile-editor" aria-label="Username" aria-describedby={handleHint+" profile-username-eligibility"} className="min-w-0 flex-1 border-0 bg-transparent py-2 text-base text-fg-primary outline-none" defaultValue={d.handle??""} readOnly={!username.canChange} maxLength={30} placeholder="username" autoCapitalize="none"/>
                </span>
                <span id={handleHint} className="text-xs font-normal text-fg-secondary-elevated">Your profile address: {urlPrefix}{d.handle??"username"}</span>
                <span id="profile-username-eligibility" className="text-xs text-fg-secondary-elevated">{usernameExplanation(username)}</span>
              </label>
              {(credit||projectCredits)&&<Link href="/profile/credits" className="flex min-h-11 items-center justify-between gap-2 border-t border-border-subtle pt-2 text-sm font-medium text-md-primary focus-visible:outline-2 focus-visible:outline-focus-ring">Manage credits <ChevronDown aria-hidden="true" className="size-4 -rotate-90 rtl:rotate-90"/></Link>}
          </section>}>
          <div data-profile-editor-sections className="grid min-w-0 divide-y divide-border-subtle rounded-xl border border-border-subtle bg-md-surface-container">
          <details name="profile-panel" open={initialPanel==="privacy"} className={`${section} group`}>
            <summary className={summary}><Shield aria-hidden="true" className="size-4 shrink-0" /> Privacy <SectionArrow/></summary>
            <div className="grid gap-1 border-t border-border-subtle p-3 sm:p-4">
            <label className={`${check} font-medium`}>{privacy && <input type="hidden" name="profile_privacy_version" value={privacy.version}/>}<input type="checkbox" name="published" defaultChecked={d.published}/> Publish profile</label>
            {hasDiscovery && <label className={check}><input type="checkbox" name="search_discoverable" defaultChecked={d.search_discoverable ?? false}/> Show my published profile in search</label>}
            <p className="text-sm text-fg-secondary-elevated">If published, anyone with the link can see your public fields. Saving applies these choices.</p>
            <label className={label}>Published profile name<input name="public_name" autoComplete="nickname" className={field} defaultValue={d.public_name} maxLength={80}/><span className="text-xs text-fg-secondary">Name shown on your published profile, separate from your collaboration and book credit name.</span></label>
            {bioVisibility&&<input type="hidden" name="public_bio_present" value="1"/>}
            {bioVisibility&&!sectionVisibility&&<div className="grid gap-1"><ProfileVisibilitySwitch name="show_bio_public" label="Show bio on my public profile" checked={bioVisibility.publicVisible}/><p className="text-xs text-fg-secondary">This only applies if your profile is published.</p></div>}
            {sectionVisibility&&<fieldset className="mt-2 grid min-w-0 gap-0.5 border-t border-border-subtle pt-2">
              <legend className="text-xs font-semibold text-fg-secondary">Public profile details</legend>
              <p className="text-xs text-fg-secondary">Only the selected details appear after you publish. Relationship counts share totals, not individual identities.</p>
              <input type="hidden" name="profile_section_visibility_present" value="1"/>
              {sectionVisibility.show_photo_public&&<input type="hidden" name="show_photo_public" value="1"/>}{profileSectionVisibilityFields.filter(([key])=>key!=="show_photo_public").map(([key,title])=><ProfileVisibilitySwitch key={key} name={key} label={key==="show_bio_public"?"Show bio on my public profile":title} checked={sectionVisibility[key]} grouped/>)}
            </fieldset>}
            {bioVisibility&&(bioVisibility.enabled||bioVisibility.visible)&&<div className="mt-2 grid gap-1 border-t border-border-subtle pt-2">
              <input type="hidden" name="project_bio_present" value="1"/>
              <ProfileVisibilitySwitch name="show_bio_project" label="Show my bio to project collaborators" checked={bioVisibility.visible}/>
              <p className="text-xs text-fg-secondary">Shared only with current members of projects you belong to, even when your public profile is private. Change or withdraw this choice at any time. Saving applies it.</p>
              {!bioVisibility.enabled&&<p className="text-xs text-fg-secondary">Sharing is paused; you can still withdraw your saved choice.</p>}
            </div>}

            </div>
          </details>
          <details name="profile-panel" id="profile-more" open={initialPanel==="details"} className={`${section} group`}>
            <summary className={summary}><Pencil aria-hidden="true" className="size-4 shrink-0" /> More profile details <SectionArrow /></summary>
            <div className="grid min-w-0 gap-3 border-t border-border-subtle px-3 py-3 sm:grid-cols-2 sm:px-4">
              <ProfileLanguageField initial={d.primary_language}/>
              {d.image_data && <label className={check}><input type="checkbox" name="remove_image"/> Remove previously saved photo</label>}
            </div>
          </details>
          <details name="profile-panel" open={initialPanel==="websites"} className={`${section} group`}>
            <summary className={summary}><Link2 aria-hidden="true" className="size-4 shrink-0" /> Websites <SectionArrow /></summary>
            <div className="grid min-w-0 gap-3 border-t border-border-subtle px-3 py-3 sm:grid-cols-2 sm:px-4">
              <label className={label}>Author website<input name="author_url" type="url" placeholder="https://" className={field} defaultValue={d.author_url} maxLength={300}/></label>
              <label className={label}>Organization name<input name="organization_name" className={field} defaultValue={d.organization_name} maxLength={120}/></label>
              <label className={label}>Organization website<input name="organization_url" type="url" placeholder="https://" className={field} defaultValue={d.organization_url} maxLength={300}/></label>
              {bookstoreAvailable&&<><input type="hidden" name="bookstore_visibility_present" value="1"/><label className={label}>Bookstore<input name="bookstore_url" type="url" placeholder="https://" className={field} defaultValue={d.bookstore_url??""} maxLength={300}/></label><ProfileVisibilitySwitch name="show_bookstore_public" label="Show bookstore on my public profile" checked={d.show_bookstore_public===true} grouped/></>}
            </div>
          </details>
          <details name="profile-panel" open={initialPanel==="visibility"} className={`${section} group`}>
            <summary className={summary}><Shield aria-hidden="true" className="size-4 shrink-0" /> Religion and project visibility <SectionArrow /></summary>
            <div className="grid min-w-0 gap-3 border-t border-border-subtle px-3 py-3 sm:px-4">
              <TraditionFields religion={d.religion} denomination={d.denomination} showReligion={d.show_religion} showDenomination={d.show_denomination}/>
              <fieldset className="grid min-w-0 border-t border-border-subtle pt-2">
                <legend className="pe-2 text-sm font-medium">Project titles</legend>
                <label className={check}><input type="checkbox" name="show_projects" defaultChecked={d.show_projects}/> Show selected project titles when published</label>
                {(projects.data??[]).length > 0 && <><p className="text-sm text-fg-secondary-elevated">Choose up to six projects you own. Only their titles are shown.</p>
                  {(projects.data??[]).map(p=><label key={p.id} className={check}><input className="shrink-0" type="checkbox" name="project" value={p.id} defaultChecked={d.project_titles.includes(p.title)}/><span className="wrap-anywhere">{p.title}</span></label>)}</>}
              </fieldset>
            </div>
          </details>
          <details name="profile-panel" className={`${section} group`}>
            <summary className={summary}><Heart aria-hidden="true" className="size-4 shrink-0" /> Areas of interest <SectionArrow /></summary>
            <fieldset className="grid min-w-0 gap-x-3 border-t border-border-subtle px-3 py-2 sm:grid-cols-2 sm:px-4">
              <legend className="sr-only">Areas of interest</legend>
              {profileInterests.map(([key,name])=><label key={key} className={check}><input className="shrink-0" type="checkbox" name="interest" value={key} defaultChecked={d.interests.includes(key)}/>{name}</label>)}
            </fieldset>
          </details>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <PendingSubmitButton pendingLabel="Saving profile…" className={accountButtonClass}><Save aria-hidden="true" className="size-4" /> Save profile</PendingSubmitButton>
            <ProfilePreviewJump className={actionButtonClass("quiet")+" lg:hidden"}><Eye aria-hidden="true" className="size-4"/> Live preview</ProfilePreviewJump>
          </div>
      </ProfileForm>}
      {(manageLinks||manageWorks)&&<nav aria-label="Profile management" className="flex min-w-0 flex-wrap gap-1 border-t border-border-subtle pt-2">
        {manageLinks&&<Link className={actionButtonClass("quiet")} href="/profile/shares"><Share2 aria-hidden="true" className="size-4"/> Manage share links</Link>}
        {manageWorks&&<Link className={actionButtonClass("quiet")} href="/profile/publications"><LibraryBig aria-hidden="true" className="size-4"/> Published works and contribution totals</Link>}
      </nav>}
    </main>;
}

export default function Page(props:Parameters<typeof ProfileDraftPage>[0]) {
  return <Suspense fallback={<main aria-busy="true" className="mx-auto grid w-full max-w-6xl min-w-0 content-start gap-3 px-3 py-4 sm:px-6 sm:py-6">
      <div className="grid gap-2 border-b border-border-subtle pb-2"><Skeleton className="h-11 w-36"/><Skeleton className="h-5 w-full max-w-sm"/></div>
      <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]"><div className="grid min-w-0 content-start gap-3"><div className="grid gap-3 rounded-2xl bg-md-surface-container p-3"><Skeleton className="h-5 w-28"/><div className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-3 sm:grid-cols-[6.5rem_minmax(0,1fr)]"><Skeleton className="aspect-square w-full rounded-full"/><div className="grid gap-2"><Skeleton className="h-11 w-full"/><Skeleton className="h-11 w-full"/><Skeleton className="h-20 w-full"/></div></div><Skeleton className="h-12 w-full"/></div><div className="grid gap-1 rounded-xl bg-md-surface-container p-1">{Array.from({length:5},(_,i)=><Skeleton key={i} className="h-11 w-full rounded-lg"/>)}</div><Skeleton className="h-11 w-32 rounded-full"/></div><Skeleton className="hidden h-52 w-full lg:block"/></div>
    </main>}><ProfileDraftPage {...props}/></Suspense>;
}

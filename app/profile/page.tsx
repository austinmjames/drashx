import { PageBackLink, pageBackTitleRowClass } from "@/app/components/page-back-link";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronDown, Eye, Globe2, Heart, Link2, LockKeyhole, Pencil, Save, Shield, UserRound } from "lucide-react";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { currentPrivacyPublication } from "@/lib/privacy-publication";
import { currentUser } from "@/lib/supabase/server";
import { emptyDraft, profileInterests, publicProfileHref } from "@/lib/public-profile";
import { accountButtonClass, accountControlClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import { RedirectSuccessToast } from "@/app/components/action-toast";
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
const section = "min-w-0 rounded-2xl bg-md-surface-container ring-1 ring-border-subtle";
const summary = "flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden";

function SectionArrow() {
  return <ChevronDown aria-hidden="true" className="ms-auto size-4 shrink-0 group-open:rotate-180" />;
}

async function ProfileDraftPage({searchParams}: {searchParams:Promise<{error?:string; saved?:string; unpublished?:string}>}) {
  const query=await searchParams;
  const {supabase,user}=await currentUser();
  if(!supabase||!user)redirect("/login?next=/profile");
  const fields = "public_name,handle,bio,status,religion,show_religion,denomination,show_denomination,interests,primary_language,published,publication_consent_at,author_url,organization_name,organization_url,project_titles,show_projects,image_data,updated_at";
  const [withExtras, projects, privacy] = await Promise.all([
    supabase.from("public_profile_drafts").select(`${fields},search_discoverable,bookstore_url`).eq("user_id",user.id).maybeSingle(),
    supabase.from("projects").select("id,title").eq("owner_id",user.id).order("id"),
    currentPrivacyPublication(supabase),
  ]);
  const hasBookstore=!profileColumnUnavailable(withExtras.error,"bookstore_url");
  const withDiscovery=hasBookstore?withExtras:await supabase.from("public_profile_drafts").select(`${fields},search_discoverable`).eq("user_id",user.id).maybeSingle();
  const hasDiscovery=!profileColumnUnavailable(withDiscovery.error,"search_discoverable");
  const draftResult=hasDiscovery?withDiscovery:await supabase.from("public_profile_drafts").select(fields).eq("user_id",user.id).maybeSingle();
  const snapshot=!draftResult.error&&!projects.error?profileEditorSnapshot(draftResult.data,hasDiscovery):null;
  const d=snapshot?.draft??emptyDraft;
  const publicHref = snapshot?publicProfileHref(d):null;
  const errors:Record<string,string> = {
    fields:"Check the length of each field and use a lowercase URL handle.",
    website:"Enter an HTTP or HTTPS website without sign-in credentials.",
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
  const initialPanel = ["image","language"].includes(query.error??"")?"details":query.error==="website"?"websites":["tradition","projects"].includes(query.error??"")?"visibility":query.error==="privacy"?"privacy":"identity";
  return <main className="mx-auto grid w-full max-w-6xl min-w-0 flex-1 content-start gap-4 px-3 py-5 sm:px-6 sm:py-7">
    <header className="grid gap-2 border-b border-border-subtle pb-3">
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
        {snapshot && (publicHref
          ? <Link className={accountSecondaryButtonClass} href={publicHref} prefetch={false}><Eye className="size-4" aria-hidden="true" /> View public profile</Link>
          : <ProfilePreviewJump className={accountSecondaryButtonClass}><Eye className="size-4" aria-hidden="true" /> Live preview</ProfilePreviewJump>)}
      </div>
      <p className="max-w-prose text-sm text-fg-secondary">Edit what others can see. Your account name, email, and project contents stay private.</p>
    </header>
    {query.saved==="1" && <RedirectSuccessToast message="Profile saved." parameter="saved"/>}
    {query.unpublished==="1" && <RedirectSuccessToast message="Profile unpublished." parameter="unpublished"/>}
    {query.error && errors[query.error] && <StatusNotice tone="error">{errors[query.error]}</StatusNotice>}
    {!snapshot ? <StatusNotice tone="warning">Your saved profile could not be loaded. Reload this page before editing; no changes were made.</StatusNotice> :
      <ProfileForm key={snapshot.revision} action={saveProfileDraft} unpublishAction={unpublishProfile} initial={d} projects={profileProjectList}>
          <input type="hidden" name="profile_revision" value={snapshot.revision}/>
          <details name="profile-panel" open={initialPanel==="identity"} className={`${section} group`}>
            <summary className={summary}><UserRound aria-hidden="true" className="size-4 shrink-0" /> Public identity <SectionArrow/></summary>
            <div className="grid min-w-0 gap-3 border-t border-border-subtle p-3 sm:p-4">
            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
              <label className={label}>Display name<input name="public_name" autoComplete="nickname" className={field} defaultValue={d.public_name} maxLength={80}/></label>
              <label className={label}>Username
                <span className="flex min-h-12 min-w-0 items-center rounded-lg border border-border-control bg-surface px-3 focus-within:ring-2 focus-within:ring-focus-ring">
                  <span aria-hidden="true" className="shrink-0 text-xs font-normal text-fg-secondary">{urlPrefix}</span>
                  <input name="handle" aria-describedby={handleHint} className="min-w-0 flex-1 border-0 bg-transparent py-2 text-base text-fg-primary outline-none" defaultValue={d.handle??""} maxLength={30} placeholder="username" autoCapitalize="none"/>
                </span>
                <span id={handleHint} className="text-xs font-normal text-fg-secondary-elevated">Your profile address: {urlPrefix}username</span>
              </label>
            </div>
            <label className={label}>About<textarea name="bio" className={`${field} py-2`} defaultValue={d.bio} maxLength={2000} rows={3}/></label>
            </div>
          </details>
          <details name="profile-panel" open={initialPanel==="privacy"} className={`${section} group`}>
            <summary className={summary}><Shield aria-hidden="true" className="size-4 shrink-0" /> Privacy <SectionArrow/></summary>
            <div className="grid gap-1 border-t border-border-subtle p-3 sm:p-4">
            <label className={`${check} font-medium`}>{privacy && <input type="hidden" name="profile_privacy_version" value={privacy.version}/>}<input type="checkbox" name="published" defaultChecked={d.published}/> Publish profile</label>
            {hasDiscovery && <label className={check}><input type="checkbox" name="search_discoverable" defaultChecked={d.search_discoverable ?? false}/> Show my published profile in search</label>}
            <p className="text-sm text-fg-secondary-elevated">If published, anyone with the link can see your public fields. Saving applies these choices.</p>
            </div>
          </details>
          <details name="profile-panel" id="profile-more" open={initialPanel==="details"} className={`${section} group`}>
            <summary className={summary}><Pencil aria-hidden="true" className="size-4 shrink-0" /> More profile details <SectionArrow /></summary>
            <div className="grid min-w-0 gap-3 border-t border-border-subtle px-3 py-3 sm:grid-cols-2 sm:px-4">
              <label className={label}>Status update<input name="status" className={field} defaultValue={d.status} maxLength={160}/></label>
              <ProfileLanguageField initial={d.primary_language}/>
              <label className={`${label} sm:col-span-2`}>Profile image
                <input name="image" type="file" accept="image/jpeg,image/png,image/webp" className={`${field} py-2`}/>
                <span className="text-xs font-normal text-fg-secondary-elevated">JPEG, PNG, or WebP under 700 KB. Photo metadata is removed.</span>
              </label>
              {d.image_data && <label className={check}><input type="checkbox" name="remove_image"/> Remove image</label>}
            </div>
          </details>
          <details name="profile-panel" open={initialPanel==="websites"} className={`${section} group`}>
            <summary className={summary}><Link2 aria-hidden="true" className="size-4 shrink-0" /> Websites <SectionArrow /></summary>
            <div className="grid min-w-0 gap-3 border-t border-border-subtle px-3 py-3 sm:grid-cols-2 sm:px-4">
              <label className={label}>Author website<input name="author_url" type="url" placeholder="https://" className={field} defaultValue={d.author_url} maxLength={300}/></label>
              <label className={label}>Organization name<input name="organization_name" className={field} defaultValue={d.organization_name} maxLength={120}/></label>
              <label className={label}>Organization website<input name="organization_url" type="url" placeholder="https://" className={field} defaultValue={d.organization_url} maxLength={300}/></label>
              {hasBookstore && <label className={label}>Bookstore link<input name="bookstore_url" type="url" placeholder="https://" className={field} defaultValue={d.bookstore_url} maxLength={300}/></label>}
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
          <div className="flex flex-wrap items-center gap-2">
            <button type="submit" className={accountButtonClass}><Save aria-hidden="true" className="size-4" /> Save profile</button>
            <ProfilePreviewJump className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-medium text-fg-secondary focus-visible:outline-2 focus-visible:outline-focus-ring lg:hidden">Live preview</ProfilePreviewJump>
          </div>
      </ProfileForm>}
    </main>;
}

export default function Page(props:Parameters<typeof ProfileDraftPage>[0]) {
  return <Suspense fallback={<main aria-busy="true" className="mx-auto grid w-full max-w-5xl gap-4 p-5"><Skeleton className="h-10 w-36"/><Skeleton className="h-60 w-full"/></main>}><ProfileDraftPage {...props}/></Suspense>;
}

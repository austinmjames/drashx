import type { Metadata } from "next";
import Link from "next/link";
import { Eye } from "lucide-react";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { currentUser } from "@/lib/supabase/server";
import { emptyDraft, profileInterests, profilePreview, publicProfileHref, type ProfileDraft } from "@/lib/public-profile";
import { accountButtonClass, accountControlClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import { RedirectSuccessToast } from "@/app/components/action-toast";
import { StatusNotice } from "@/app/components/status-notice";
import { Skeleton } from "@/app/components/skeleton";
import { saveProfileDraft, unpublishProfile } from "./actions";
import { TraditionFields } from "./tradition-fields";
import { ProfileCard } from "./profile-card";
import { profileLanguages } from "@/lib/profile-options";

export const metadata: Metadata = { title:"Profile · DrashX", robots:{index:false,follow:false} };
const field = accountControlClass;
const label = "grid gap-1 text-sm font-medium";

async function ProfileDraftPage({searchParams}: {searchParams:Promise<{error?:string; saved?:string; unpublished?:string}>}) {
  const query=await searchParams;
  const {supabase,user}=await currentUser();
  if(!supabase||!user)redirect("/login?next=/profile");
  const fields = "public_name,handle,bio,status,religion,show_religion,denomination,show_denomination,interests,primary_language,published,publication_consent_at,author_url,organization_name,organization_url,project_titles,show_projects,image_data";
  const [draftResult, projects] = await Promise.all([
    supabase.from("public_profile_drafts").select(fields).eq("user_id",user.id).maybeSingle().returns<ProfileDraft|null>(),
    supabase.from("projects").select("id,title").eq("owner_id",user.id).order("id"),
  ]);
  const discovery = await supabase.from("public_profile_drafts").select("search_discoverable").eq("user_id",user.id).maybeSingle();
  const d=draftResult.data??emptyDraft;
  const preview=profilePreview(d);
  const publicHref = draftResult.error ? null : publicProfileHref(d);
  const errors:Record<string,string> = {
    fields:"Check the length of each field and use a lowercase URL handle.",
    website:"Enter an HTTPS website without sign-in credentials.",
    projects:"Choose up to six projects that you own.",
    image:"Choose a JPEG, PNG, or WebP picture under 700 KB.",
    save:"The profile could not be saved.",
    tradition:"Choose a religion and denomination, or enter your own under Other.",
    language:"Choose an available primary language.",
    publish:"Enter a display name and handle before publishing.",
    privacy:"Accept the current Privacy Policy in Settings before publishing.",
    handle:"That public handle is already taken.",
    unpublish:"The profile could not be unpublished.",
  };

  return <main className="mx-auto grid w-full max-w-5xl min-w-0 flex-1 content-start gap-5 px-4 py-8 sm:px-6">
    <header className="grid gap-2">
      <Link href="/settings" className={`${accountSecondaryButtonClass} w-fit`}>Settings</Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-semibold">Profile</h1>
        {publicHref ? <Link className={accountSecondaryButtonClass} href={publicHref} prefetch={false}>
          <Eye className="size-4" aria-hidden="true" strokeWidth={1.5} /> View public profile
        </Link> : !draftResult.error && !d.published ? <span className="text-sm text-fg-secondary">Not published</span> : null}
      </div>
      <p className="max-w-prose text-sm text-fg-secondary">Choose what you want to show. Nothing is public until you publish. Your private account name, email, and project contents aren’t included.</p>
    </header>
    {query.saved==="1" && <RedirectSuccessToast message="Profile saved." parameter="saved"/>}
    {query.unpublished==="1" && <RedirectSuccessToast message="Profile unpublished." parameter="unpublished"/>}
    {query.error && errors[query.error] && <StatusNotice tone="error">{errors[query.error]}</StatusNotice>}
    {draftResult.error ? <StatusNotice tone="warning">Profile drafts aren’t available yet.</StatusNotice> :
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <form action={saveProfileDraft} className="grid min-w-0 gap-4">
          <fieldset className="grid min-w-0 gap-3 rounded-2xl bg-md-surface-container p-4">
            <legend className="px-2 font-medium">Public identity</legend>
            <label className={label}>Display name<input name="public_name" className={field} defaultValue={d.public_name} maxLength={80}/></label>
            <label className={label}>Profile handle<input name="handle" className={field} defaultValue={d.handle??""} maxLength={30} placeholder="e.g. austin-writes" autoCapitalize="none"/></label>
            <label className={label}>Bio<textarea name="bio" className={field} defaultValue={d.bio} maxLength={2000} rows={4}/></label>
            <label className={label}>Status update<input name="status" className={field} defaultValue={d.status} maxLength={160}/></label>
            <label className={label}>Profile image<input name="image" type="file" accept="image/jpeg,image/png,image/webp" className={field}/></label>
            <p className="text-xs text-fg-secondary-elevated">JPEG, PNG, or WebP under 700 KB. Photo metadata is removed.</p>
            <label className={label}>Primary language<select name="primary_language" className={field} defaultValue={d.primary_language}>
              <option value="">Prefer not to say</option>{profileLanguages.map(([code,name])=><option key={code} value={code}>{name}</option>)}
            </select></label>
            {d.image_data && <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="remove_image"/> Remove image</label>}
          </fieldset>
          <fieldset className="grid min-w-0 gap-3 rounded-2xl bg-md-surface-container p-4">
            <legend className="px-2 font-medium">Websites</legend>
            <label className={label}>Author page<input name="author_url" type="url" placeholder="https://" className={field} defaultValue={d.author_url} maxLength={300}/></label>
            <label className={label}>Organization name<input name="organization_name" className={field} defaultValue={d.organization_name} maxLength={120}/></label>
            <label className={label}>Organization website<input name="organization_url" type="url" placeholder="https://" className={field} defaultValue={d.organization_url} maxLength={300}/></label>
          </fieldset>
          <fieldset className="grid min-w-0 gap-3 rounded-2xl bg-md-surface-container p-4">
            <legend className="px-2 font-medium">Optional visibility</legend>
            <TraditionFields religion={d.religion} denomination={d.denomination} showReligion={d.show_religion} showDenomination={d.show_denomination}/>
            <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="show_projects" defaultChecked={d.show_projects}/> Show selected project titles when published</label>
            <p className="text-sm text-fg-secondary-elevated">Choose up to six projects you own. Only their titles appear, not links, members, or contents.</p>
            {(projects.data??[]).map(p=><label key={p.id} className="flex min-h-11 items-center gap-2 text-sm break-words"><input type="checkbox" name="project" value={p.id} defaultChecked={d.project_titles.includes(p.title)}/>{p.title}</label>)}
          </fieldset>
          <fieldset className="grid min-w-0 gap-3 rounded-2xl bg-md-surface-container p-4 sm:grid-cols-2">
            <legend className="px-2 font-medium">Areas of interest</legend>
            {profileInterests.map(([key,name])=><label key={key} className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="interest" value={key} defaultChecked={d.interests.includes(key)}/>{name}</label>)}
          </fieldset>
          <div className="grid gap-2 rounded-2xl bg-md-surface-container p-4">
            <label className="flex min-h-11 items-center gap-2 font-medium"><input type="checkbox" name="published" defaultChecked={d.published}/> Publish profile</label>
            {!discovery.error && <label className="flex min-h-11 items-center gap-2 text-sm">
              <input type="checkbox" name="search_discoverable" defaultChecked={discovery.data?.search_discoverable ?? false}/>
              Show my published profile in search
            </label>}
            <p className="text-sm text-fg-secondary-elevated">Anyone with the profile link can see the published fields. Check the Preview before saving.</p>
          </div>
          <button type="submit" className={`${accountButtonClass} w-fit`}>Save profile</button>
        </form>
        <aside aria-label="Preview" className="grid min-w-0 content-start gap-3">
          <p className="text-sm text-fg-secondary-elevated">Preview of saved profile fields</p>
          <ProfileCard preview={preview}/>
          {d.published && <form action={unpublishProfile}>
            <button className={accountSecondaryButtonClass}>Unpublish profile</button>
          </form>}
        </aside>
      </div>}
    </main>;
}

export default function Page(props:Parameters<typeof ProfileDraftPage>[0]) {
  return <Suspense fallback={<main aria-busy="true" className="mx-auto grid w-full max-w-5xl gap-4 p-5"><Skeleton className="h-10 w-36"/><Skeleton className="h-60 w-full"/></main>}><ProfileDraftPage {...props}/></Suspense>;
}

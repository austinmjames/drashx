"use server";
import {profileSectionVisibilityColumns,profileSectionVisibilityFields,emptyProfileSectionVisibility,readProfileSectionVisibility,sectionVisibilityFromForm} from "@/lib/profile-section-visibility";
import {bookstoreLink} from "@/lib/profile-bookstore-link";
import {decodeProjectBioVisibility} from "@/lib/project-member-bios";

import { revalidatePath } from "next/cache";
import { profileRevisionMatches } from "@/lib/profile-editor-revision";
import { redirect } from "next/navigation";
import sharp from "sharp";
import { currentUser } from "@/lib/supabase/server";
import { languageLabel, profileTradition } from "@/lib/profile-options";
import { currentPrivacyPublication, legacyPrivacyVersion } from "@/lib/privacy-publication";
import { profilePublicationIntent, matchesPublicationChoice, profileColumnUnavailable } from "@/lib/profile-publication-intent.mjs";
import {parseAvatarSelection,isCustomAvatar} from "@/lib/avatar-selection";
import {sanitizeCustomAvatar,hasAvatarSlots,hasAvatarStudio,hasAvatarRedesign} from "@/lib/custom-avatar";
import { httpsProfileUrl, interestKeys } from "@/lib/public-profile";

const fail = (code:string):never => redirect("/profile?error="+code);
function refreshSavedProfile(oldHandle?:string|null,newHandle?:string|null){
  revalidatePath("/profile");revalidatePath("/profile/view");revalidatePath("/settings");
  for(const handle of new Set([oldHandle,newHandle]))if(handle&&/^[a-z][a-z0-9-]{2,29}$/.test(handle))revalidatePath(`/people/${handle}`);
}

export async function saveProfileDraft(form:FormData) {
  const { supabase, user }=await currentUser();
  if(!supabase||!user)redirect("/login?next=/profile");
  const text=(name:string)=>String(form.get(name)??"").trim();
  const rawHandle=String(form.get("handle")??"");
  if(/\s/.test(rawHandle))return fail("username-invalid");
  const public_name=text("public_name"), handle=rawHandle.toLowerCase(), bio=text("bio"), status=text("status"), organization_name=text("organization_name");
  const tradition=profileTradition(text("religion_option"),text("religion_other"),text("denomination_option"),text("denomination_other"));
  if(!tradition)return fail("tradition");
  const {religion,denomination}=tradition;
  const primary_language=text("primary_language");
  if(primary_language&&!languageLabel.has(primary_language))fail("language");
  const interests=[...new Set(form.getAll("interest").map(String))];
  if(public_name.length>80 || (handle&&!/^[a-z][a-z0-9-]{2,29}$/.test(handle)) || bio.length>2000 ||
    status.length>160 || religion.length>80 || denomination.length>100 || organization_name.length>120 || interests.some(key=>!interestKeys.has(key))) fail("fields");
  const author_url=httpsProfileUrl(text("author_url")), organization_url=httpsProfileUrl(text("organization_url"));
  if(author_url===null||organization_url===null) fail("website");
  const selected=[...new Set(form.getAll("project").map(Number))];
  if(selected.length>6||selected.some(id=>!Number.isSafeInteger(id)||id<1))fail("projects");
  const projects=selected.length ? await supabase.from("projects").select("id,title").eq("owner_id",user.id).in("id",selected).order("id") : null;
  if(projects && (projects.error || projects.data?.length!==selected.length))fail("projects");
  const project_titles=(projects?.data??[]).map(p=>String(p.title).slice(0,160));
  const media=form.get("image");
  let image_data: string | null | undefined=form.has("remove_image")?null:undefined;
  if(media instanceof File && media.size>0){
    if(media.size>700_000)fail("image");
    try{
      const input=sharp(Buffer.from(await media.arrayBuffer()),{limitInputPixels:16_000_000});
      const meta=await input.metadata();
      if(!meta.format||!["jpeg","png","webp"].includes(meta.format)||(meta.pages??1)>1)fail("image");
      const result=await input.rotate().resize(320,320,{fit:"cover"}).webp({quality:80}).toBuffer();
      image_data="data:image/webp;base64,"+result.toString("base64");
      if(image_data.length>180000)fail("image");
    }catch{fail("image");}
  }
  const profileRows = supabase.from("public_profile_drafts");
  const withDiscovery = await profileRows.select("published,search_discoverable,updated_at,handle")
    .eq("user_id",user.id).maybeSingle();
  const hasDiscovery = !profileColumnUnavailable(withDiscovery.error, "search_discoverable");
  if (!hasDiscovery && form.has("search_discoverable")) return fail("privacy");
  const current = hasDiscovery ? withDiscovery : await profileRows
    .select("published,updated_at,handle").eq("user_id",user.id).maybeSingle();
  if (current.error) return fail("save");
  if(!profileRevisionMatches(form,current.data)){refreshSavedProfile(current.data?.handle);return fail("stale");}
  const previous = current.data ? {
    ...current.data,
    search_discoverable: !!("search_discoverable" in current.data && current.data.search_discoverable),
  } : null;
  const intent = profilePublicationIntent(previous, form.has("published"), form.has("search_discoverable"));
  if (intent.published && (!public_name || !handle)) return fail("publish");
  const privacy = intent.expansion ? await currentPrivacyPublication(supabase) : null;
  if (intent.expansion) {
    if (!privacy || !matchesPublicationChoice(form, privacy.version)) return fail("privacy");
    const agreement=await supabase.from("legal_acceptances").select("slug").eq("user_id",user.id)
      .eq("slug","privacy").eq("version",privacy.version).maybeSingle();
    if(agreement.error||!agreement.data) return fail("privacy");
  }
  let sectionFields={};
  if(form.has("profile_section_visibility_present")){
    const prior=await profileRows.select(profileSectionVisibilityColumns).eq("user_id",user.id).maybeSingle();
    const oldFlags=prior.error?null:prior.data===null?emptyProfileSectionVisibility():readProfileSectionVisibility(prior.data);
    if(!oldFlags)return fail("stale");
    const chosen=sectionVisibilityFromForm(form);
    if(profileSectionVisibilityFields.some(([key])=>chosen[key]&&!oldFlags[key])){
      const reviewed=await currentPrivacyPublication(supabase);
      if(!reviewed||!matchesPublicationChoice(form,reviewed.version))return fail("privacy");
    }
    sectionFields=chosen;
  }
  let bookstoreFields={};
  if(form.has("bookstore_visibility_present")){
    const bookstore_url=bookstoreLink(text("bookstore_url"));
    if(bookstore_url===null)return fail("bookstore");
    const old=await profileRows.select("show_bookstore_public").eq("user_id",user.id).maybeSingle();
    if(old.error||old.data&&typeof old.data.show_bookstore_public!=="boolean")return fail("stale");
    const show_bookstore_public=!!bookstore_url&&form.has("show_bookstore_public");
    if(show_bookstore_public&&old.data?.show_bookstore_public!==true){
      const reviewed=await currentPrivacyPublication(supabase);
      if(!reviewed||!matchesPublicationChoice(form,reviewed.version))return fail("privacy");
    }
    bookstoreFields={bookstore_url,show_bookstore_public};
  }
  let projectBioFields={};
  if(form.has("project_bio_present")||form.has("public_bio_present")){
    const visibility=await supabase.rpc("my_project_bio_visibility");
    const value=visibility.error?null:decodeProjectBioVisibility(visibility.data);
    const show=form.has("show_bio_project");
    const publicShow=form.has("show_bio_public");
    if(!value||form.has("project_bio_present")&&show&&!value.enabled&&!value.visible)return fail("privacy");
    if(form.has("project_bio_present")&&show&&!value.visible||form.has("public_bio_present")&&publicShow&&!value.publicVisible){
      const currentPrivacy=await currentPrivacyPublication(supabase);
      if(!currentPrivacy||!matchesPublicationChoice(form,currentPrivacy.version))return fail("privacy");
    }
    projectBioFields={...(form.has("project_bio_present")?{show_bio_project:show}:{}),...(form.has("public_bio_present")?{show_bio_public:publicShow}:{})};
  }
  let avatarFields={};
  if(form.has("avatar_present")){
    let raw:unknown;try{raw=JSON.parse(text("avatar_style"));}catch{return fail("avatar");}
    const avatar=parseAvatarSelection(raw);if(raw!==null&&!avatar)return fail("avatar");
    // Redesigned recipes require the explicit revision-checked avatar action.
    if(isCustomAvatar(avatar)&&hasAvatarRedesign(avatar))return fail("avatar");
    avatarFields={avatar_style:avatar,show_avatar_public:!!avatar&&form.has("show_avatar_public"),show_avatar_project:!!avatar&&form.has("show_avatar_project")};
  }
  const fields = {
    ...avatarFields,...sectionFields,...projectBioFields,...bookstoreFields,
    user_id:user.id,public_name,handle:handle||null,bio,status,religion,show_religion:form.has("show_religion"),
    author_url,organization_name,organization_url,project_titles,show_projects:form.has("show_projects"),
    denomination,show_denomination:form.has("show_denomination"),interests,primary_language,
    published:intent.published,
    ...(hasDiscovery ? {search_discoverable:intent.discoverable} : {}),
    ...(!intent.published ? {publication_consent_at:null} : intent.firstPublication ? {publication_consent_at:new Date().toISOString()} : {}),
    ...(image_data!==undefined?{image_data}:{}),
  };
  // UPDATE avoids the BEFORE INSERT publication transition that an UPSERT
  // would trigger on an ordinary save. A stale profile is never republished.
  const write = (payload:typeof fields & {publication_privacy_version?:string}) => previous
    ? profileRows.update(payload).eq("user_id",user.id).eq("updated_at",previous.updated_at).select("user_id").maybeSingle()
    : profileRows.insert(payload).select("user_id").maybeSingle();
  const saved = await write(privacy ? {...fields,publication_privacy_version:privacy.version} : fields);
  const result = privacy?.version === legacyPrivacyVersion && profileColumnUnavailable(saved.error,"publication_privacy_version")
    ? await write(fields) : saved;
  if(!result.error&&!result.data){refreshSavedProfile(previous?.handle);return fail("stale");}
  if(result.error){
    if(result.error.code==="22023"&&result.error.message?.includes("Invalid username"))return fail("username-invalid");
    if(result.error.code==="42501"&&result.error.message?.includes("Username change requires Pro"))return fail("username-pro");
    if(result.error.code==="55000"&&result.error.message?.includes("Custom avatar editing"))return fail("avatar-unavailable");
    if(result.error.code==="55000"&&result.error.message?.includes("Username cooldown"))return fail("username-cooldown");
    if(result.error.code==="23505"&&!previous){const newer=await profileRows.select("handle").eq("user_id",user.id).maybeSingle();if(newer.data){refreshSavedProfile(newer.data.handle);return fail("stale");}}
    return fail(result.error.code==="23505"?"handle":"save");
  }
  refreshSavedProfile(previous?.handle,handle);
  // The private daily selection changes with this profile preference.
  revalidatePath("/browse/[[...path]]","page");revalidatePath("/research/resources");
  revalidatePath("/browse/verse-of-the-day");revalidatePath("/browse/verse-of-the-day/[date]","page");
  if(form.has("project_bio_present")||form.has("public_bio_present"))revalidatePath("/projects","layout");
  redirect("/profile/view?saved=1");
}


export async function unpublishProfile() {
  const {supabase,user}=await currentUser();
  if(!supabase||!user)redirect("/login?next=/profile");
  const handle=await supabase.from("public_profile_drafts").select("handle").eq("user_id",user.id).maybeSingle();
  if(handle.error)fail("unpublish");
  const {error}=await supabase.from("public_profile_drafts").update({published:false,publication_consent_at:null}).eq("user_id",user.id);
  if(error)fail("unpublish");refreshSavedProfile(handle.data?.handle);
  redirect("/profile/view?unpublished=1");
}

/** One explicit avatar choice; never persists other form fields. An exact
 * profile revision prevents a choice from overwriting intervening edits. */
export async function saveAvatarChoice(raw:unknown,revision:string):Promise<{ok:true;revision:string}|{ok:false;message:string}> {
  const {supabase,user}=await currentUser();
  const failure=(message:string)=>({ok:false as const,message});
  if(!supabase||!user)return failure("Sign in before editing your avatar.");
  const parsedAvatar=parseAvatarSelection(raw);
  if(raw!==null&&!parsedAvatar)return failure("Choose a valid avatar.");
  const avatar=isCustomAvatar(parsedAvatar)?sanitizeCustomAvatar(parsedAvatar):parsedAvatar;
  const current=await supabase.from("public_profile_drafts").select("handle,updated_at")
    .eq("user_id",user.id).maybeSingle();
  if(current.error)return failure("The profile could not be loaded. Try again.");
  const submitted=new FormData();submitted.set("profile_revision",revision);
  if(!profileRevisionMatches(submitted,current.data))return failure("Your profile changed elsewhere. Reload before choosing an avatar.");
  if(avatar){
    const [capability,privacy]=await Promise.all([supabase.rpc("profile_custom_avatar_capability"),currentPrivacyPublication(supabase)]);
    if(capability.error||capability.data!==true)return failure("The illustrated avatar editor is unavailable.");
    if("version" in avatar&&avatar.version===2){const expanded=await supabase.rpc("profile_custom_avatar_expanded_capability");if(expanded.error||expanded.data!==true)return failure("The expanded avatar editor is unavailable.");}
    if(isCustomAvatar(avatar)&&hasAvatarSlots(avatar)){const slots=await supabase.rpc("profile_custom_avatar_slots_capability");if(slots.error||slots.data!==true)return failure("The accessory editor is unavailable.");}
    if(isCustomAvatar(avatar)&&hasAvatarStudio(avatar)){const studio=await supabase.rpc("profile_custom_avatar_studio_capability");if(studio.error||studio.data!==true)return failure("The enhanced avatar editor is unavailable.");}
    if(isCustomAvatar(avatar)&&hasAvatarRedesign(avatar)){const redesign=await supabase.rpc("profile_custom_avatar_redesign_capability");if(redesign.error||redesign.data!==true)return failure("The redesigned avatar editor is unavailable.");}
    if(!privacy)return failure("Review the current Privacy Policy before choosing an avatar.");
    const agreement=await supabase.from("legal_acceptances").select("slug").eq("user_id",user.id)
      .eq("slug","privacy").eq("version",privacy.version).maybeSingle();
    if(agreement.error||!agreement.data)return failure("Accept the current Privacy Policy before choosing an avatar.");
  }
  // Both legacy flags become true only after an explicit choice. Existing
  // private photos are retained but never newly exposed by this operation.
  const fields={avatar_style:avatar,show_avatar_public:!!avatar,show_avatar_project:!!avatar};
  const table=supabase.from("public_profile_drafts");
  const write=current.data?table.update(fields).eq("user_id",user.id).eq("updated_at",current.data.updated_at)
    :table.insert({...fields,user_id:user.id});
  const result=await write.select("updated_at").maybeSingle();
  if(result.error||!result.data||typeof result.data.updated_at!=="string")return failure("Your avatar could not be saved. Reload to review your current profile.");
  // Invalidate only the account destination, not the active profile editor.
  // The existing dx-avatar-saved event updates the mounted navigation/menu
  // without throwing away unrelated unsaved profile fields.
  revalidatePath("/settings","page");
  return {ok:true,revision:result.data.updated_at};
}

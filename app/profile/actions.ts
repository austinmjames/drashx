"use server";

import { revalidatePath } from "next/cache";
import { profileRevisionMatches } from "@/lib/profile-editor-revision";
import { redirect } from "next/navigation";
import sharp from "sharp";
import { currentUser } from "@/lib/supabase/server";
import { languageLabel, profileTradition } from "@/lib/profile-options";
import { currentPrivacyPublication, legacyPrivacyVersion } from "@/lib/privacy-publication";
import { profilePublicationIntent, matchesPublicationChoice, profileColumnUnavailable } from "@/lib/profile-publication-intent.mjs";
import { interestKeys, profileWebUrl } from "@/lib/public-profile";

const fail = (code:string):never => redirect("/profile?error="+code);
function refreshSavedProfile(oldHandle?:string|null,newHandle?:string|null){
  revalidatePath("/profile");revalidatePath("/profile/view");
  for(const handle of new Set([oldHandle,newHandle]))if(handle&&/^[a-z][a-z0-9-]{2,29}$/.test(handle))revalidatePath(`/people/${handle}`);
}

export async function saveProfileDraft(form:FormData) {
  const { supabase, user }=await currentUser();
  if(!supabase||!user)redirect("/login?next=/profile");
  const text=(name:string)=>String(form.get(name)??"").trim();
  const public_name=text("public_name"), handle=text("handle").toLowerCase(), bio=text("bio"), status=text("status"), organization_name=text("organization_name");
  const tradition=profileTradition(text("religion_option"),text("religion_other"),text("denomination_option"),text("denomination_other"));
  if(!tradition)return fail("tradition");
  const {religion,denomination}=tradition;
  const primary_language=text("primary_language");
  if(primary_language&&!languageLabel.has(primary_language))fail("language");
  const interests=[...new Set(form.getAll("interest").map(String))];
  if(public_name.length>80 || (handle&&!/^[a-z][a-z0-9-]{2,29}$/.test(handle)) || bio.length>2000 ||
    status.length>160 || religion.length>80 || denomination.length>100 || organization_name.length>120 || interests.some(key=>!interestKeys.has(key))) fail("fields");
  const author_url=profileWebUrl(text("author_url")), organization_url=profileWebUrl(text("organization_url")), bookstore_url=profileWebUrl(text("bookstore_url"));
  if(author_url===null||organization_url===null||bookstore_url===null) fail("website");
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
  const withDiscovery = await profileRows.select("published,search_discoverable,bookstore_url,updated_at,handle")
    .eq("user_id",user.id).maybeSingle();
  const hasBookstore = !profileColumnUnavailable(withDiscovery.error, "bookstore_url");
  const discoverySource = hasBookstore ? withDiscovery : await profileRows.select("published,search_discoverable,updated_at,handle")
    .eq("user_id",user.id).maybeSingle();
  const hasDiscovery = !profileColumnUnavailable(discoverySource.error, "search_discoverable");
  if (!hasDiscovery && form.has("search_discoverable")) return fail("privacy");
  if (!hasBookstore && bookstore_url) return fail("save");
  const current = hasDiscovery ? discoverySource : await profileRows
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
  const fields = {
    user_id:user.id,public_name,handle:handle||null,bio,status,religion,show_religion:form.has("show_religion"),
    author_url,organization_name,organization_url,project_titles,show_projects:form.has("show_projects"),
    ...(hasBookstore ? {bookstore_url} : {}),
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
    if(result.error.code==="23505"&&!previous){const newer=await profileRows.select("handle").eq("user_id",user.id).maybeSingle();if(newer.data){refreshSavedProfile(newer.data.handle);return fail("stale");}}
    return fail(result.error.code==="23505"?"handle":"save");
  }
  refreshSavedProfile(previous?.handle,handle);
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

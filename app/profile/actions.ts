"use server";

import { redirect } from "next/navigation";
import sharp from "sharp";
import { currentUser } from "@/lib/supabase/server";
import { languageLabel, profileTradition } from "@/lib/profile-options";
import { PRIVACY_VERSION } from "@/lib/legal";
import { httpsProfileUrl, interestKeys } from "@/lib/public-profile";

const fail = (code:string):never => redirect("/profile?error="+code);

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
  const published=form.has("published");
  if(published){
    if(!public_name||!handle)fail("publish");
    const agreement=await supabase.from("legal_acceptances").select("slug").eq("user_id",user.id)
      .eq("slug","privacy").eq("version",PRIVACY_VERSION).maybeSingle();
    if(agreement.error||!agreement.data)fail("privacy");
  }
  const fields = {
    user_id:user.id,public_name,handle:handle||null,bio,status,religion,show_religion:form.has("show_religion"),
    author_url,organization_name,organization_url,project_titles,show_projects:form.has("show_projects"),denomination,show_denomination:form.has("show_denomination"),interests,primary_language,published,publication_consent_at:published?new Date().toISOString():null,
    ...(image_data!==undefined?{image_data}:{}),
  };
  const withDiscovery = await supabase.from("public_profile_drafts")
    .upsert({...fields,search_discoverable:published && form.has("search_discoverable")},{onConflict:"user_id"});
  const {error} = !form.has("search_discoverable") && ["42703","PGRST204"].includes(withDiscovery.error?.code ?? "")
    ? await supabase.from("public_profile_drafts").upsert(fields,{onConflict:"user_id"}) : withDiscovery;
  if(error)fail(error.code==="23505"?"handle":"save");
  redirect("/profile?saved=1");
}


export async function unpublishProfile() {
  const {supabase,user}=await currentUser();
  if(!supabase||!user)redirect("/login?next=/profile");
  const {error}=await supabase.from("public_profile_drafts").update({published:false,publication_consent_at:null}).eq("user_id",user.id);
  if(error)fail("unpublish");
  redirect("/profile?unpublished=1");
}

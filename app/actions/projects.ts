"use server";
import {inviteCreditChoiceFromForm,parseInviteCreditChoice} from "@/lib/project-credit-choices";
import {decodeSingleInvitePreview,validSingleInviteToken} from "@/lib/single-use-invitations";
import {currentUser} from "@/lib/supabase/server";
import {deliverProjectInvite} from "@/lib/project-invite-delivery";
import {parseInviteId,parseInviteIdentity,parseInviteRevision} from "@/lib/project-invitations";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { projectCreationHref, projectPassageHref } from "@/lib/project-passage";
import {parseSectionTarget,sectionProjectCreationHref,sectionProjectHref} from "@/lib/project-section-translation";
import {readSection,sectionTranslationAvailable} from "@/lib/section-reader";
import { projectCreationPassage } from "@/lib/project-creation-passage";
import { parseBrowseTradition } from "@/lib/project-browse-tradition";
import { parseVerseNumbering } from "@/lib/verse-numbering";
import { parseProjectAccess, projectAccessFor } from "@/lib/project-access";
import { loadProjectMembership } from "@/lib/project-membership";
import { slugify } from "@/lib/slug";
import { createClient } from "@/lib/supabase/server";

async function requireEditorClient() {
  const supabase = await createClient();
  if (!supabase) redirect("/login?error=not-configured");
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  return { supabase, userId: data.user.id };
}

export async function createProject(formData: FormData) {
  const { supabase, userId } = await requireEditorClient();
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const from = projectCreationPassage(formData.get("book"), formData.get("chapter"), formData.get("v"));
  const sectionRequested=formData.has("sectionWork")||formData.has("sectionPath");
  const section=parseSectionTarget(formData.get("sectionWork"),formData.get("sectionPath"));
  let sourceId:number|null=null;
  if(sectionRequested){
    if(!section)redirect("/projects/new?error=invalidSection");
    const loaded=await readSection(section.work,section.segments,1);
    if(loaded.kind!=="ok"||!loaded.node||!await sectionTranslationAvailable(loaded.node.id))redirect(sectionProjectCreationHref(section.work,section.segments,"invalidSection"));
    sourceId=loaded.node.id;
  }
  if (!title) redirect(section?sectionProjectCreationHref(section.work,section.segments,"invalid"):projectCreationHref({ ...from, error: "invalid" }));

  const base = slugify(title);
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const slug = attempt === 0 ? base : `${base}-${attempt + 1}`;
    // Keep owner-membership creation in the existing insert trigger.
    const result=section&&sourceId?await supabase.rpc("create_section_translation_project",{p_slug:slug,p_title:title,p_description:description,p_section:sourceId}):await supabase.from("projects").insert({ slug, title, description, owner_id: userId });
    const {error}=result;
    if (!error&&(!section||result.data===slug)) {
      revalidatePath("/projects");
      if(section)redirect(sectionProjectHref(slug,section.work,section.segments));
      if (from) {
        const [path, anchor] = projectPassageHref(slug, from.book, from.chapter, from.verse).split("#");
        redirect(`${path}${path.includes("?") ? "&" : "?"}created=1${anchor ? `#${anchor}` : ""}`);
      }
      redirect(`/projects/${slug}?created=1`);
    }
    if (error?.code !== "23505") break;
  }
  redirect(section?sectionProjectCreationHref(section.work,section.segments,"save"):projectCreationHref({ ...from, error: "save", flash: true }));
}

export async function renameProject(formData: FormData) {
  const { supabase, userId } = await requireEditorClient();
  const slug = formData.get("slug");
  const rawTitle = formData.get("title");
  if (typeof slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) redirect("/projects");

  const path = `/projects/${slug}`;
  const title = typeof rawTitle === "string" ? rawTitle.trim() : "";
  if (!title) redirect(`${path}?error=invalid`);

  const { data: project } = await supabase.from("projects").select("id").eq("slug", slug).maybeSingle();
  if (!project) redirect("/projects?error=missing");

  const { membership } = await loadProjectMembership(supabase, project.id, userId);
  if (!projectAccessFor(membership).canEditProject) redirect(`${path}?error=forbidden&saveFailed=1`);

  const { data: updated, error } = await supabase.from("projects").update({ title })
    .eq("id", project.id).select("id").maybeSingle();
  if (error?.code === "42501" || (!error && !updated)) redirect(`${path}?error=forbidden&saveFailed=1`);
  if (error) redirect(`${path}?error=save&saveFailed=1`);

  revalidatePath("/projects");
  revalidatePath(path);
  redirect(`${path}?renamed=1`);
}

export async function updateProjectDescription(formData: FormData) {
  const { supabase } = await requireEditorClient();
  const slug = String(formData.get("slug") ?? "");
  const description = String(formData.get("description") ?? "").trim();

  const { data: project } = await supabase
    .from("projects")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();
  if (!project) redirect("/projects?error=missing");

  const { data: updated, error } = await supabase
    .from("projects")
    .update({ description })
    .eq("id", project.id)
    .select("id");
  if (error?.code === "42501" || (!error && !updated?.length)) redirect(`/projects/${slug}?error=forbidden&saveFailed=1`);
  if (error) redirect(`/projects/${slug}?error=description&saveFailed=1`);

  revalidatePath(`/projects/${slug}`);
  redirect(`/projects/${slug}?descriptionSaved=1`);
}

async function requireAccessOwner(formData: FormData) {
  const { supabase, userId } = await requireEditorClient();
  const slug = formData.get("slug");
  if (typeof slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) redirect("/projects");
  const path = `/projects/${slug}`;
  const { data: project } = await supabase.from("projects").select("id").eq("slug", slug).maybeSingle();
  if (!project) redirect("/projects?error=missing");
  const { membership, granularAccess } = await loadProjectMembership(supabase, project.id, userId);
  if (membership?.role !== "owner") redirect(`${path}?error=forbidden&saveFailed=1`);
  return { supabase, userId, projectId: project.id, path, granularAccess };
}

/** Shared browsing preference, not public project/owner religious identity. */
export async function updateProjectBrowseTradition(slug: string, formData: FormData) {
  const href = `/projects/${encodeURIComponent(slug)}`;
  const {supabase,userId}=await requireEditorClient();
  const raw=formData.get("tradition"),tradition=parseBrowseTradition(raw);
  if(raw!==""&&!tradition)redirect(`${href}?tab=settings&browseTraditionError=invalid`);
  const {data:project}=await supabase.from("projects").select("id,owner_id").eq("slug",slug).maybeSingle();
  if(!project||project.owner_id!==userId)redirect(`${href}?tab=settings&browseTraditionError=forbidden`);
  const {data,error}=await supabase.from("project_browse_traditions").upsert({project_id:project.id,tradition}).select("project_id").maybeSingle();
  if(error||!data)redirect(`${href}?tab=settings&browseTraditionError=save`);
  revalidatePath(href);revalidatePath("/browse");
  redirect(`${href}?tab=settings&browseTraditionSaved=1`);
}

export async function updateProjectVerseNumbering(slug: string, formData: FormData) {
  const href = `/projects/${encodeURIComponent(slug)}`;
  const { supabase, userId } = await requireEditorClient();
  const numbering = parseVerseNumbering(formData.get("numbering"));
  if (!numbering) redirect(`${href}?tab=settings&numberingError=invalid`);
  const { data: project } = await supabase.from("projects").select("id,owner_id").eq("slug", slug).maybeSingle();
  if (!project || project.owner_id !== userId) redirect(`${href}?tab=settings&numberingError=forbidden`);
  const { data, error } = await supabase.from("project_verse_numbering")
    .upsert({ project_id: project.id, numbering }).select("project_id").maybeSingle();
  if (error || !data) redirect(`${href}?tab=settings&numberingError=save`);
  revalidatePath("/", "layout");
  redirect(`${href}?tab=settings&numberingSaved=1`);
}

export async function inviteMember(formData: FormData) {
  const { supabase, userId, projectId, path, granularAccess } = await requireAccessOwner(formData);
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const access = parseProjectAccess(formData, { allowAdmin: granularAccess });
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !access
    || (!granularAccess && access.access_level !== "read_only" && access.access_level !== "full_editor")) {
    redirect(`${path}?tab=people&inviteError=invalid&inviteFailed=1#project-invites`);
  }

  const { data: invite, error } = await supabase.from("project_invites")
    .insert({ project_id: projectId, email, invited_by: userId, ...(granularAccess ? access : { role: access.role }) })
    .select("id").single();
  if (error?.code === "23505") redirect(`${path}?tab=people&inviteError=duplicate&inviteFailed=1#project-invites`);
  if (error || !invite) redirect(`${path}?tab=people&inviteError=create&inviteFailed=1#project-invites`);

  revalidatePath(path);
  redirect(`${path}?tab=people&inviteCreated=1#project-invites`);
}

export async function revokeInvite(formData: FormData) {
  const { supabase, projectId, path } = await requireAccessOwner(formData);
  const inviteId = String(formData.get("inviteId") ?? "");
  if (!/^[1-9]\d*$/.test(inviteId)) redirect(`${path}?tab=people&inviteError=revoke&inviteFailed=1#project-invites`);

  const { data: revoked, error } = await supabase.from("project_invites").delete()
    .eq("id", inviteId).eq("project_id", projectId).is("accepted_at", null).select("id").maybeSingle();
  if (error || !revoked) redirect(`${path}?tab=people&inviteError=revoke&inviteFailed=1#project-invites`);

  revalidatePath(path);
  redirect(`${path}?tab=people&inviteRevoked=1#project-invites`);
}

export async function changeMemberRole(formData: FormData) {
  const { supabase, userId: ownerId, projectId, path, granularAccess } = await requireAccessOwner(formData);
  const userId = String(formData.get("userId") ?? "");
  const access = parseProjectAccess(formData, { allowAdmin: granularAccess });
  if (!userId || userId === ownerId || !access
    || (!granularAccess && access.access_level !== "read_only" && access.access_level !== "full_editor")) {
    redirect(`${path}?tab=people&error=role&memberFailed=1#project-people`);
  }

  const { data, error } = await supabase.from("project_members")
    .update(granularAccess ? access : { role: access.role })
    .eq("project_id", projectId).eq("user_id", userId).neq("role", "owner").select("user_id").maybeSingle();
  if (error || !data) redirect(`${path}?tab=people&error=member-save&memberFailed=1#project-people`);
  revalidatePath(path);
  redirect(`${path}?tab=people&accessSaved=1#project-people`);
}

export async function removeMember(formData: FormData) {
  const { supabase, userId: ownerId, projectId, path } = await requireAccessOwner(formData);
  const userId = String(formData.get("userId") ?? "");
  if (!userId || userId === ownerId) redirect(`${path}?tab=people&error=member-save&memberFailed=1#project-people`);

  const { data, error } = await supabase.from("project_members").delete()
    .eq("project_id", projectId).eq("user_id", userId).neq("role", "owner").select("user_id").maybeSingle();
  if (error || !data) redirect(`${path}?tab=people&error=member-save&memberFailed=1#project-people`);
  revalidatePath(path);
  redirect(`${path}?tab=people&memberRemoved=1#project-people`);
}

export async function setProjectPublication(form:FormData){
 const {supabase,projectId,path}=await requireAccessOwner(form);
 const mode=form.get("mode"),revision=form.get("revision");
 if((mode!=="publish"&&mode!=="hide"&&mode!=="options")||typeof revision!=="string"||!/^\d{1,15}$/.test(revision)||(mode!=="hide"&&form.get("publicationConsent")!=="yes"))redirect(path+"?publicationError=1");
 let badge:unknown=null;try{badge=JSON.parse(String(form.get("badge")??"null"));}catch{redirect(path+"?publicationError=1");}
 const base={p_project:projectId,p_revision:Number(revision),p_title:String(form.get("title")??""),p_about:String(form.get("about")??""),p_badge:badge};
 let result;
 if(mode==="hide") result=await supabase.rpc("set_my_project_publication",{...base,p_publish:false});
 else{
  const startDate=form.get("startDate"),collaboratorCount=form.get("collaboratorCount");
  if(mode!=="options"&&(typeof startDate!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(startDate)||typeof collaboratorCount!=="string"||!/^\d{1,15}$/.test(collaboratorCount)))redirect(path+"?publicationError=1");
  let progress:unknown=null;
  if(form.get("showProgress")==="yes")try{const {decodeProjectPublicProgress}=await import("@/lib/public-project-publication");progress=decodeProjectPublicProgress(JSON.parse(String(form.get("progress")??"null")));if(progress===null)redirect(path+"?publicationError=1");}catch{redirect(path+"?publicationError=1");}
  const args={...base,p_start_date:startDate,p_collaborator_count:Number(collaboratorCount),p_progress:progress,p_show_public_works:form.get("showPublicWorks")==="yes"};
  const optional={p_project:projectId,p_revision:Number(revision),p_progress:progress,p_show_public_works:form.get("showPublicWorks")==="yes"};
  const scopeReview=form.get("scopeReview");
  if(scopeReview!==null){
   try{
    if(typeof scopeReview!=="string"||scopeReview.length>100000)redirect(path+"?publicationError=1");
    const {decodeScopeSnapshot}=await import("@/lib/project-public-scope");const r=JSON.parse(scopeReview),snapshot=decodeScopeSnapshot(r.snapshot);
    if(!snapshot||!Array.isArray(r.keys)||r.keys.length>200||!r.keys.every((k:unknown)=>typeof k==="string"&&/^(?:[a-z]+(?:-[a-z]+)*|(?:book|work):[1-9][0-9]*)$/.test(k))||typeof r.scope!=="boolean"||typeof r.completion!=="boolean"||typeof r.names!=="boolean"||snapshot.scope!==r.scope||snapshot.completion!==r.completion||snapshot.names!==r.names)redirect(path+"?publicationError=1");
    const review={p_keys:r.keys,p_show_scope:r.scope,p_show_completion:r.completion,p_show_names:r.names,p_reviewed:snapshot};
    result=mode==="options"?await supabase.rpc("set_my_project_publication_options",{...optional,...review}):await supabase.rpc("set_my_project_publication_scoped",{...args,...review});
   }catch{redirect(path+"?publicationError=1");}
  }else result=mode==="options"?await supabase.rpc("set_my_project_publication_options",{...optional,p_keys:null,p_show_scope:null,p_show_completion:null,p_show_names:null,p_reviewed:null}):await supabase.rpc("set_my_project_publication_details",args);
 }
 if(result.error||result.data!==true)redirect(path+"?publicationError=1");
 revalidatePath(path);revalidatePath("/published-projects/[publicId]","page");redirect(path+"?publicationSaved=1");
}

/** Independent, explicitly reviewed public icon. The RPC checks exact prior and current badges. */
export async function setProjectPublicIcon(form:FormData){
 const {supabase,projectId,path}=await requireAccessOwner(form);
 const revision=form.get("revision"),previous=form.get("previousBadge"),next=form.get("badge");
 if(form.get("iconConsent")!=="yes"||typeof revision!=="string"||!/^\d{1,15}$/.test(revision)
  ||typeof previous!=="string"||previous.length>4096||typeof next!=="string"||next.length>4096)redirect(path+"?publicationIconError=1#project-publication");
 let prior:unknown,badge:unknown;
 try{prior=JSON.parse(previous);badge=JSON.parse(next);}catch{redirect(path+"?publicationIconError=1#project-publication");}
 if([prior,badge].some(value=>value!==null&&(typeof value!=="object"||Array.isArray(value))))redirect(path+"?publicationIconError=1#project-publication");
 const result=await supabase.rpc("set_my_project_publication_icon",{p_project:projectId,p_revision:Number(revision),p_previous_badge:prior,p_badge:badge});
 if(result.error||result.data!==true)redirect(path+"?publicationIconError=1#project-publication");
 revalidatePath(path);revalidatePath("/published-projects/[publicId]","page");redirect(path+"?publicationIconSaved=1#project-publication");
}

/** Exact compare-and-swap for inline details and Undo, backed by existing project RLS. */
export async function saveProjectDetail(slug: string, field: import("@/lib/project-detail-edit").ProjectDetailField, expected: import("@/lib/project-detail-edit").ProjectDetailSnapshot, raw: string): Promise<import("@/lib/project-detail-edit").ProjectDetailResult> {
  const { normalizeProjectDetail } = await import("@/lib/project-detail-edit");
  const failure = { ok: false, kind: "error", message: "The change could not be saved. Try again." } as const;
  if (typeof slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || (field !== "title" && field !== "description") || !expected || typeof expected.value !== "string" || typeof expected.revision !== "string" || !Number.isFinite(Date.parse(expected.revision))) return failure;
  const value = normalizeProjectDetail(field, raw);
  if (value === null) return {ok:false,kind:"invalid",message:field==="title"?"Enter a single-line name of up to 200 characters.":"Use up to 10,000 characters."};
  const { supabase, userId } = await requireEditorClient();
  const { data: project } = await supabase.from("projects").select("id,title,description,updated_at").eq("slug",slug).maybeSingle();
  if (!project) return failure;
  const {membership}=await loadProjectMembership(supabase,project.id,userId);
  if (!projectAccessFor(membership).canEditProject) return failure;
  const snapshot={value:project[field],revision:project.updated_at};
  const conflict={ok:false,kind:"conflict",message:"Someone changed this project. Your edit is still here; review the current value.",snapshot} as const;
  // The fields are independent: another field saving must not reject this edit.
  if(snapshot.value!==expected.value)return conflict;
  if(value===snapshot.value){
    const {data:sync,error}=await supabase.rpc("sync_my_saved_project_identity",{p_project:project.id,p_field:field,p_expected:value});
    if(error&&error.code!=="PGRST202"&&error.code!=="42883")return error.code==="22023"?{ok:false,kind:"invalid",message:"Use up to 2,000 characters for a public About."}:failure;
    if(!error&&sync!==true)return failure;
    revalidatePath(`/projects/${slug}`);revalidatePath("/published-projects/[publicId]","page");
    return {ok:true,snapshot};
  }
  const {data,error}=await supabase.from("projects").update({[field]:value}).eq("id",project.id).eq(field,expected.value).select("title,description,updated_at").maybeSingle();
  if(error)return error.code==="22023"?{ok:false,kind:"invalid",message:"Use up to 2,000 characters for a public About."}:failure;
  if(!data){
    const {data:latest}=await supabase.from("projects").select("title,description,updated_at").eq("id",project.id).maybeSingle();
    return latest?{...conflict,snapshot:{value:latest[field],revision:latest.updated_at}}:failure;
  }
  revalidatePath("/projects");revalidatePath(`/projects/${slug}`);revalidatePath("/published-projects/[publicId]","page");
  return {ok:true,snapshot:{value:data[field],revision:data.updated_at}};
}


export async function directInviteMember(formData:FormData){
  const {supabase,projectId,path,granularAccess}=await requireAccessOwner(formData);
  const identity=parseInviteIdentity(formData.get("identity"));
  const access=parseProjectAccess(formData,{allowAdmin:granularAccess});
  const delivery=formData.get("delivery")==="link"?"link":"send";
  const base=`${path}?tab=people`;
  if(!identity||!access||!granularAccess||(identity.kind==="username"&&delivery==="link"))
    redirect(`${base}&inviteError=invalid&inviteFailed=1#project-invites`);
  const args={p_project:projectId,p_access:access.access_level,p_permissions:access.permissions};
  if(identity.kind==="username"){
    const result=await supabase.rpc("request_username_project_invite",{...args,p_username:identity.value});
    if(result.error||result.data!==true)redirect(`${base}&inviteError=${result.error?.code==="54000"?"rate":"request"}&inviteFailed=1#project-invites`);
    revalidatePath(path);revalidatePath("/projects");
    redirect(`${base}&usernameRequested=1#project-invites`);
  }
  const result=await supabase.rpc("create_email_project_invite",{...args,p_email:identity.value});
  const id=parseInviteId(result.data);
  if(result.error||id===null)redirect(`${base}&inviteError=${result.error?.code==="54000"?"rate":"create"}&inviteFailed=1#project-invites`);
  const mail=delivery==="send"?await deliverProjectInvite(supabase,projectId,id):null;
  revalidatePath(path);
  redirect(`${base}&inviteCreated=1${mail?"&mailStatus="+mail:""}#project-invites`);
}

export async function emailExistingInvite(formData:FormData){
  const {supabase,projectId,path}=await requireAccessOwner(formData);
  const id=parseInviteId(formData.get("inviteId"));
  if(id===null)redirect(`${path}?tab=people&inviteError=invalid&inviteFailed=1#project-invites`);
  const mail=await deliverProjectInvite(supabase,projectId,id);
  revalidatePath(path);
  redirect(`${path}?tab=people&mailStatus=${mail}#project-invites`);
}

export async function revokeUsernameInvite(formData:FormData){
  const {supabase,projectId,path}=await requireAccessOwner(formData);
  const id=parseInviteId(formData.get("inviteId"));
  if(id===null)redirect(`${path}?tab=people&inviteError=revoke&inviteFailed=1#project-invites`);
  const result=await supabase.rpc("revoke_username_project_invite",{p_project:projectId,p_invite:id});
  if(result.error||result.data!==true)redirect(`${path}?tab=people&inviteError=revoke&inviteFailed=1#project-invites`);
  revalidatePath(path);
  redirect(`${path}?tab=people&inviteRevoked=1#project-invites`);
}

export async function changePendingInviteAccess(formData:FormData){
  const {supabase,projectId,path,granularAccess}=await requireAccessOwner(formData);
  const id=parseInviteId(formData.get("inviteId")),revision=parseInviteRevision(formData.get("accessRevision")),kind=formData.get("kind");
  const access=parseProjectAccess(formData,{allowAdmin:granularAccess});
  if(id===null||revision===null||(kind!=="email"&&kind!=="username"&&kind!=="single")||!granularAccess||!access)
    redirect(`${path}?tab=people&inviteError=access&inviteFailed=1#project-invites`);
  const result=await supabase.rpc("change_pending_project_invite_access",{p_project:projectId,p_kind:kind,p_invite:id,p_expected_revision:revision,p_access:access.access_level,p_permissions:access.permissions});
  if(result.error||result.data!==true)redirect(`${path}?tab=people&inviteError=access&inviteFailed=1#project-invites`);
  revalidatePath(path);revalidatePath("/projects");
  redirect(`${path}?tab=people&inviteAccessSaved=1#project-invites`);
}

export async function createSingleUseInvite(formData:FormData){
  const {supabase,projectId,path,granularAccess}=await requireAccessOwner(formData);
  const access=parseProjectAccess(formData,{allowAdmin:granularAccess});
  if(!access||!granularAccess)redirect(`${path}?tab=people&inviteError=invalid&inviteFailed=1#project-invites`);
  const result=await supabase.rpc("create_single_use_project_invite",{p_project:projectId,p_access:access.access_level,p_permissions:access.permissions});
  if(result.error||result.data!==true)redirect(`${path}?tab=people&inviteError=${result.error?.code==="54000"?"rate":"request"}&inviteFailed=1#project-invites`);
  revalidatePath(path);redirect(`${path}?tab=people&singleInviteCreated=1#project-invites`);
}

export async function revokeSingleUseInvite(formData:FormData){
  const {supabase,projectId,path}=await requireAccessOwner(formData);
  const id=parseInviteId(formData.get("inviteId"));
  if(id===null)redirect(`${path}?tab=people&inviteError=revoke&inviteFailed=1#project-invites`);
  const result=await supabase.rpc("revoke_single_use_project_invite",{p_project:projectId,p_invite:id});
  if(result.error||result.data!==true)redirect(`${path}?tab=people&inviteError=revoke&inviteFailed=1#project-invites`);
  revalidatePath(path);redirect(`${path}?tab=people&inviteRevoked=1#project-invites`);
}

export async function previewSingleUseInvite(token:unknown){
  if(!validSingleInviteToken(token))return null;
  const {supabase,user}=await currentUser();if(!supabase||!user)return null;
  const result=await supabase.rpc("preview_single_use_project_invite",{p_token:token});
  return result.error?null:decodeSingleInvitePreview(result.data);
}

export async function redeemSingleUseInvite(token:unknown,revision:unknown,creditInput?:unknown):Promise<string|null>{
  if(!validSingleInviteToken(token))return null;
  const rev=parseInviteRevision(revision);if(rev===null)return null;
  const {supabase,user}=await currentUser();if(!supabase||!user)return null;
  const choice=creditInput===undefined?null:parseInviteCreditChoice(creditInput);
  if(creditInput!==undefined&&!choice)return null;
  const result=choice?await supabase.rpc("redeem_single_use_project_invite_with_credit",{p_token:token,p_expected_revision:rev,p_mode:choice.mode,p_credit:choice.credit,p_global_revision:choice.globalRevision,p_expected_name:choice.expectedName}):await supabase.rpc("redeem_single_use_project_invite",{p_token:token,p_expected_revision:rev});
  if(result.error||typeof result.data!=="string"||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(result.data))return null;
  revalidatePath("/projects");revalidatePath("/","layout");return result.data;
}

export async function respondProjectInvitation(formData:FormData){
  const {supabase}=await requireEditorClient();
  const id=parseInviteId(formData.get("inviteId")),kind=formData.get("kind"),response=formData.get("response");
  if(id===null||(kind!=="username"&&kind!=="email")||(response!=="accept"&&response!=="decline"))
    redirect("/projects?inviteResponse=unavailable#invitations");
  const revision=parseInviteRevision(formData.get("accessRevision"));
  if(formData.has("accessRevision")&&revision===null)redirect("/projects?inviteResponse=unavailable#invitations");
  const choice=response==="accept"&&formData.has("creditMode")?inviteCreditChoiceFromForm(formData):null;
  if(response==="accept"&&formData.has("creditMode")&&!choice)redirect("/projects?inviteResponse=unavailable#invitations");
  const result=choice?await supabase.rpc("respond_project_invitation_with_credit",{p_id:id,p_kind:kind,p_expected_revision:revision??0,p_mode:choice.mode,p_credit:choice.credit,p_global_revision:choice.globalRevision,p_expected_name:choice.expectedName}):await supabase.rpc("respond_project_invitation",{p_id:id,p_kind:kind,p_accept:response==="accept",...(revision===null?{}:{p_expected_revision:revision})});
  if(result.error||typeof result.data!=="string")redirect("/projects?inviteResponse=unavailable#invitations");
  revalidatePath("/projects");revalidatePath("/","layout");
  if(response==="accept"){
    if(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(result.data))redirect(`/projects/${result.data}?inviteAccepted=1`);
    redirect("/projects?inviteResponse=unavailable#invitations");
  }
  redirect("/projects?inviteResponse=declined#invitations");
}

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { projectCreationHref, projectPassageHref } from "@/lib/project-passage";
import { projectCreationPassage } from "@/lib/project-creation-passage";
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
  if (!title) redirect(projectCreationHref({ ...from, error: "invalid" }));

  const base = slugify(title);
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const slug = attempt === 0 ? base : `${base}-${attempt + 1}`;
    // Keep owner-membership creation in the existing insert trigger.
    const { error } = await supabase.from("projects").insert({ slug, title, description, owner_id: userId });
    if (!error) {
      revalidatePath("/projects");
      if (from) {
        const [path, anchor] = projectPassageHref(slug, from.book, from.chapter, from.verse).split("#");
        redirect(`${path}${path.includes("?") ? "&" : "?"}created=1${anchor ? `#${anchor}` : ""}`);
      }
      redirect(`/projects/${slug}?created=1`);
    }
    if (error.code !== "23505") break;
  }
  redirect(projectCreationHref({ ...from, error: "save", flash: true }));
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

export async function acceptInviteLink(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  if (token.length < 16 || token.length > 128) redirect("/projects");
  const supabase = await createClient();
  if (!supabase) redirect("/login?error=not-configured");
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) redirect(`/login?next=${encodeURIComponent(`/invite/${token}`)}`);

  const { data: projectId, error } = await supabase.rpc("accept_project_invite", { p_token: token });
  if (error?.message?.includes("legal acceptance required")) {
    redirect(`/legal/accept?next=${encodeURIComponent(`/invite/${token}`)}`);
  }
  if (!error && projectId) {
    const { data: project } = await supabase.from("projects").select("slug").eq("id", projectId).maybeSingle();
    redirect(project?.slug ? `/projects/${project.slug}` : "/projects");
  }
  redirect(`/invite/${encodeURIComponent(token)}?inviteError=accept`);
}

export async function createSingleUseInvite(formData: FormData) {
  const { supabase, projectId, path, granularAccess } = await requireAccessOwner(formData);
  const access = parseProjectAccess(formData, { allowAdmin: granularAccess });
  if (!access || (!granularAccess && access.access_level !== "read_only" && access.access_level !== "full_editor")) {
    redirect(`${path}?tab=people&inviteError=invalid-link&inviteFailed=1#project-invites`);
  }

  const { data: token, error } = await supabase.rpc("create_project_invite_link", {
    p_project_id: projectId,
    p_role: access.role,
    p_access_level: granularAccess ? access.access_level : null,
    p_permissions: granularAccess ? access.permissions : [],
  });
  if (error || typeof token !== "string" || token.length < 16) {
    redirect(`${path}?tab=people&inviteError=create-link&inviteFailed=1#project-invites`);
  }

  revalidatePath(path);
  redirect(`${path}?tab=people&inviteCreated=link#project-invites`);
}

export async function revokeInvite(formData: FormData) {
  const { supabase, projectId, path } = await requireAccessOwner(formData);
  const inviteId = String(formData.get("inviteId") ?? "");
  if (!/^[1-9]\d*$/.test(inviteId)) redirect(`${path}?tab=people&inviteError=revoke&inviteFailed=1#project-invites`);

  const kind = String(formData.get("inviteKind") ?? "email");
  if (kind === "link") {
    const { error } = await supabase.rpc("revoke_project_invite_link", { p_invite_id: Number(inviteId) });
    if (error) redirect(`${path}?tab=people&inviteError=revoke&inviteFailed=1#project-invites`);
  } else {
    const { data: revoked, error } = await supabase.from("project_invites").delete()
      .eq("id", inviteId).eq("project_id", projectId).is("accepted_at", null).select("id").maybeSingle();
    if (error || !revoked) redirect(`${path}?tab=people&inviteError=revoke&inviteFailed=1#project-invites`);
  }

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

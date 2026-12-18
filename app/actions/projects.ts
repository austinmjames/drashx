"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { projectCreationHref, projectPassageHref } from "@/lib/project-passage";
import { projectCreationPassage } from "@/lib/project-creation-passage";
import { parseVerseNumbering } from "@/lib/verse-numbering";
import { parseProjectAccess, projectAccessFor } from "@/lib/project-access";
import { loadProjectMembership } from "@/lib/project-membership";
import { leaveRemoveWorkEnabled, parseLeaveMode } from "@/lib/leave-project";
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
  if (!numbering) redirect(`${href}?numberingError=invalid`);
  const { data: project } = await supabase.from("projects").select("id,owner_id").eq("slug", slug).maybeSingle();
  if (!project || project.owner_id !== userId) redirect(`${href}?numberingError=forbidden`);
  const { data, error } = await supabase.from("project_verse_numbering")
    .upsert({ project_id: project.id, numbering }).select("project_id").maybeSingle();
  if (error || !data) redirect(`${href}?numberingError=save`);
  revalidatePath("/", "layout");
  redirect(`${href}?numberingSaved=1`);
}

export async function inviteMember(formData: FormData) {
  const { supabase, userId, projectId, path, granularAccess } = await requireAccessOwner(formData);
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const access = parseProjectAccess(formData, { allowAdmin: granularAccess });
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !access
    || (!granularAccess && access.access_level !== "read_only" && access.access_level !== "full_editor")) {
    redirect(`${path}?inviteError=invalid&inviteFailed=1#project-invites`);
  }

  const { data: invite, error } = await supabase.from("project_invites")
    .insert({ project_id: projectId, email, invited_by: userId, ...(granularAccess ? access : { role: access.role }) })
    .select("id").single();
  if (error?.code === "23505") redirect(`${path}?inviteError=duplicate&inviteFailed=1#project-invites`);
  if (error || !invite) redirect(`${path}?inviteError=create&inviteFailed=1#project-invites`);

  revalidatePath(path);
  redirect(`${path}?inviteCreated=1#project-invites`);
}

export async function revokeInvite(formData: FormData) {
  const { supabase, projectId, path } = await requireAccessOwner(formData);
  const inviteId = String(formData.get("inviteId") ?? "");
  if (!/^[1-9]\d*$/.test(inviteId)) redirect(`${path}?inviteError=revoke&inviteFailed=1#project-invites`);

  const { data: revoked, error } = await supabase.from("project_invites").delete()
    .eq("id", inviteId).eq("project_id", projectId).is("accepted_at", null).select("id").maybeSingle();
  if (error || !revoked) redirect(`${path}?inviteError=revoke&inviteFailed=1#project-invites`);

  revalidatePath(path);
  redirect(`${path}?inviteRevoked=1#project-invites`);
}

export async function changeMemberRole(formData: FormData) {
  const { supabase, userId: ownerId, projectId, path, granularAccess } = await requireAccessOwner(formData);
  const userId = String(formData.get("userId") ?? "");
  const access = parseProjectAccess(formData, { allowAdmin: granularAccess });
  if (!userId || userId === ownerId || !access
    || (!granularAccess && access.access_level !== "read_only" && access.access_level !== "full_editor")) {
    redirect(`${path}?error=role&memberFailed=1#project-people`);
  }

  const { data, error } = await supabase.from("project_members")
    .update(granularAccess ? access : { role: access.role })
    .eq("project_id", projectId).eq("user_id", userId).neq("role", "owner").select("user_id").maybeSingle();
  if (error || !data) redirect(`${path}?error=member-save&memberFailed=1#project-people`);
  revalidatePath(path);
  redirect(`${path}?accessSaved=1#project-people`);
}

/**
 * Claude (#278): a non-owner member leaves. "keep" preserves every contribution;
 * "remove" is a separate, confirmed choice and is gated until #281 is cleared.
 * The leave_project function re-checks membership and refuses owners server-side.
 */
export async function leaveProject(formData: FormData) {
  const { supabase } = await requireEditorClient();
  const slug = formData.get("slug");
  if (typeof slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) redirect("/projects");
  const path = `/projects/${slug}`;
  const mode = parseLeaveMode(formData.get("mode"));
  if (!mode) redirect(`${path}?leaveError=invalid#project-leave`);
  if (mode === "remove" && (!leaveRemoveWorkEnabled() || formData.get("confirmRemove") !== "yes")) {
    redirect(`${path}?leaveError=confirm#project-leave`);
  }
  const { data: project } = await supabase.from("projects").select("id").eq("slug", slug).maybeSingle();
  if (!project) redirect("/projects?error=missing");

  const { error } = await supabase.rpc("leave_project", { p_project_id: project.id, p_remove_work: mode === "remove" });
  if (error) redirect(`${path}?leaveError=${error.message === "owners must transfer ownership before leaving" ? "owner" : "failed"}#project-leave`);
  revalidatePath("/projects");
  revalidatePath(path);
  redirect(`/projects?left=${mode}`);
}

export async function removeMember(formData: FormData) {
  const { supabase, userId: ownerId, projectId, path } = await requireAccessOwner(formData);
  const userId = String(formData.get("userId") ?? "");
  if (!userId || userId === ownerId) redirect(`${path}?error=member-save&memberFailed=1#project-people`);

  const { data, error } = await supabase.from("project_members").delete()
    .eq("project_id", projectId).eq("user_id", userId).neq("role", "owner").select("user_id").maybeSingle();
  if (error || !data) redirect(`${path}?error=member-save&memberFailed=1#project-people`);
  revalidatePath(path);
  redirect(`${path}?memberRemoved=1#project-people`);
}

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requestOrigin } from "@/lib/origin";
import { projectCreationHref, projectPassageHref } from "@/lib/project-passage";
import { projectCreationPassage } from "@/lib/project-creation-passage";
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
      redirect(from ? projectPassageHref(slug, from.book, from.chapter, from.verse) : `/projects/${slug}?created=1`);
    }
    if (error.code !== "23505") break;
  }
  redirect(projectCreationHref({ ...from, error: "save" }));
}

export async function updateProject(formData: FormData) {
  const { supabase } = await requireEditorClient();
  const slug = String(formData.get("slug") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  if (!title) redirect(`/projects/${slug}?error=invalid`);

  const { data: project } = await supabase
    .from("projects")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();
  if (!project) redirect("/projects?error=missing");

  const { data: updated, error } = await supabase
    .from("projects")
    .update({ title, description })
    .eq("id", project.id)
    .select("id");
  if (error || !updated?.length) redirect(`/projects/${slug}?error=forbidden`);

  revalidatePath(`/projects/${slug}`);
  redirect(`/projects/${slug}`);
}

export async function inviteMember(formData: FormData) {
  const { supabase, userId } = await requireEditorClient();
  const slug = String(formData.get("slug") ?? "");
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const role = String(formData.get("role") ?? "");
  if (!email.includes("@") || (role !== "editor" && role !== "viewer")) {
    redirect(`/projects/${slug}?error=invite`);
  }

  const { data: project } = await supabase
    .from("projects")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();
  if (!project) redirect("/projects?error=missing");

  const { data: invite, error } = await supabase
    .from("project_invites")
    .insert({
      project_id: project.id,
      email,
      role,
      invited_by: userId,
    })
    .select("token")
    .single();
  if (error || !invite) redirect(`/projects/${slug}?error=invite`);

  const origin = await requestOrigin();
  const link = `${origin}/invite/${invite.token}`;
  revalidatePath(`/projects/${slug}`);
  redirect(`/projects/${slug}?invited=${encodeURIComponent(link)}`);
}

export async function revokeInvite(formData: FormData) {
  const { supabase } = await requireEditorClient();
  const slug = String(formData.get("slug") ?? "");
  const inviteId = Number(formData.get("inviteId"));
  const { data: project } = await supabase
    .from("projects")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();
  if (!project || !Number.isSafeInteger(inviteId)) redirect(`/projects/${slug}?error=invite`);

  await supabase.from("project_invites").delete().eq("id", inviteId).eq("project_id", project.id);
  revalidatePath(`/projects/${slug}`);
  redirect(`/projects/${slug}`);
}

export async function changeMemberRole(formData: FormData) {
  const { supabase } = await requireEditorClient();
  const slug = String(formData.get("slug") ?? "");
  const userId = String(formData.get("userId") ?? "");
  const role = String(formData.get("role") ?? "");
  if (role !== "editor" && role !== "viewer") redirect(`/projects/${slug}?error=role`);

  const { data: project } = await supabase
    .from("projects")
    .select("id, owner_id")
    .eq("slug", slug)
    .maybeSingle();
  if (!project || userId === project.owner_id) redirect(`/projects/${slug}?error=role`);

  const { data, error } = await supabase
    .from("project_members")
    .update({ role })
    .eq("project_id", project.id)
    .eq("user_id", userId)
    .select("user_id");
  if (error || !data?.length) redirect(`/projects/${slug}?error=forbidden`);
  revalidatePath(`/projects/${slug}`);
  redirect(`/projects/${slug}`);
}

export async function removeMember(formData: FormData) {
  const { supabase } = await requireEditorClient();
  const slug = String(formData.get("slug") ?? "");
  const userId = String(formData.get("userId") ?? "");
  const { data: project } = await supabase
    .from("projects")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();
  if (!project) redirect("/projects?error=missing");

  const { error } = await supabase
    .from("project_members")
    .delete()
    .eq("project_id", project.id)
    .eq("user_id", userId);
  if (error) redirect(`/projects/${slug}?error=${encodeURIComponent(error.message)}`);
  revalidatePath(`/projects/${slug}`);
  redirect(`/projects/${slug}`);
}

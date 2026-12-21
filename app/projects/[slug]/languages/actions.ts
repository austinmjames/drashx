"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  isAdditionalProjectLanguage,
  normalizeProjectLocale,
  projectLanguageDirection,
  projectLanguageLabel,
} from "@/lib/project-languages";
import { loadProjectMembership } from "@/lib/project-membership";
import { projectAccessFor } from "@/lib/project-access";
import { currentUser } from "@/lib/supabase/server";

async function projectFor(slug: string) {
  const { supabase, user } = await currentUser();
  if (!supabase || !user) redirect(`/login?next=${encodeURIComponent(`/projects/${slug}/languages`)}`);
  const project = await supabase.from("projects").select("id, owner_id").eq("slug", slug).maybeSingle();
  if (!project.data) redirect("/projects");
  const { membership } = await loadProjectMembership(supabase, project.data.id, user.id);
  if (!membership) redirect("/projects");
  return { supabase, user, project: project.data, access: projectAccessFor(membership) };
}

export async function addProjectLanguage(slug: string, formData: FormData) {
  const path = `/projects/${slug}/languages`;
  const { supabase, user, project, access } = await projectFor(slug);
  if (!access.isOwner) redirect(`${path}?error=forbidden`);
  const locale = normalizeProjectLocale(String(formData.get("locale") ?? ""));
  const label = projectLanguageLabel(locale ?? "", String(formData.get("label") ?? ""));
  if (!locale || !label || !isAdditionalProjectLanguage(locale)) redirect(`${path}?error=invalid`);
  const saved = await supabase.from("project_target_languages").insert({
    project_id: project.id,
    locale,
    label,
    direction: projectLanguageDirection(locale),
    created_by: user.id,
  }).select("locale").maybeSingle();
  if (saved.error || !saved.data) redirect(`${path}?error=save`);
  revalidatePath(path);
  redirect(`${path}?added=1`);
}

export async function saveProjectLanguageVerse(slug: string, locale: string, verseId: number, formData: FormData) {
  const path = `/projects/${slug}/languages?locale=${encodeURIComponent(locale)}`;
  const { supabase, user, project, access } = await projectFor(slug);
  if (!access.allows("edit_translation")) redirect(`${path}&error=forbidden`);
  const body = String(formData.get("body") ?? "").trim();
  if (!body || body.length > 8000) redirect(`${path}&error=body`);
  const saved = await supabase.from("project_language_verses").upsert({
    project_id: project.id,
    locale,
    verse_id: verseId,
    body,
    updated_by: user.id,
  }).select("verse_id").maybeSingle();
  if (saved.error || !saved.data) redirect(`${path}&error=save`);
  revalidatePath(`/projects/${slug}/languages`);
  redirect(`${path}&saved=1`);
}

"use server";

import { revalidatePath } from "next/cache";
import { parseCleanupCounts, type CleanupChoice, type CleanupCounts } from "@/lib/member-cleanup";
import { publicationContext } from "./publication/context";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const failed = { ok: false as const, error: "Nothing was removed. Try again." };
/** Returns null when cleanup is not installed yet, so plain removal still works. */
export async function previewMemberCleanup(slug: string, userId: string): Promise<CleanupCounts | null> {
  const { supabase, user, project } = await publicationContext(slug);
  if (project.owner_id !== user.id || !uuid.test(userId)) return null;
  const { data, error } = await supabase.rpc("preview_member_cleanup", { p_project: project.id, p_user: userId });
  return error ? null : parseCleanupCounts(data);
}
export async function removeMemberWithChoice(slug: string, userId: string, counts: CleanupCounts | null, choice: CleanupChoice): Promise<{ ok: true } | { ok: false; error: string; stale?: boolean }> {
  const { supabase, user, project } = await publicationContext(slug);
  if (project.owner_id !== user.id || !uuid.test(userId) || userId === user.id) return failed;
  const pick = { p_commentary: choice?.commentary === true, p_replies: choice?.replies === true, p_translations: choice?.translations === true };
  if (pick.p_commentary || pick.p_replies || pick.p_translations) {
    const expected = parseCleanupCounts(counts);
    if (!expected) return failed;
    const { error } = await supabase.rpc("remove_member_with_cleanup", { p_project: project.id, p_user: userId, p_expected: expected, ...pick });
    if (error) return error.code === "40001" ? { ok: false, stale: true, error: "Their work changed since you opened this. Nothing was removed. Check the new numbers." } : failed;
  } else {
    const { data, error } = await supabase.from("project_members").delete().eq("project_id", project.id).eq("user_id", userId).neq("role", "owner").select("user_id").maybeSingle();
    if (error || !data) return failed;
  }
  revalidatePath(`/projects/${project.slug}`);
  return { ok: true };
}

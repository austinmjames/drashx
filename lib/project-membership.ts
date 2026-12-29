import type { SupabaseClient } from "@supabase/supabase-js";
import { isProjectAccessSchemaMissing } from "./project-access";

export async function loadProjectMembership(supabase: SupabaseClient, projectId: number, userId: string) {
  const granular = await supabase.from("project_members")
    .select("role, access_level, permissions").eq("project_id", projectId).eq("user_id", userId).maybeSingle();
  if (!isProjectAccessSchemaMissing(granular.error)) {
    return { membership: granular.data, granularAccess: true };
  }
  const legacy = await supabase.from("project_members")
    .select("role").eq("project_id", projectId).eq("user_id", userId).maybeSingle();
  return { membership: legacy.data ? { ...legacy.data, access_level: null, permissions: null } : null, granularAccess: false };
}

/** Distinguish a verified empty account from an unavailable membership lookup. */
export async function loadOwnProjectMembershipDirectory(supabase: SupabaseClient, userId: string) {
  const granular = await supabase.from("project_members")
    .select("project_id,role,access_level,permissions").eq("user_id", userId);
  if (!isProjectAccessSchemaMissing(granular.error)) return {
    rows: granular.error ? [] : granular.data ?? [],
    loaded: !granular.error && Array.isArray(granular.data),
  };
  const legacy = await supabase.from("project_members").select("project_id,role").eq("user_id", userId);
  return {
    rows: legacy.error ? [] : (legacy.data ?? []).map(row => ({ ...row, access_level: null, permissions: null })),
    loaded: !legacy.error && Array.isArray(legacy.data),
  };
}
/** Preserve the existing membership-list contract for other callers. */
export async function loadOwnProjectMemberships(supabase: SupabaseClient, userId: string) {
  return (await loadOwnProjectMembershipDirectory(supabase,userId)).rows;
}

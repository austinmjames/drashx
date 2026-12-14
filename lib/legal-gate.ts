import type { SupabaseClient } from "@supabase/supabase-js";
import {
  acceptanceRecordsFromMetadata,
  legalAcceptanceMetadata,
  pathAfterAcceptance,
  pendingAcceptances,
  type AcceptanceRecord,
} from "@/lib/legal";
import { needsDetailsPrompt, pathAfterProfilePrompt } from "@/lib/profile";
import { loadOwnProfile } from "@/lib/profile-db";

export type AcceptanceGate = "current" | "pending" | "unavailable";

export async function loadAcceptanceGate(supabase: SupabaseClient, userId: string) {
  const { data, error } = await supabase
    .from("legal_acceptances")
    .select("slug, version")
    .eq("user_id", userId);

  if (error) {
    return { state: "unavailable" as const, pending: [] as ReturnType<typeof pendingAcceptances> };
  }

  const rows = (data ?? []) as AcceptanceRecord[];
  const pending = pendingAcceptances(rows);
  return {
    state: (pending.length === 0 ? "current" : "pending") as AcceptanceGate,
    pending,
  };
}

/** Writes the current required versions. Returns an error message, or null. */
export async function recordCurrentLegalAcceptance(supabase: SupabaseClient, userId: string) {
  const acceptedAt = new Date().toISOString();
  const rows = legalAcceptanceMetadata(acceptedAt).map((row) => ({
    user_id: userId,
    slug: row.slug,
    version: row.version,
    accepted_at: row.accepted_at,
  }));
  const { error } = await supabase.from("legal_acceptances").upsert(rows, {
    onConflict: "user_id,slug,version",
    ignoreDuplicates: true,
  });
  return error?.message ?? null;
}

/**
 * Sends a signed-in person to the acceptance screen when the current
 * documents are still open. Invites run only after that, and the database
 * refuses them until the same rows exist.
 */
export async function destinationAfterSignIn(
  supabase: SupabaseClient,
  user: { id: string; user_metadata?: unknown },
  next: string,
) {
  const destination = pathAfterAcceptance(next);
  if (acceptanceRecordsFromMetadata(user.user_metadata)) {
    await recordCurrentLegalAcceptance(supabase, user.id);
  }
  const gate = await loadAcceptanceGate(supabase, user.id);
  if (gate.state === "pending") {
    return `/legal/accept?next=${encodeURIComponent(destination)}`;
  }
  const profile = await loadOwnProfile(supabase, user.id);
  if (profile.ok && needsDetailsPrompt(profile.profile)) {
    return `/account/details?next=${encodeURIComponent(pathAfterProfilePrompt(destination))}`;
  }
  await supabase.rpc("accept_my_invites");
  return destination;
}

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  acceptanceRecordsFromMetadata,
  pathAfterAcceptance,
  pendingAcceptances,
  type AcceptanceRecord,
  type LegalDocument,
} from "@/lib/legal";
import { needsDetailsPrompt, pathAfterProfilePrompt } from "@/lib/profile";
import { loadOwnProfile } from "@/lib/profile-db";
import { currentAgreementDocuments, legacyPrivacyVersion } from "@/lib/privacy-publication";

export type AcceptanceGate = "current" | "pending" | "unavailable";

export async function loadAcceptanceGate(supabase: SupabaseClient, userId: string, resolved?: LegalDocument[] | null) {
  if (resolved === null) return { state: "unavailable" as const, pending: [], documents: null };
  // Neither read needs the other, and every signed-in page waits for both.
  const [documents, { data, error }] = await Promise.all([
    resolved === undefined ? currentAgreementDocuments(supabase) : resolved,
    supabase.from("legal_acceptances").select("slug, version").eq("user_id", userId),
  ]);
  if (!documents) return { state: "unavailable" as const, pending: [], documents };

  if (error) {
    return { state: "unavailable" as const, pending: [], documents };
  }

  const rows = (data ?? []) as AcceptanceRecord[];
  const pending = pendingAcceptances(rows, documents);
  return {
    state: (pending.length === 0 ? "current" : "pending") as AcceptanceGate,
    pending, documents,
  };
}

/** A single transient read retry avoids sending an already-accepted user to a
 * notice that would disappear immediately on the next request. A genuine
 * pending acceptance is never retried or bypassed; failure remains closed. */
export async function loadAcceptanceGateForNavigation(supabase: SupabaseClient, userId: string) {
  const first = await loadAcceptanceGate(supabase, userId);
  return first.state === "unavailable" ? loadAcceptanceGate(supabase, userId) : first;
}

/** Writes the current required versions. Returns an error message, or null. */
export async function recordCurrentLegalAcceptance(
  supabase: SupabaseClient,
  userId: string,
  agreed: AcceptanceRecord[],
) {
  const acceptedAt = new Date().toISOString();
  const rows = agreed.map((row) => ({
    user_id: userId,
    slug: row.slug,
    version: row.version,
    accepted_at: acceptedAt,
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
  const documents = await currentAgreementDocuments(supabase);
  // Existing deployments support legacy signup recovery. No new privacy
  // agreement is ever inferred from editable auth metadata after cutover.
  const legacy = documents?.some(doc => doc.slug === "privacy" && doc.version === legacyPrivacyVersion);
  const signupAcceptance = legacy ? acceptanceRecordsFromMetadata(user.user_metadata) : null;
  if (signupAcceptance) {
    await recordCurrentLegalAcceptance(supabase, user.id, signupAcceptance);
  }
  const gate = await loadAcceptanceGate(supabase, user.id, documents);
  if (gate.state === "pending") {
    return `/legal/accept?next=${encodeURIComponent(destination)}`;
  }
  const profile = await loadOwnProfile(supabase, user.id);
  if (profile.ok && needsDetailsPrompt(profile.profile)) {
    return `/account/details?next=${encodeURIComponent(pathAfterProfilePrompt(destination))}`;
  }
  if (gate.state === "current") await supabase.rpc("accept_my_invites");
  return destination;
}

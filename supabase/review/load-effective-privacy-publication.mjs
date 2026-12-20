import { effectivePrivacyPublication } from "./effective-privacy-publication.mjs";

// A read-only Supabase loader for the shared acceptance/notice paths. The
// caller supplies a fresh server-side client and a checked-in manifest.
// Refuse to claim current status when PostgREST is unavailable or ambiguous.
export async function loadEffectivePrivacyPublication(client, reviewed, now) {
  if (!client) return null;
  try {
    const { data, error } = await client.from("legal_documents")
      .select("slug,version,published_at,title,body,requires_acceptance")
      .eq("slug", "privacy")
      .eq("requires_acceptance", true)
      .order("published_at", { ascending: false })
      .order("version", { ascending: false })
      .limit(2);
    if (error) return null;
    return effectivePrivacyPublication(data, reviewed, now ?? Date.now());
  } catch {
    return null;
  }
}

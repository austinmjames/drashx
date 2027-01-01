import type { SupabaseClient } from "@supabase/supabase-js";
import { parseReligion, type ProfileDetails } from "@/lib/profile";
import { accountReaderPrefs, type AccountReaderPrefs } from "@/lib/reader-prefs";

export type LoadedProfile = {
  ok: true;
  profile: ProfileDetails;
  readerPrefs: AccountReaderPrefs | null;
};

/** A failed read (including a missing table) must not block the rest of the site. */
export async function loadOwnProfile(supabase: SupabaseClient, userId: string): Promise<LoadedProfile | { ok: false }> {
  const { data, error } = await supabase
    .from("profiles")
    .select("full_name, religion, details_prompted_at, reader_prefs")
    .eq("id", userId)
    .maybeSingle();

  if (error) return { ok: false };

  if (!data) {
    return {
      ok: true,
      profile: { fullName: null, religion: null, detailsPromptedAt: null },
      readerPrefs: null,
    };
  }

  const row = data as {
    full_name: string | null;
    religion: string | null;
    details_prompted_at: string | null;
    reader_prefs: unknown;
  };

  return {
    ok: true,
    profile: {
      fullName: typeof row.full_name === "string" && row.full_name.trim() ? row.full_name : null,
      religion: parseReligion(row.religion),
      detailsPromptedAt: row.details_prompted_at,
    },
    readerPrefs: accountReaderPrefs(row.reader_prefs),
  };
}

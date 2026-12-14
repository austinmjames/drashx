import { cache } from "react";
import { loadOwnProfile } from "@/lib/profile-db";
import type { Religion } from "@/lib/profile";
import type { ReaderPrefs } from "@/lib/reader-prefs";
import { supabaseEnv } from "@/lib/supabase/env";
import { currentUser } from "@/lib/supabase/server";

export type AccountShell = {
  signedIn: boolean;
  email: string | null;
  fullName: string | null;
  religion: Religion | null;
  detailsPromptedAt: string | null;
  /** False when there is no session, or the profile table cannot be read. */
  prefsReady: boolean;
  readerPrefs: ReaderPrefs | null;
};

export const loadAccountShell = cache(async (): Promise<AccountShell> => {
  const empty: AccountShell = {
    signedIn: false,
    email: null,
    fullName: null,
    religion: null,
    detailsPromptedAt: null,
    prefsReady: false,
    readerPrefs: null,
  };
  if (!supabaseEnv().configured) return empty;

  const { supabase, user } = await currentUser();
  if (!supabase || !user) return empty;

  const loaded = await loadOwnProfile(supabase, user.id);
  return {
    signedIn: true,
    email: user.email ?? null,
    fullName: loaded.ok ? loaded.profile.fullName : null,
    religion: loaded.ok ? loaded.profile.religion : null,
    detailsPromptedAt: loaded.ok ? loaded.profile.detailsPromptedAt : null,
    prefsReady: loaded.ok,
    readerPrefs: loaded.ok ? loaded.readerPrefs : null,
  };
});

import { cache } from "react";
import {ownerAvatarSelection,type AvatarSelection} from "@/lib/avatar-selection";
import { connection } from "next/server";
import { readerNaming, type ReaderNaming } from "@/lib/reader-names";
import { loadOwnProfile } from "@/lib/profile-db";
import type { Religion } from "@/lib/profile";
import type { ReaderPrefs } from "@/lib/reader-prefs";
import { supabaseEnv } from "@/lib/supabase/env";
import { currentUser } from "@/lib/supabase/server";

export type AccountShell = {
  signedIn: boolean;
  avatar: AvatarSelection;
  readerNaming: ReaderNaming;
  email: string | null;
  fullName: string | null;
  religion: Religion | null;
  detailsPromptedAt: string | null;
  /** False when there is no session, or the profile table cannot be read. */
  prefsReady: boolean;
  readerPrefs: ReaderPrefs | null;
};

export const loadAccountShell = cache(async (): Promise<AccountShell> => {
  await connection();
  const empty: AccountShell = {
    signedIn: false,
    avatar: ownerAvatarSelection(null),
    readerNaming: "neutral",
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

  const [loaded, tradition] = await Promise.all([
    loadOwnProfile(supabase, user.id),
    supabase.from("public_profile_drafts").select("religion,avatar_style,show_avatar_public,show_avatar_project").eq("user_id", user.id).maybeSingle(),
  ]);
  return {
    signedIn: true,
    avatar: ownerAvatarSelection(tradition.error?null:tradition.data),
    readerNaming: readerNaming(tradition.data?.religion, loaded.ok ? loaded.profile.religion : null),
    email: user.email ?? null,
    fullName: loaded.ok ? loaded.profile.fullName : null,
    religion: loaded.ok ? loaded.profile.religion : null,
    detailsPromptedAt: loaded.ok ? loaded.profile.detailsPromptedAt : null,
    prefsReady: loaded.ok,
    readerPrefs: loaded.ok ? loaded.readerPrefs : null,
  };
});

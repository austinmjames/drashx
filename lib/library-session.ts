import { cache } from "react";
import type { User } from "@supabase/supabase-js";
import {
  bookRef,
  categoryBySlug,
  effectiveReligion,
  isReligion,
  libraryBookSlugs,
  resetOffer,
  type LibraryItem,
  type Religion,
} from "@/lib/library";
import { loadOwnProfile } from "@/lib/profile-db";
import { supabaseEnv } from "@/lib/supabase/env";
import { currentUser } from "@/lib/supabase/server";

export type LibrarySession = {
  signedIn: boolean;
  storageReady: boolean;
  profileReligion: Religion | null;
  /** Pinned religion, when the prefs row exists. Null when it could not be stored. */
  basis: Religion | null;
  /** Religion whose defaults are in effect. Null means the Tanakh-only library. */
  religion: Religion | null;
  items: LibraryItem[];
  bookSlugs: string[];
  offer: Religion | null;
};

type Supabase = NonNullable<Awaited<ReturnType<typeof currentUser>>["supabase"]>;

function visitorSession(): LibrarySession {
  const religion = null;
  return {
    signedIn: false,
    storageReady: false,
    profileReligion: null,
    basis: null,
    religion,
    items: [],
    bookSlugs: libraryBookSlugs(religion, []),
    offer: null,
  };
}

function relationMissing(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const message = error.message ?? "";
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    /does not exist|schema cache|could not find the table/i.test(message)
  );
}

/** Religion comes from `profiles.religion`. A blank or unreadable row stays Tanakh-only. */
export async function readProfileReligion(supabase: Supabase, user: User): Promise<Religion | null> {
  const loaded = await loadOwnProfile(supabase, user.id);
  if (!loaded.ok) return null;
  return loaded.profile.religion;
}

async function readLibraryRows(
  supabase: Supabase,
  userId: string,
): Promise<{ ready: boolean; items: LibraryItem[]; basis: Religion | null; dismissed: Religion | null }> {
  const prefs = await supabase
    .from("user_library_prefs")
    .select("basis_religion, dismissed_religion")
    .eq("user_id", userId)
    .maybeSingle();
  if (prefs.error || relationMissing(prefs.error)) {
    return { ready: false, items: [], basis: null, dismissed: null };
  }

  const rows = await supabase
    .from("user_library_items")
    .select("action, category_id, book_id")
    .eq("user_id", userId);
  if (rows.error) {
    return { ready: false, items: [], basis: null, dismissed: null };
  }

  const categoryIds = (rows.data ?? [])
    .map((row) => row.category_id)
    .filter((id): id is number => typeof id === "number");
  const bookIds = (rows.data ?? [])
    .map((row) => row.book_id)
    .filter((id): id is number => typeof id === "number");

  const categorySlugs = new Map<number, string>();
  const bookSlugs = new Map<number, string>();
  if (categoryIds.length > 0) {
    const categories = await supabase.from("categories").select("id, slug").in("id", categoryIds);
    if (categories.error) return { ready: false, items: [], basis: null, dismissed: null };
    for (const row of categories.data ?? []) categorySlugs.set(Number(row.id), String(row.slug));
  }
  if (bookIds.length > 0) {
    const books = await supabase.from("books").select("id, slug").in("id", bookIds);
    if (books.error) return { ready: false, items: [], basis: null, dismissed: null };
    for (const row of books.data ?? []) bookSlugs.set(Number(row.id), String(row.slug));
  }

  const items: LibraryItem[] = [];
  for (const row of rows.data ?? []) {
    const action = row.action === "exclude" ? "exclude" : row.action === "include" ? "include" : null;
    if (!action) continue;
    if (row.category_id != null) {
      const slug = categorySlugs.get(Number(row.category_id));
      if (slug && categoryBySlug(slug)) items.push({ target: "category", slug, action });
    } else if (row.book_id != null) {
      const slug = bookSlugs.get(Number(row.book_id));
      if (slug && bookRef(slug)) items.push({ target: "book", slug, action });
    }
  }

  const basis = isReligion(prefs.data?.basis_religion) ? prefs.data.basis_religion : null;
  const dismissed = isReligion(prefs.data?.dismissed_religion) ? prefs.data.dismissed_religion : null;
  return { ready: true, items, basis, dismissed };
}

async function pinBasis(supabase: Supabase, userId: string, basis: Religion) {
  await supabase.from("user_library_prefs").upsert(
    { user_id: userId, basis_religion: basis },
    { onConflict: "user_id", ignoreDuplicates: true },
  );
}

export const currentLibrary = cache(async function currentLibrary(): Promise<LibrarySession> {
  if (!supabaseEnv().configured) return visitorSession();
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return visitorSession();

  const profileReligion = await readProfileReligion(supabase, user);
  let stored = await readLibraryRows(supabase, user.id);
  if (stored.ready && !stored.basis) {
    const initial: Religion = profileReligion ?? "None";
    await pinBasis(supabase, user.id, initial);
    stored = await readLibraryRows(supabase, user.id);
    if (!stored.basis) stored = { ...stored, basis: initial };
  }

  const religion = effectiveReligion(stored.basis, profileReligion);
  return {
    signedIn: true,
    storageReady: stored.ready,
    profileReligion,
    basis: stored.basis,
    religion,
    items: stored.items,
    bookSlugs: libraryBookSlugs(religion, stored.items),
    offer: stored.ready ? resetOffer(stored.basis, profileReligion, stored.dismissed) : null,
  };
});

"use server";

import { revalidatePath } from "next/cache";
import { bookRef, categoryBySlug, isReligion, membershipChange, type LibraryTarget } from "@/lib/library";
import { currentLibrary } from "@/lib/library-session";
import { currentUser } from "@/lib/supabase/server";

export type LibraryActionResult = { ok: true } | { ok: false; error: string };

function refresh() {
  revalidatePath("/", "layout");
  revalidatePath("/browse");
}

function asTarget(value: unknown): LibraryTarget | null {
  return value === "category" || value === "book" ? value : null;
}

async function applyChange(target: LibraryTarget, slug: string): Promise<LibraryActionResult> {
  const known = target === "book" ? bookRef(slug) : categoryBySlug(slug);
  if (!known) return { ok: false, error: "That book is not in the catalog." };

  const session = await currentLibrary();
  if (!session.signedIn) return { ok: false, error: "Sign in to change your library." };
  if (!session.storageReady) return { ok: false, error: "Library storage is not available yet." };

  const { supabase, user } = await currentUser();
  if (!supabase || !user) return { ok: false, error: "Sign in to change your library." };

  const change = membershipChange(target, slug, session.religion, session.items);
  const column = target === "category" ? "category_id" : "book_id";
  const lookup = await supabase
    .from(target === "category" ? "categories" : "books")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();
  if (lookup.error || lookup.data?.id == null) {
    return { ok: false, error: "Library storage is not available yet." };
  }
  const id = Number(lookup.data.id);

  const existing = await supabase
    .from("user_library_items")
    .select("id")
    .eq("user_id", user.id)
    .eq(column, id)
    .maybeSingle();
  if (existing.error) return { ok: false, error: "Library storage is not available yet." };

  if (change.op === "delete") {
    if (existing.data?.id != null) {
      const removed = await supabase.from("user_library_items").delete().eq("id", existing.data.id);
      if (removed.error) return { ok: false, error: "Could not update your library." };
    }
  } else if (existing.data?.id != null) {
    const updated = await supabase
      .from("user_library_items")
      .update({ action: change.action })
      .eq("id", existing.data.id);
    if (updated.error) return { ok: false, error: "Could not update your library." };
  } else {
    const inserted = await supabase.from("user_library_items").insert({
      user_id: user.id,
      [column]: id,
      action: change.action,
    });
    if (inserted.error) return { ok: false, error: "Could not update your library." };
  }

  refresh();
  return { ok: true };
}

export async function toggleLibrary(_previous: string | null, formData: FormData): Promise<string | null> {
  const target = asTarget(formData.get("target"));
  const slug = String(formData.get("slug") ?? "");
  if (!target || !slug) return "That book is not in the catalog.";
  const result = await applyChange(target, slug);
  return result.ok ? null : result.error;
}

export async function addBookToLibrary(slug: string): Promise<LibraryActionResult> {
  return applyChange("book", slug);
}

export async function resetLibraryToReligion(): Promise<LibraryActionResult> {
  const session = await currentLibrary();
  if (!session.signedIn) return { ok: false, error: "Sign in to change your library." };
  if (!session.storageReady) return { ok: false, error: "Library storage is not available yet." };
  if (!session.profileReligion || !isReligion(session.profileReligion)) {
    return { ok: false, error: "Set a religion before resetting the library." };
  }

  const { supabase, user } = await currentUser();
  if (!supabase || !user) return { ok: false, error: "Sign in to change your library." };

  const removed = await supabase.from("user_library_items").delete().eq("user_id", user.id);
  if (removed.error) return { ok: false, error: "Could not reset your library." };
  const prefs = await supabase
    .from("user_library_prefs")
    .update({ basis_religion: session.profileReligion, dismissed_religion: null })
    .eq("user_id", user.id);
  if (prefs.error) return { ok: false, error: "Could not reset your library." };
  refresh();
  return { ok: true };
}

export async function keepLibrary(): Promise<LibraryActionResult> {
  const session = await currentLibrary();
  if (!session.signedIn || !session.profileReligion) {
    return { ok: false, error: "Sign in to change your library." };
  }
  if (!session.storageReady) return { ok: false, error: "Library storage is not available yet." };
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return { ok: false, error: "Sign in to change your library." };
  const prefs = await supabase
    .from("user_library_prefs")
    .update({ dismissed_religion: session.profileReligion })
    .eq("user_id", user.id);
  if (prefs.error) return { ok: false, error: "Could not keep your library." };
  refresh();
  return { ok: true };
}

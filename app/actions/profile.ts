"use server";

import { redirect } from "next/navigation";
import {
  normalizeFullName,
  pathAfterProfilePrompt,
  profileSignupData,
  religionFromForm,
} from "@/lib/profile";
import { readerPrefsFromStored } from "@/lib/reader-prefs";
import { createClient } from "@/lib/supabase/server";

function detailsBack(next: string, error: string) {
  const params = new URLSearchParams();
  params.set("next", next);
  params.set("error", error);
  return `/account/details?${params.toString()}`;
}

export async function saveProfile(formData: FormData) {
  const returnTo = String(formData.get("return") ?? "account");
  const next = pathAfterProfilePrompt(String(formData.get("next") ?? ""));
  const onDetails = returnTo === "details";

  const supabase = await createClient();
  if (!supabase) {
    redirect(onDetails ? detailsBack(next, "not-configured") : "/account?error=not-configured");
  }
  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    const back = onDetails ? `/account/details?next=${encodeURIComponent(next)}` : "/account";
    redirect(`/login?next=${encodeURIComponent(back)}`);
  }

  const name = normalizeFullName(formData.get("full_name"));
  if ("error" in name) {
    const code = name.error === "long" ? "long" : "name";
    redirect(onDetails ? detailsBack(next, code) : `/account?error=${code}`);
  }
  const religion = religionFromForm(formData.get("religion"));
  if ("error" in religion) {
    redirect(onDetails ? detailsBack(next, "religion") : "/account?error=religion");
  }

  const { error } = await supabase.from("profiles").upsert(
    {
      id: data.user.id,
      full_name: name.name,
      religion: religion.religion,
      details_prompted_at: new Date().toISOString(),
    },
    { onConflict: "id" },
  );
  if (error) {
    redirect(onDetails ? detailsBack(next, "save") : "/account?error=save");
  }

  const metadata = data.user.user_metadata;
  const current = metadata && typeof metadata === "object" ? metadata : {};
  await supabase.auth.updateUser({
    data: {
      ...current,
      ...profileSignupData(name.name, religion.religion),
    },
  });

  if (onDetails) redirect(next);
  redirect("/account?saved=1");
}

export async function skipProfileDetails(formData: FormData) {
  const next = pathAfterProfilePrompt(String(formData.get("next") ?? ""));
  const supabase = await createClient();
  if (!supabase) redirect(detailsBack(next, "not-configured"));
  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    redirect(`/login?next=${encodeURIComponent(`/account/details?next=${encodeURIComponent(next)}`)}`);
  }

  const { error } = await supabase.from("profiles").upsert(
    {
      id: data.user.id,
      details_prompted_at: new Date().toISOString(),
    },
    { onConflict: "id" },
  );
  if (error) redirect(detailsBack(next, "save"));

  const metadata = data.user.user_metadata;
  const current = metadata && typeof metadata === "object" ? metadata : {};
  await supabase.auth.updateUser({
    data: {
      ...current,
      profile_details_seen: true,
    },
  });
  redirect(next);
}

/** Writes the canonical reader settings for the signed-in account. */
export async function saveReaderPrefs(prefs: unknown) {
  const parsed = readerPrefsFromStored(prefs);
  if (!parsed) return;
  const supabase = await createClient();
  if (!supabase) return;
  const { data } = await supabase.auth.getUser();
  if (!data.user) return;

  const existing = await supabase.from("profiles").select("id").eq("id", data.user.id).maybeSingle();
  if (existing.error) return;
  if (!existing.data) {
    await supabase.from("profiles").insert({ id: data.user.id, reader_prefs: parsed });
    return;
  }
  await supabase.from("profiles").update({ reader_prefs: parsed }).eq("id", data.user.id);
}

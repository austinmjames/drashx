"use server";

import { redirect } from "next/navigation";
import {
  normalizeFullName,
  pathAfterProfilePrompt,
  profileSignupData,
} from "@/lib/profile";
import { SETTINGS_ACCOUNT_HREF, settingsAccountHref } from "@/lib/settings-account";
import { createClient } from "@/lib/supabase/server";

function detailsBack(next: string, error: string) {
  const params = new URLSearchParams();
  params.set("next", next);
  params.set("error", error);
  return `/account/details?${params.toString()}`;
}

export async function saveProfile(formData: FormData) {
  const returnTo = String(formData.get("return") ?? "settings-account");
  const next = pathAfterProfilePrompt(String(formData.get("next") ?? ""));
  const onDetails = returnTo === "details";

  const supabase = await createClient();
  if (!supabase) {
    redirect(onDetails ? detailsBack(next, "not-configured") : settingsAccountHref({ error: "not-configured", accountSaveFailed: "1" }));
  }
  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    const back = onDetails ? `/account/details?next=${encodeURIComponent(next)}` : SETTINGS_ACCOUNT_HREF;
    redirect(`/login?next=${encodeURIComponent(back)}`);
  }

  const name = normalizeFullName(formData.get("full_name"));
  if ("error" in name) {
    const code = name.error === "long" ? "long" : "name";
    redirect(onDetails ? detailsBack(next, code) : settingsAccountHref({ error: code, accountSaveFailed: "1" }));
  }

  const { error } = await supabase.from("profiles").upsert(
    {
      id: data.user.id,
      full_name: name.name,
      details_prompted_at: new Date().toISOString(),
    },
    { onConflict: "id" },
  );
  if (error) {
    redirect(onDetails ? detailsBack(next, "save") : settingsAccountHref({ error: "save", accountSaveFailed: "1" }));
  }

  const metadata = data.user.user_metadata;
  const current = metadata && typeof metadata === "object" ? metadata : {};
  await supabase.auth.updateUser({
    data: {
      ...current,
      ...profileSignupData(name.name),
    },
  });

  if (onDetails) redirect(next);
  redirect(settingsAccountHref({ saved: "1" }));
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

"use server";

import { redirect } from "next/navigation";
import { settingsAccountHref, settingsAccountLoginHref } from "@/lib/settings-account";
import { currentUser } from "@/lib/supabase/server";

/** Verify the current credential for the same signed-in account, then update via Supabase Auth. */
export async function changeAccountPassword(form: FormData) {
  const { supabase, user } = await currentUser();
  if (!supabase || !user?.email) redirect(settingsAccountLoginHref());
  const current = String(form.get("current_password") ?? "");
  const password = String(form.get("new_password") ?? "");
  const again = String(form.get("confirm_password") ?? "");
  if (!current || current.length > 1024 || password.length < 8 || password.length > 72 || new TextEncoder().encode(password).length > 72)
    redirect(settingsAccountHref({ password: "invalid", accountSaveFailed: "1" }));
  if (password !== again) redirect(settingsAccountHref({ password: "mismatch", accountSaveFailed: "1" }));
  if (password === current) redirect(settingsAccountHref({ password: "same", accountSaveFailed: "1" }));

  const confirmed = await supabase.auth.signInWithPassword({ email: user.email, password: current });
  if (confirmed.error || confirmed.data.user?.id !== user.id) redirect(settingsAccountHref({ password: "verify", accountSaveFailed: "1" }));
  const updated = await supabase.auth.updateUser({ password, current_password: current });
  if (updated.error) redirect(settingsAccountHref({ password: "update", accountSaveFailed: "1" }));
  redirect(settingsAccountHref({ password: "saved" }));
}

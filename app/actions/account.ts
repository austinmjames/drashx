"use server";

import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";

/** Verify the current credential for the same signed-in account, then update via Supabase Auth. */
export async function changeAccountPassword(form: FormData) {
  const { supabase, user } = await currentUser();
  if (!supabase || !user?.email) redirect("/login?next=/account");
  const current = String(form.get("current_password") ?? "");
  const password = String(form.get("new_password") ?? "");
  const again = String(form.get("confirm_password") ?? "");
  if (!current || current.length > 1024 || password.length < 8 || password.length > 72 || new TextEncoder().encode(password).length > 72)
    redirect("/account?password=invalid#password");
  if (password !== again) redirect("/account?password=mismatch#password");
  if (password === current) redirect("/account?password=same#password");

  const confirmed = await supabase.auth.signInWithPassword({ email: user.email, password: current });
  if (confirmed.error || confirmed.data.user?.id !== user.id) redirect("/account?password=verify#password");
  const updated = await supabase.auth.updateUser({ password, current_password: current });
  if (updated.error) redirect("/account?password=update#password");
  redirect("/account?password=saved#password");
}
